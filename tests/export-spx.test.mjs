import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { test } from "node:test";
import vm from "node:vm";
import * as clipboardSource from "../js/filter/clipboard-source.js";

const require = createRequire(import.meta.url);
const XLSX = require("../js/libraries/xlsx.full.min.js");
const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const source = readFileSync(new URL("../js/filter/init.js", import.meta.url), "utf8")
    .replace(/^import \{[\s\S]*?\} from "\.\/clipboard-source\.js";\r?\n/, "");

// Run the panel's event handlers with the real CSV/XLSX library and a small DOM.
class Element {
    constructor(tagName = "") {
        this.tagName = tagName;
        this.value = "";
        this.textContent = "";
        this.children = [];
        this.disabled = false;
        this.dataset = {};
        this.listeners = new Map();
        this.classList = { add() {} };
    }
    addEventListener(name, handler) {
        const handlers = this.listeners.get(name) ?? [];
        handlers.push(handler);
        this.listeners.set(name, handlers);
    }
    async dispatch(name) {
        for (const handler of this.listeners.get(name) ?? []) await handler();
    }
    click() { return this.dispatch("click"); }
    focus() {}
    remove() {}
    setAttribute(name, value) { this[name] = value; }
    appendChild(child) {
        this.children.push(...(child.tagName === "fragment" ? child.children : [child]));
        return child;
    }
    replaceChildren(...children) {
        this.children = [];
        children.forEach(child => this.appendChild(child));
    }
    querySelector(tagName) {
        return this.children.find(child => child.tagName === tagName);
    }
}

function setup({ clipboardText = "", sessionData = new Map() } = {}) {
    const ids = new Set(Array.from(html.matchAll(/id="([^"]+)"/g), match => match[1]));
    const elements = new Map();
    const copies = [];
    const downloads = [];
    const blobs = new Map();
    const document = {
        body: new Element("body"),
        createDocumentFragment: () => new Element("fragment"),
        createElement(tagName) {
            const element = new Element(tagName);
            if (tagName === "a") {
                element.click = () => downloads.push({
                    name: element.download,
                    blob: blobs.get(element.href),
                });
            }
            return element;
        },
        getElementById(id) {
            assert.ok(ids.has(id), "Missing HTML element: " + id);
            if (!elements.has(id)) elements.set(id, new Element());
            return elements.get(id);
        },
    };
    const get = id => document.getElementById(id);
    const table = get("filterPreviewTable");
    table.appendChild(new Element("thead"));
    table.appendChild(new Element("tbody"));

    // The dashboard uses jQuery/Select2 for the purpose selector.
    const jQuery = element => ({
        trigger() {},
        on(name, handler) { element.addEventListener(name.split(".")[0], handler); },
    });
    jQuery.fn = { select2() {} };
    vm.runInNewContext(source, {
        ...clipboardSource,
        document,
        window: {
            XLSX,
            jQuery,
            setTimeout: callback => callback(),
            sessionStorage: {
                getItem: key => sessionData.get(key) ?? null,
                setItem: (key, value) => sessionData.set(key, value),
                removeItem: key => sessionData.delete(key),
            },
        },
        navigator: {
            clipboard: {
                readText: async () => clipboardText,
                writeText: async text => copies.push(text),
            },
        },
        URL: {
            createObjectURL(blob) {
                const url = "blob:test-" + blobs.size;
                blobs.set(url, blob);
                return url;
            },
            revokeObjectURL: url => blobs.delete(url),
        },
        Blob,
        TextDecoder,
        console,
    }, { filename: "js/filter/init.js" });

    return {
        get, copies, downloads,
        async select(value) {
            const selectMarkup = html.match(/<select[^>]+id="filterPurpose"[\s\S]*?<\/select>/)[0];
            assert.ok(selectMarkup.includes('value="' + value + '"'));
            get("filterPurpose").value = value;
            await get("filterPurpose").dispatch("change");
        },
        async import(file) {
            await get("filterImportButton").click();
            get("filterFileInput").files = [file];
            await get("filterFileInput").dispatch("change");
        },
        async enterCodes(values) {
            get("filterValues").value = values;
            await get("filterValues").dispatch("input");
        },
        rows(tagName = "tbody") {
            return table.querySelector(tagName).children.map(row =>
                row.children.map(cell => cell.textContent));
        },
        message() { return get("filterNotificationText").textContent; },
        type() { return get("filterNotification").dataset.notificationType; },
    };
}

function csvFile(csv, name = "avarias.csv") {
    return new File([csv], name, { type: "text/csv" });
}

function workbookFile(rows, name) {
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, XLSX.utils.aoa_to_sheet(rows), "Base");
    const bookType = name.endsWith(".xls") ? "xls" : "xlsx";
    return new File([XLSX.write(workbook, { type: "array", bookType })], name);
}

const damageHeader = "Order ID,Status,Current Station,Current Station Received Time";
const damageCsv = [
    damageHeader,
    "BR001,Recebido,LM Hub,2026-10-01 10:00:00",
    'BR002,Pendente,"SoC, SP",2026-10-02 10:00:00',
].join("\n");
const filterKey = "dashboard-filter-session-v1";

test("Export SPX começa em Rastreio de Pedidos e busca os BRs já informados ao importar", async () => {
    const selector = html.match(/<select[^>]+id="filterPurpose"[\s\S]*?<\/select>/)[0];
    assert.deepEqual(Array.from(selector.matchAll(/<option value="([^"]+)">([^<]+)/g), m => [m[1], m[2]]), [
        ["export-damage", "Base de Avarias (.CSV - Rastreio de Pedidos)"],
        ["export-damage-clipboard", "Base de Avarias (Área de Transferência)"],
        ["export-analysis", "Base de Análise (.CSV - Relatório Final)"],
    ]);
    for (const id of ["filterImportButton", "filterValues"]) {
        const tag = html.match(new RegExp('<[^<>]* id="' + id + '"[^<>]*>'))[0];
        assert.doesNotMatch(tag, /\bdisabled\b/);
    }
    const sessionData = new Map();
    const panel = setup({ sessionData });
    assert.equal(panel.get("filterPurpose").value, "export-damage");
    assert.equal(panel.get("filterImportButton").disabled, false);
    assert.deepEqual(panel.rows(), []);
    panel.get("filterValues").value = "BR002\nBR001\nBR999\nBR001";
    await panel.get("filterValues").dispatch("input");
    assert.deepEqual(panel.rows(), []);
    const reloaded = setup({ sessionData });
    assert.equal(reloaded.get("filterValues").value, panel.get("filterValues").value);
    assert.deepEqual(reloaded.rows(), []);
    await reloaded.import(csvFile(damageCsv));
    assert.deepEqual(reloaded.rows("thead"), [["Código BR", "Status Inicial", "Estação Inicial"]]);
    assert.deepEqual(reloaded.rows(), [["BR002", "Pendente", "SoC, SP"], ["BR001", "Recebido", "LM Hub"]]);
    assert.match(reloaded.message(), /1 não encontrado/);
    assert.match(reloaded.message(), /1 repetido/);
    // Uma sessão anterior podia ter a base e os BRs com a filtragem manual pendente.
    const legacy = JSON.parse(sessionData.get(filterKey));
    sessionData.set(filterKey, JSON.stringify({ ...legacy, applied: false }));
    const recovered = setup({ sessionData });
    assert.deepEqual(recovered.rows(), reloaded.rows());
    await recovered.get("filterSaveButton").click();
    assert.equal(recovered.downloads[0].name, "avarias_export-avaria.csv");
    const bytes = new Uint8Array(await recovered.downloads[0].blob.arrayBuffer());
    assert.deepEqual(Array.from(bytes.slice(0, 3)), [0xef, 0xbb, 0xbf]);
    assert.equal(new TextDecoder().decode(bytes), 'Status,Current Station\nPendente,"SoC, SP"\nRecebido,LM Hub');
    await recovered.get("filterClearButton").click();
    assert.equal(sessionData.has(filterKey), false);
    assert.equal(recovered.get("filterValues").value, "");
    assert.deepEqual(recovered.rows(), []);
});

test("descarta a finalidade removida sem alterar outros dados da aba", () => {
    for (const purpose of ["export-errors", "free-filter-file", "free-filter-clipboard"]) {
        const sessionData = new Map([[filterKey, JSON.stringify({ purpose })], ["outra-chave", "teste"]]);
        const panel = setup({ sessionData });
        assert.equal(panel.get("filterPurpose").value, "export-damage");
        assert.equal(panel.get("filterImportButton").disabled, false);
        assert.deepEqual(panel.rows(), []);
        assert.deepEqual([...sessionData], [["outra-chave", "teste"]]);
    }
});

test("reabre na base padrão e recupera a base copiada ao escolher sua finalidade", async () => {
    const sessionData = new Map();
    const panel = setup({ sessionData, clipboardText: "Ordem ID\tStatus do pedido\tStation Atual\nBR001\tRecebido\tLM Hub" });
    panel.get("filterValues").value = "BR001";
    await panel.get("filterValues").dispatch("input");
    await panel.select("export-damage-clipboard");
    await panel.get("filterImportButton").click();
    assert.deepEqual(panel.rows(), [["BR001", "Recebido", "LM Hub"]]);
    const reloaded = setup({ sessionData });
    assert.equal(reloaded.get("filterPurpose").value, "export-damage");
    assert.deepEqual(reloaded.rows(), []);
    await reloaded.select("export-damage-clipboard");
    assert.deepEqual(reloaded.rows(), [["BR001", "Recebido", "LM Hub"]]);
});

test("digitar, colar e apagar atualiza a prévia e as saídas em cada edição", async () => {
    const panel = setup();
    await panel.import(csvFile(damageCsv));
    for (const partial of ["B", "BR", "BR0", "BR00"]) {
        await panel.enterCodes(partial);
        assert.equal(panel.get("filterPreviewResult").hidden, false);
        assert.equal(panel.type(), "warning");
        assert.equal(panel.get("filterSaveButton").disabled, true);
    }
    await panel.enterCodes("BR001");
    assert.deepEqual(panel.rows(), [["BR001", "Recebido", "LM Hub"]]);
    await panel.enterCodes("BR002\nBR001");
    assert.equal(panel.get("filterLineCount").textContent, "2 linhas");
    await panel.get("filterCopyButton").click();
    assert.deepEqual(panel.copies, ["BR002\tPendente\tSoC, SP\nBR001\tRecebido\tLM Hub"]);
    await panel.enterCodes("  \n");
    assert.equal(panel.get("filterLineCount").textContent, "0 linhas");
    assert.equal(panel.get("filterPreviewResult").hidden, true);
    assert.equal(panel.get("filterCopyButton").disabled, true);
    assert.equal(panel.get("filterSaveButton").disabled, true);
    await panel.enterCodes("BR002");
    assert.deepEqual(panel.rows(), [["BR002", "Pendente", "SoC, SP"]]);
});

test("a importação usa a edição mais recente feita durante a leitura", async () => {
    const panel = setup();
    const file = csvFile(damageCsv);
    let finishReading;
    await panel.enterCodes("BR001");
    const pending = panel.import({
        name: file.name,
        arrayBuffer: () => new Promise(resolve => { finishReading = resolve; }),
    });
    await new Promise(resolve => setImmediate(resolve));
    await panel.enterCodes("BR002");
    finishReading(await file.arrayBuffer());
    await pending;
    assert.deepEqual(panel.rows(), [["BR002", "Pendente", "SoC, SP"]]);
});

test("trocar de finalidade invalida uma importação pendente e preserva os BRs", async () => {
    const panel = setup();
    const file = csvFile(damageCsv);
    let finishReading;
    const pending = panel.import({
        name: file.name,
        arrayBuffer: () => new Promise(resolve => { finishReading = resolve; }),
    });
    await new Promise(resolve => setImmediate(resolve));
    panel.get("filterValues").value = "BR001";
    await panel.get("filterValues").dispatch("input");
    await panel.select("export-analysis");
    finishReading(await file.arrayBuffer());
    await pending;
    assert.deepEqual(panel.rows(), []);
    assert.equal(panel.get("filterValues").value, "BR001");
});

test("uma importação inválida retira a base anterior e mantém a lista para nova tentativa", async () => {
    const panel = setup();
    await panel.import(csvFile(damageCsv));
    assert.equal(panel.type(), "success");
    assert.deepEqual(panel.rows(), []);
    await panel.enterCodes("BR001");
    for (const [csv, error] of [
        ["Order ID,Status,Current Station\nBR001,A,B", "Colunas obrigatórias ausentes: Current Station Received Time."],
        ["Status,Current Station\nA,B", "Colunas obrigatórias ausentes: Order ID, Current Station Received Time."],
        [damageHeader, "Nenhuma linha de dados foi encontrada abaixo dos cabeçalhos."],
    ]) {
        await panel.import(csvFile(csv));
        assert.equal(panel.type(), "error");
        assert.equal(panel.message(), error);
        assert.deepEqual(panel.rows(), []);
        assert.equal(panel.get("filterCopyButton").disabled, true);
        assert.equal(panel.get("filterSaveButton").disabled, true);
        assert.equal(panel.get("filterValues").value, "BR001");
        assert.equal(panel.get("filterPreviewResult").hidden, true);
    }
    await panel.import(csvFile(damageCsv));
    assert.deepEqual(panel.rows(), [["BR001", "Recebido", "LM Hub"]]);
});

test("aceita BOM, separador ponto e vírgula, cabeçalhos normalizados e CSV com acentos", async () => {
    const panel = setup();
    for (const [encoding, prefix] of [["utf8", "\uFEFF"], ["latin1", ""]]) {
        const csv = prefix + ' status ; ORDER ID ; current station ; Current Station Received Time \r\n"Em; análise";BR001;São Paulo;2026-10-01 10:00:00';
        await panel.import(new File([Buffer.from(csv, encoding)], "avarias.CSV", { type: "text/csv" }));
        assert.equal(panel.type(), "success");
        await panel.enterCodes("br001");
        assert.deepEqual(panel.rows(), [["BR001", "Em; análise", "São Paulo"]]);
    }
});

test("a base de avarias aceita XLS e XLSX e usa a estação mais antiga", async () => {
    const panel = setup();
    for (const name of ["avarias.xlsx", "avarias.xls"]) {
        await panel.import(workbookFile([
            damageHeader.split(","),
            ["BR001", "Novo", "SoC", "2026-10-02 10:00:00"],
            ["BR001", "Antigo", "LM Hub", "2026-10-01 10:00:00"],
        ], name));
        assert.equal(panel.type(), "success");
        await panel.enterCodes("BR001");
        assert.deepEqual(panel.rows(), [["BR001", "Antigo", "LM Hub"]]);
    }
});

test("Export Avaria por arquivo copia o Código BR na primeira coluna e mantém o formato do CSV", async () => {
    const panel = setup();
    await panel.select("export-damage");
    await panel.import(csvFile([
        "Order ID,Status,Current Station,Current Station Received Time",
        "BR001,Recebido,LM Hub,2026-10-01 10:00:00",
        "BR002,Pendente,SoC,2026-10-02 10:00:00",
    ].join("\n"), "avarias.csv"));
    await panel.enterCodes("BR002\nBR001");

    await panel.get("filterCopyButton").click();
    assert.deepEqual(panel.copies, ["BR002\tPendente\tSoC\nBR001\tRecebido\tLM Hub"]);

    await panel.get("filterSaveButton").click();
    assert.equal(new TextDecoder().decode(await panel.downloads[0].blob.arrayBuffer()),
        "Status,Current Station\nPendente,SoC\nRecebido,LM Hub");
});

test("Export Avaria pela área de transferência copia o Código BR na primeira coluna", async () => {
    const panel = setup({ clipboardText: [
        "Ordem ID\tStatus do pedido\tStation Atual",
        "BR001\tRecebido\tLM Hub",
        "BR002\tPendente\tSoC",
    ].join("\n") });
    await panel.select("export-damage-clipboard");
    await panel.get("filterImportButton").click();
    await panel.enterCodes("BR002\nBR001");

    await panel.get("filterCopyButton").click();
    assert.deepEqual(panel.copies, ["BR002\tPendente\tSoC\nBR001\tRecebido\tLM Hub"]);

    await panel.get("filterSaveButton").click();
    assert.equal(new TextDecoder().decode(await panel.downloads[0].blob.arrayBuffer()),
        "Status,Current Station\nPendente,SoC\nRecebido,LM Hub");
});

test("a troca de finalidade limpa a prévia e o descarte restaura os formatos", async () => {
    const panel = setup();
    await panel.import(csvFile(damageCsv));
    await panel.enterCodes("BR001");
    panel.get("filterValues").value = "BR999";
    await panel.get("filterValues").dispatch("input");
    assert.equal(panel.get("filterCopyButton").disabled, true);
    assert.equal(panel.get("filterSaveButton").disabled, true);
    assert.equal(panel.type(), "warning");
    await panel.select("export-analysis");
    assert.deepEqual(panel.rows(), []);
    assert.equal(panel.get("filterPreviewResult").hidden, true);
    await panel.import(csvFile([
        "Shipment_id,binding_entity,AT_Number,driver_id,motorista,item_names",
        "BR001,Primeira,AT1,ID1,Ana,Produto",
        "BR001,Segunda,AT2,ID2,Bruno,Outro",
    ].join("\n")));
    await panel.enterCodes("BR001");
    assert.deepEqual(panel.rows(), [["BR001", "Primeira", "AT1", "ID1", "Ana"]]);
    await panel.get("filterClearButton").click();
    assert.equal(panel.get("filterPurpose").value, "export-damage");
    assert.equal(panel.get("filterImportButton").disabled, false);
    assert.deepEqual(panel.get("filterFileInput").accept.split(",").sort(), [".csv", ".xls", ".xlsx"]);
});

test("as notificações de importação e exportação ficam curtas mesmo com nomes de arquivo longos", async () => {
    const panel = setup();
    await panel.import(csvFile(damageCsv, "x".repeat(180) + ".csv"));
    assert.ok(panel.message().length <= 140);
    await panel.enterCodes("BR001");
    await panel.get("filterSaveButton").click();
    assert.equal(panel.type(), "success");
    assert.ok(panel.message().length <= 140);
});
