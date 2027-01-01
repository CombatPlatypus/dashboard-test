import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { beforeEach, test } from "node:test";
import {
    bindReportSummaryCopyButton, createReportSummaryClipboard, initializeReportSummaryCopy,
} from "../js/reports/summary-copy.js";
import { restoreReportContext, subscribeReportContext, updateReportContextField } from "../js/reports/core/report-context.js";
import { formatReportPersonWithOps } from "../js/reports/core/person-name.js";
import { resetReceiptReport, restoreReceiptState, subscribeReceiptState } from "../js/reports/receipt/state.js";
import { resetReceiptLinehaulState, restoreReceiptLinehaulState, subscribeReceiptLinehaulState } from "../js/reports/receipt/linehaul-state.js";
import { resetExpeditionReport, restoreExpeditionState } from "../js/reports/expedition/state.js";
import { resetPlanningReport, restorePlanningState } from "../js/reports/planning/state.js";
import { resetReverseReport, restoreReverseState, upsertReverseTransfer } from "../js/reports/reverse/state.js";

const require = createRequire(import.meta.url);
const XLSX = require("../js/libraries/xlsx.full.min.js");
const matrix = payload => payload.text.split("\n").map(row => row.split("\t"));
function planningRowColors(html) {
    return [...html.matchAll(/<tr [^>]*>(.*?)<\/tr>/g)].map(([, row]) =>
        [...row.matchAll(/background-color:(#[0-9a-f]{6})/gi)].map(([, color]) => color));
}

const routes = [{
    code: "AT1", status: "Validated", initialOrders: 1250, finalOrders: 1000, missortedOrders: 50,
    validationOperator: "Ana", validationStartTime: "2026-10-23 08:00:00",
    validationEndTime: "2026-10-23 09:05:30", validationDurationSeconds: 3930,
}];
const reverseTransfers = [
    { to: "TO1", quantities: { return: 5, missorted: 2, liquidate: 0, confiscated: 1 } },
    { to: "TO2", quantities: { return: 3, missorted: 0, liquidate: 7, confiscated: 2 } },
];

beforeEach(() => {
    resetReceiptReport();
    resetReceiptLinehaulState();
    resetExpeditionReport();
    resetPlanningReport();
    resetReverseReport();
    restoreReportContext({ window: "AM", plannedVolume: 1500 });
});

function populate() {
    restoreReceiptState({ operators: [
        { receiver: "Ana", labeler: "Lia", packagesReceived: 900, errorQuantity: 12, selected: true },
        { receiver: "Bia", labeler: "Duda", packagesReceived: 200, errorQuantity: 0, selected: true },
        { receiver: "Caio", packagesReceived: 500, selected: false },
    ] });
    restoreReceiptLinehaulState({ linehauls: [
        { code: "LH1", loadedOrders: 700, selected: true },
        { code: "LH2", loadedOrders: 500, selected: true },
        { code: "LH3", loadedOrders: 800, selected: false },
    ] });
    restoreExpeditionState({
        routes, floorVolume: 100, hasErrorData: true,
        errorTotals: { sortingErrors: 12, labelingErrors: 8 }, revertedErrors: 10,
    });
}

function createPlanningState() {
    return {
        averageSpr: 95,
        dailyCapacity: 20000,
        vehicleCounts: {},
        collectionPool: { removed: 2, errors: 0 },
        backlog: { packages: "br001 BR002 BR001", bulky: "BR002 BR003" },
        lhs: [
            {
                code: "LtA", origin: "São Bernardo & Hub", quantity: 2786,
                segregate: true, segregateTos: true,
                tos: [{ code: "To-A", quantity: 20 }, { code: "To-B", quantity: 0 }],
            },
            {
                code: "LtB", origin: "Guarulhos", quantity: 500,
                segregate: true, segregateTos: false, tos: [],
            },
        ],
    };
}

test("planejamento preenche o Modelo a partir de C2:L3, com mesclagens, fontes, bordas e valores tipados", () => {
    const payload = createReportSummaryClipboard("planning", { planning: createPlanningState() });
    assert.equal(payload.target, "C2:L3");
    assert.equal(payload.sheet, "Modelo");
    assert.equal(payload.hasData, true);
    const rows = matrix(payload);
    assert.equal(rows.length, 41);
    assert.ok(rows.every(row => row.length === 10));
    for (const [row, values] of [
        [2, ["PLANEJAMENTO LM HUB SP 63", "", "", "", "", "", "", "", "", ""]],
        [5, ["LHs Programados", "", "", "", "Backlog Adicionado", "", "", "Resumo do Planejamento", "", ""]],
        [6, ["LHs Programados", "Origem", "QTD", "", "Pacotes Normais", "Pacotes Volumosos", "", "Qtd de LHs", "", "=COUNTUNIQUE(C7:C21)"]],
        [7, ["LtA", "São Bernardo & Hub", "2786", "", "br001", "BR003", "", "Volume nos LHs", "", "=SUM(E7:E21)"]],
        [8, ["LtB", "Guarulhos", "500", "", "BR002", "", "", "Volume Segregado", "", "=SUM(E24:E38)"]],
        [9, ["", "", "", "", "", "", "", "Qtd Backlog Pacotes", "", "=COUNTUNIQUE(G7:G6001)"]],
        [10, ["", "", "", "", "", "", "", "Qtd Backlog Volumosos", "", "=COUNTUNIQUE(H7:H6001)"]],
        [11, ["", "", "", "", "", "", "", "", "", ""]],
        [12, ["", "", "", "", "", "", "", "Volume Estimado", "", ""]],
        [13, ["", "", "", "", "", "", "", "=SUM(L7:L10)", "", ""]],
        [14, ["", "", "", "", "", "", "", "", "", ""]],
        [16, ["", "", "", "", "", "", "", "SPR Médio", "", ""]],
        [17, ["", "", "", "", "", "", "", "95", "", ""]],
        [18, ["", "", "", "", "", "", "", "", "", ""]],
        [20, ["", "", "", "", "", "", "", "CAP do Dia", "", ""]],
        [21, ["", "", "", "", "", "", "", "20000", "", ""]],
        [22, ["", "", "", "", "", "", "", "", "", ""]],
        [23, ["LHs a Segregar", "Origem", "QTD", "", "", "", "", "", "", ""]],
        [24, ["LtA", "São Bernardo & Hub", "20", "", "", "", "", "", "", ""]],
        [25, ["LtB", "Guarulhos", "500", "", "", "", "", "", "", ""]],
        [40, ["TOs para Segregar", "LH", "QTD", "", "", "", "", "", "", ""]],
        [41, ["To-A", "LtA", "20", "", "", "", "", "", "", ""]],
        [42, ["To-B", "LtA", "0", "", "", "", "", "", "", ""]],
    ]) assert.deepEqual(rows[row - 2], values, `Linha ${row}`);

    const sheet = XLSX.read(payload.html, { type: "string" }).Sheets.Sheet1;
    const merges = sheet["!merges"].map(XLSX.utils.encode_range);
    assert.deepEqual(merges.slice(0, 14), [
        "A1:J2", "E3:F3", "A4:C4", "D4:D41", "E4:F4", "H4:J4", "H5:I5", "H6:I6", "H7:I7", "H8:I8",
        "H9:I9", "H10:J10", "H11:J11", "H12:J13",
    ]);
    assert.deepEqual(merges.filter(merge => merge.startsWith("A")), ["A1:J2", "A4:C4", "A21:C21", "A38:C38"]);
    assert.deepEqual(merges.slice(14, 20), ["H14:J14", "H15:J15", "H16:J17", "H18:J18", "H19:J19", "H20:J21"]);
    assert.equal(merges.at(-1), "H41:J41");
    assert.equal(sheet.B6.v, "São Bernardo & Hub");
    assert.equal(sheet.C41.v, 0);
    assert.deepEqual(["J5", "J6", "J7", "J8", "J9", "H12"].map(key => sheet[key].v), [2, 3286, 520, 2, 1, 3809]);
    assert.deepEqual([sheet.H16.v, sheet.H20.v], [95, 20000]);
    const colors = planningRowColors(payload.html);
    assert.deepEqual(colors.slice(4, 9).map(row => row.slice(-2)), [
        ["#101010", "#101010"],
        ["#1b1b1b", "#1b1b1b"],
        ["#101010", "#101010"],
        ["#1b1b1b", "#1b1b1b"],
        ["#101010", "#101010"],
    ]);
    assert.deepEqual(colors[25 - 2].slice(0, 5), ["#1b1b1b", "#1b1b1b", "#1b1b1b", "#101010", "#101010"]);
    assert.deepEqual([...payload.html.matchAll(/data-sheets-formula="([^"]+)"/g)].map(([, formula]) => formula), [
        "=COUNTUNIQUE(R[1]C[-9]:R[15]C[-9])",
        "=SUM(RC[-7]:R[14]C[-7])",
        "=SUM(R[16]C[-7]:R[30]C[-7])",
        "=COUNTUNIQUE(R[-2]C[-5]:R[5992]C[-5])",
        "=COUNTUNIQUE(R[-3]C[-4]:R[5991]C[-4])",
        "=SUM(R[-6]C[2]:R[-3]C[2])",
    ]);
    assert.match(payload.html, /<td rowspan="2" colspan="3" [^>]+font-size:19pt;[^>]+>3809<\/td>/);
    assert.match(payload.html, /<td rowspan="2" colspan="3" [^>]+font-size:19pt;[^>]+>95<\/td>/);
    assert.match(payload.html, /<td rowspan="2" colspan="3" [^>]+font-size:19pt;[^>]+border:1px solid #626262[^>]*>20000<\/td>/);
    assert.match(payload.html, /<td rowspan="2" colspan="10" [^>]+font-size:20pt;font-weight:bold;[^>]+border:1px solid #626262[^>]+>PLANEJAMENTO LM HUB SP 63<\/td>/);
    assert.match(payload.html, /<td rowspan="1" colspan="3" [^>]+font-size:12pt;[^>]+border:1px solid #626262[^>]+>Resumo do Planejamento<\/td>/);
    assert.match(payload.html, /<td[^>]+background-color:#262626;[^>]+font-size:11pt;[^>]+border:1px solid #626262[^>]+>Origem<\/td>/);
    assert.match(payload.html, /<td[^>]+background-color:#262626;[^>]+font-size:12pt;[^>]+border:1px solid #626262[^>]+>TOs para Segregar<\/td>/);
    assert.match(payload.html, /<td rowspan="1" colspan="2" [^>]+font-size:10pt;[^>]+text-align:left;vertical-align:middle;[^>]+border:1px solid #626262[^>]+>Qtd de LHs<\/td>/);
    assert.match(payload.html, /<td[^>]+background-color:#1b1b1b;color:#e4e6eb;[^>]+font-size:10pt;[^>]+vertical-align:middle;[^>]+border:1px solid #626262[^>]+>To-B<\/td>/);
    assert.deepEqual([...payload.html.matchAll(/<col width="(\d+)"/g)].map(([, width]) => Number(width)),
        [252, 302, 101, 21, 181, 181, 21, 101, 101, 101]);
    assert.deepEqual([...payload.html.matchAll(/<tr style="height:(\d+)px"/g)].slice(0, 5).map(([, height]) => height),
        ["30", "30", "20", "30", "30"]);
    assert.match(payload.html, /data-sheets-value="\{&quot;1&quot;:3,&quot;3&quot;:3809\}" data-sheets-formula="[^"]+">3809<\/td>/);
    assert.match(payload.html, /data-sheets-value="\{&quot;1&quot;:2,&quot;2&quot;:&quot;br001&quot;\}">br001<\/td>/);
});

test("o resumo conta LHs únicos e soma apenas quantidades numéricas de segregação", () => {
    const state = createPlanningState();
    state.lhs.splice(1, 0, { code: "", origin: "", quantity: null, tos: [] });
    state.lhs.push({ code: "LtA", origin: "Teste", quantity: 0, tos: [] });
    state.lhs[0].tos = [{ code: "To-A", quantity: null }];
    const payload = createReportSummaryClipboard("planning", { planning: state });
    const rows = matrix(payload);
    const sheet = XLSX.read(payload.html, { type: "string" }).Sheets.Sheet1;
    assert.equal(rows[8 - 2][0], "");
    assert.equal(sheet.J5.v, 2);
    assert.equal(sheet.J7.v, 500);
    assert.equal(rows[24 - 2][2], "?");
    assert.equal(rows[25 - 2][2], "500");
    assert.equal(sheet.H12.v, 3789);
});

test("a cópia de planejamento alterna os fundos das tabelas, inclusive nas células vazias do recorte", () => {
    const state = createPlanningState();
    for (const lh of state.lhs) {
        lh.segregate = false;
        lh.segregateTos = false;
    }
    const originalBacklog = state.backlog;
    state.backlog = { packages: "", bulky: "" };
    state.lhs.push({ code: "", origin: "", quantity: null, tos: [] });
    const copy = () => createReportSummaryClipboard("planning", { planning: state });

    const scheduled = copy();
    assert.equal(matrix(scheduled).length, 37);
    assert.deepEqual(matrix(scheduled).at(-1), Array(10).fill(""));
    assert.equal(XLSX.read(scheduled.html, { type: "string" }).Sheets.Sheet1.J7.v, 0);
    const colors = planningRowColors(scheduled.html);
    assert.equal(colors.length, 37);
    const htmlRows = [...scheduled.html.matchAll(/<tr [^>]*>(.*?)<\/tr>/g)];
    assert.match(htmlRows[23 - 2][1], /<td rowspan="1" colspan="3" [^>]+border-top:none;[^>]+border-bottom:1px solid #101010[^>]*><\/td>$/);
    // Na linha 22, C:E estão mescladas. Nas demais linhas de dados, G e H vêm após três células.
    assert.deepEqual(colors[22 - 2].slice(1, 3), ["#1b1b1b", "#1b1b1b"]);
    assert.deepEqual(colors[23 - 2].slice(3, 5), ["#101010", "#101010"]);
    for (let row = 24; row <= 38; row += 1) {
        const lhBackground = row % 2 === 0 ? "#101010" : "#1b1b1b";
        const backlogBackground = row % 2 === 0 ? "#1b1b1b" : "#101010";
        assert.deepEqual(colors[row - 2].slice(0, 5), [
            lhBackground, lhBackground, lhBackground, backlogBackground, backlogBackground,
        ], `Linha ${row}`);
    }
    state.backlog = originalBacklog;
    state.vehicleCounts = { cars: 10 };
    state.dailyCapacity = 17500;
    const updated = copy();
    assert.equal(matrix(updated)[17 - 2][7], "329");
    assert.equal(matrix(updated)[21 - 2][7], "17500");
    const sheet = XLSX.read(updated.html, { type: "string" }).Sheets.Sheet1;
    assert.deepEqual([sheet.H16.v, sheet.H20.v], [329, 17500]);

    state.lhs[1].segregate = true;
    const segregated = matrix(copy());
    assert.equal(segregated.length, 37);
    assert.deepEqual(segregated[24 - 2], ["LtB", "Guarulhos", "500", "", "", "", "", "", "", ""]);

    state.backlog.bulky = Array.from({ length: 61 }, (_, index) => `BRV${index + 1}`).join("\n");
    const withBacklog = copy();
    const backlog = matrix(withBacklog);
    assert.equal(backlog.length, 66);
    assert.deepEqual(backlog.at(-1), ["", "", "", "", "", "BRV61", "", "", "", ""]);
    const backlogColors = planningRowColors(withBacklog.html);
    assert.deepEqual(backlogColors[41 - 2].slice(0, 5), Array(5).fill("#101010"));
    assert.deepEqual(backlogColors[42 - 2].slice(0, 5), Array(5).fill("#1b1b1b"));
    assert.deepEqual(backlogColors.at(-1).slice(0, 5), Array(5).fill("#101010"));
});

test("planejamento preenche as últimas células permitidas e informa quando as listas excedem o modelo", () => {
    const state = createPlanningState();
    state.lhs = Array.from({ length: 15 }, (_, index) => ({
        ...state.lhs[0], code: `LH${index + 1}`, quantity: 6000, tos: [],
    }));
    state.lhs[0].tos = Array.from({ length: 5960 }, (_, index) => ({ code: `TO${index + 1}`, quantity: 1 }));
    state.backlog.packages = Array.from({ length: 5994 }, (_, index) => `BRN${index + 1}`).join("\n");
    state.backlog.bulky = Array.from({ length: 5994 }, (_, index) => `BRV${index + 1}`).join("\n");
    const payload = createReportSummaryClipboard("planning", { planning: state });
    const rows = matrix(payload);
    assert.equal(payload.copyError, "");
    assert.equal(rows.length, 5999);
    assert.equal(rows[21 - 2][0], "LH15");
    assert.equal(rows[38 - 2][0], "LH15");
    assert.deepEqual(rows.at(-1), ["TO5960", "LH1", "1", "", "BRN5994", "BRV5994", "", "", "", ""]);
    const colors = planningRowColors(payload.html);
    assert.deepEqual(colors[39 - 2].slice(1, 3), ["#101010", "#101010"]);
    assert.deepEqual(colors[40 - 2].slice(3, 5), ["#1b1b1b", "#1b1b1b"]);
    for (let row = 41; row <= 6000; row += 1) {
        const background = row % 2 === 1 ? "#101010" : "#1b1b1b";
        assert.deepEqual(colors[row - 2].slice(0, 5), Array(5).fill(background), `Linha ${row}`);
    }

    for (const [overflow, error] of [
        [{ ...state, lhs: [...state.lhs, state.lhs.at(-1)] }, /15 LHs programados/],
        [{ ...state, lhs: [{ ...state.lhs[0], tos: [...state.lhs[0].tos, { code: "TO5961", quantity: 1 }] }] }, /5960 TOs/],
        [{ ...state, backlog: { ...state.backlog, packages: `${state.backlog.packages}\nBRN5995` } }, /5994 pacotes normais/],
        [{ ...state, backlog: { ...state.backlog, bulky: `${state.backlog.bulky}\nBRV5995` } }, /5994 pacotes volumosos/],
    ]) {
        const blocked = createReportSummaryClipboard("planning", { planning: overflow });
        assert.match(blocked.copyError, error);
        assert.equal(blocked.html, "");
    }
});

test("os dois relatórios copiam o título, as duas listas e os erros no mesmo bloco", () => {
    populate();
    const payload = createReportSummaryClipboard("receipt");
    assert.deepEqual(createReportSummaryClipboard("expedition"), payload);
    assert.equal(payload.hasData, true);
    const rows = matrix(payload);
    assert.deepEqual(rows.slice(0, 10), [
        ["Turno do AM", "", "", "", "", "", "", ""],
        ["Último Processamento", "", "", "", "Última Expedição", "", "", ""],
        ["LHs Descarregados", "", "Volume Descarregado", "", "Rotas Conferidas", "", "Volume Expedido e Inicial", ""],
        ["2", "", "1200", "", "1", "", "1000", "1250"],
        ["Volume Esperado", "", "Volume Recebido", "", "Volume no Piso", "", "Duração", ""],
        ["1500", "", "1100", "", "100", "", "01:05:30", ""],
        ["Lista de Recebedores", "", "", "", "Lista de Conferentes", "", "", ""],
        ["Recebor SPX", "Etiquetador", "Recebido", "Erros", "Conferente SPX", "", "Rotas Feitas", "Tempo Médio"],
        ["Ana", "Lia", "900", "12", "Ana", "", "1", "01:05:30"],
        ["Bia", "Duda", "200", "0", "", "", "", ""],
    ]);
    assert.ok(rows.slice(10, 49).every(row => row.every(value => value === "")));
    assert.doesNotMatch(payload.text, /Caio/);
    assert.deepEqual(rows.slice(49), [
        ["Análise de Erros", "", "", "", "", "", "", ""],
        ["Sorting", "", "Etiquetagem", "", "Revertidos", "", "Taxa de Revertidos", ""],
        ["30", "", "20", "", "10", "", "20,00%", ""],
        ["Total de Erros", "", "Taxa de Erros", "", "Saldo Final", "", "Taxa Final", ""],
        ["50", "", "4,00%", "", "40", "", "3,20%", ""],
    ]);
    assert.equal((payload.html.match(/data-sheets-numberformat=/g) ?? []).length, 3);
    const workbook = XLSX.read(payload.html, { type: "string" });
    const sheet = workbook.Sheets[workbook.SheetNames[0]];
    const merges = sheet["!merges"].map(XLSX.utils.encode_range);
    assert.equal(merges.length, 79);
    for (const range of ["A1:H1", "A2:D2", "E2:H2", "E4:F4", "A7:D7", "E7:H7", "E49:F49", "A50:H50", "G54:H54"]) {
        assert.ok(merges.includes(range), range);
    }
    assert.deepEqual([sheet.A4.v, sheet.C4.v, sheet.G4.v, sheet.H4.v], [2, 1200, 1000, 1250]);
    assert.deepEqual([sheet.A9.v, sheet.B9.v, sheet.C9.v, sheet.D10.v, sheet.E9.v, sheet.G9.v], ["Ana", "Lia", 900, 0, "Ana", 1]);
});

test("a reversa copia quatro totais com as mesclagens do quadro Reversa no Piso", () => {
    const empty = createReportSummaryClipboard("reverse");
    assert.equal(empty.hasData, false);
    assert.deepEqual(matrix(empty)[2], Array(8).fill(""));
    restoreReverseState({ transfers: reverseTransfers });
    for (const window of ["AM", "PM1", "PM2"]) {
        updateReportContextField("window", window);
        const payload = createReportSummaryClipboard("reverse");
        assert.equal(payload.target, "C175");
        assert.deepEqual(matrix(payload), [
            ["Reversa no Piso", "", "", "", "", "", "", ""],
            ["Return / Missorting", "", "Liquidate", "", "Confiscado", "", "Total", ""],
            ["10", "", "7", "", "3", "", "20", ""],
            Array(8).fill(""),
        ]);
        const workbook = XLSX.read(payload.html, { type: "string" });
        assert.deepEqual(workbook.Sheets[workbook.SheetNames[0]]["!merges"].map(XLSX.utils.encode_range),
            ["A1:H1", "A2:B2", "C2:D2", "E2:F2", "G2:H2", "A3:B4", "C3:D4", "E3:F4", "G3:H4"]);
    }
});

test("botão da reversa acompanha TOs atualizadas, limpeza e restauração e copia HTML e TSV", async t => {
    const { nativeCopies, reverseNotification, reverseText } = setup(t, {}, { nativeCopy: true, clipboardItem: false });
    const { reverse, root } = createCopyButtons();
    assert.equal(initializeReportSummaryCopy(root), true);
    assert.equal(initializeReportSummaryCopy(root), true);
    assert.equal(reverse.listeners.click.length, 1);
    assert.equal(reverse.disabled, true);
    await reverse.fire();
    assert.equal(nativeCopies.length, 0);
    restoreReverseState({ transfers: reverseTransfers });
    assert.equal(reverse.disabled, false);
    await reverse.fire();
    const payload = createReportSummaryClipboard("reverse");
    assert.equal(nativeCopies[0]["text/plain"], payload.text);
    assert.equal(nativeCopies[0]["text/html"], payload.html);
    assert.equal(reverseNotification.dataset.notificationType, "success");
    assert.equal(reverseText.textContent,
        "Resumo de reversa copiado. Cole em C175 da aba Base de Dados. Use Ctrl+V para manter mesclagens e alinhamento.");
    upsertReverseTransfer({ to: "TO1", quantities: { return: 2 } });
    await reverse.fire();
    const updated = matrix({ text: nativeCopies[1]["text/plain"] });
    assert.deepEqual(updated[2], ["5", "", "7", "", "2", "", "14", ""]);
    resetReverseReport();
    assert.equal(reverse.disabled, true);
    await reverse.fire();
    assert.equal(nativeCopies.length, 2);
    restoreReverseState({ transfers: [reverseTransfers[0]] });
    assert.equal(reverse.disabled, false);
    await reverse.fire();
    const restored = matrix({ text: nativeCopies[2]["text/plain"] });
    assert.deepEqual(restored[2], ["7", "", "0", "", "1", "", "8", ""]);
    assert.equal(restored.length, 4);
});

test("o HTML da cópia do turno reproduz as fontes, cores, larguras e bordas do modelo", () => {
    populate();
    const { html } = createReportSummaryClipboard("receipt");
    assert.match(html, /<google-sheets-html-origin><table\b[^>]*data-sheets-root="1"/);
    assert.ok(html.startsWith('<html><head><meta charset="utf-8"></head><body><!--StartFragment-->'));
    assert.ok(html.endsWith('</tbody></table></google-sheets-html-origin><!--EndFragment--></body></html>'));
    assert.match(html, /data-sheets-baot="1"/);
    assert.equal([...html.matchAll(/<col width="150"/g)].length, 8);
    const cells = [...html.matchAll(/<td\b([^>]*)>([^<]*)<\/td>/g)];
    assert.equal(cells.length, 333);
    const fonts = new Map();
    for (const [, attributes, value] of cells) {
        const format = JSON.parse(attributes.match(/data-sheets-userformat='([^']+)'/)[1]);
        assert.equal(format["9"], 1);
        assert.equal(format["10"], 1);
        assert.equal(format["15"], "Open Sans");
        assert.deepEqual(format["4"], { "1": 2, "2": value === "Turno do AM" ? 0x333333 : 0x101010 });
        assert.deepEqual(format["14"], { "1": 2, "2": 0xf8faf8 });
        assert.match(attributes, /text-align:center;vertical-align:middle/);
        assert.match(attributes, /border:1px solid #626262/);
        assert.match(attributes, new RegExp(`font-family:Open Sans;font-size:${format["16"]}pt`));
        fonts.set(value, format["16"]);
    }
    for (const value of ["Turno do AM", "Lista de Recebedores", "Lista de Conferentes", "Análise de Erros"]) assert.equal(fonts.get(value), 12);
    for (const value of ["Último Processamento", "Última Expedição", "Recebor SPX", "Conferente SPX", "Taxa de Erros"]) assert.equal(fonts.get(value), 11);
    assert.equal(fonts.get("Ana"), 10);
});

test("cada janela recebe 54 linhas e oito colunas da Base de Dados", () => {
    populate();
    for (const [window, firstRow, lastRow] of [["AM", 5, 58], ["PM1", 60, 113], ["PM2", 115, 168]]) {
        const options = { context: { window } };
        const payload = createReportSummaryClipboard("receipt", options);
        assert.deepEqual(createReportSummaryClipboard("expedition", options), payload);
        assert.equal(payload.sheet, "Base de Dados");
        assert.equal(payload.target, `C${firstRow}`);
        const rows = matrix(payload);
        assert.ok(rows.every(row => row.length === 8));
        assert.equal(firstRow + rows.length - 1, lastRow);
        assert.equal(rows[0][0], `Turno do ${window}`);
        assert.equal(rows[49][0], "Análise de Erros");
        assert.equal((payload.html.match(/<tr style="height:30px">/g) ?? []).length, 54);
    }
});

test("dados parciais mantêm os campos ausentes vazios e preservam os zeros", () => {
    updateReportContextField("plannedVolume", null);
    assert.equal(createReportSummaryClipboard("receipt").hasData, false);
    assert.equal(createReportSummaryClipboard("expedition").hasData, false);
    restoreExpeditionState({ routes: [{ ...routes[0], initialOrders: undefined }], floorVolume: 0 });
    let rows = matrix(createReportSummaryClipboard("receipt"));
    assert.deepEqual(rows[3], ["", "", "", "", "1", "", "1000", ""]);
    assert.deepEqual(rows[5], ["", "", "", "", "0", "", "01:05:30", ""]);
    assert.deepEqual(rows[8].slice(0, 4), ["", "", "", ""]);
    restoreExpeditionState({ routes: [], hasErrorData: true, errorTotals: { sortingErrors: 0, labelingErrors: 0 } });
    const payload = createReportSummaryClipboard("expedition");
    rows = matrix(payload);
    assert.equal(payload.hasData, true);
    assert.deepEqual(rows[51], ["0", "", "0", "", "", "", "", ""]);
    assert.deepEqual(rows[53], ["0", "", "", "", "", "", "", ""]);
    assert.throws(() => createReportSummaryClipboard("other"), /inválido/);
});

test("listas preservam campos ausentes, zeros e texto escapado sem copiar recebedores desmarcados", () => {
    restoreReceiptState({ operators: [
        { receiver: "[ops1]ANA&<SPX> SILVA", labeler: '[ops2]LIA" SOUZA', packagesReceived: 0, errorQuantity: 0 },
        { receiver: "Bruno", labeler: "", packagesReceived: null, errorQuantity: null },
        { receiver: "Caio", packagesReceived: 20, selected: false },
    ] });
    const payload = createReportSummaryClipboard("receipt");
    assert.equal(payload.hasData, true);
    assert.deepEqual(matrix(payload).slice(8, 10).map(row => row.slice(0, 4)), [
        ["[ops1] Ana&<spx>", '[ops2] Lia"', "0", "0"], ["Bruno", "", "", ""],
    ]);
    assert.match(payload.html, /Ana&amp;&lt;spx&gt;/);
    assert.match(payload.html, /Lia&quot;/);
    assert.doesNotMatch(payload.text, /Caio/);
});

test("nomes copiados mantêm o código OPS e apenas o primeiro nome com inicial maiúscula", () => {
    for (const [input, expected] of [
        ["[ops112064]MARIANE RAMOS DE OLIVEIRA", "[ops112064] Mariane"],
        [" [OPS209211] ANTONIO HENRIQUE ALVES ", "[ops209211] Antonio"],
        ["[ops434601]WILLIAN SILVA SOUZA", "[ops434601] Willian"],
        ["[ops209316]JOÃO PAULO", "[ops209316] João"],
        ["[ops434593]TAMIRES CRISTINA", "[ops434593] Tamires"],
        ["MARIANE RAMOS", "Mariane"], ["[ops112064]", "[ops112064]"], [null, ""], ["", ""],
    ]) assert.equal(formatReportPersonWithOps(input), expected);
    restoreReceiptState({ operators: [{ receiver: "[ops112064]MARIANE RAMOS DE OLIVEIRA",
        labeler: "[ops209316]JOÃO PAULO", packagesReceived: 10 }] });
    assert.deepEqual(matrix(createReportSummaryClipboard("receipt"))[8].slice(0, 4),
        ["[ops112064] Mariane", "[ops209316] João", "10", ""]);
    restoreExpeditionState({ routes: [{ ...routes[0], validationOperator: "[ops434601]WILLIAN SILVA SOUZA" }] });
    assert.equal(matrix(createReportSummaryClipboard("expedition"))[8][4], "[ops434601] Willian");
});

test("conferentes seguem o ranking selecionado, agrupam rotas validadas e mantêm tempo ausente vazio", () => {
    restoreExpeditionState({
        excludedOperatorKeys: ["caio"],
        routes: [
            { code: "AT1", status: "Validated", validationOperator: "Ana", validationDurationSeconds: 60 },
            { code: "AT2", status: "Validated", validationOperator: "Ana", validationDurationSeconds: 120 },
            { code: "AT3", status: "Validated", validationOperator: "Bruno", validationDurationSeconds: 0 },
            { code: "AT4", status: "Validated", validationOperator: "Bia" },
            { code: "AT5", status: "Validated", validationOperator: "Caio", validationDurationSeconds: 30 },
            { code: "AT6", status: "Created", validationOperator: "Duda", validationDurationSeconds: 30 },
        ],
    });
    const rows = matrix(createReportSummaryClipboard("expedition"));
    assert.deepEqual(rows.slice(8, 11).map(row => row.slice(4)), [
        ["Ana", "", "2", "00:01:30"], ["Bruno", "", "1", "00:00:00"], ["Bia", "", "1", ""],
    ]);
    assert.ok(rows.slice(11, 49).every(row => row.every(value => value === "")));
});

test("nova cópia com menos recebedores apaga as linhas restantes da lista anterior", () => {
    populate();
    assert.equal(matrix(createReportSummaryClipboard("receipt"))[9][0], "Bia");
    restoreReceiptState({ operators: [{ receiver: "Ana", packagesReceived: 10 }] });
    const rows = matrix(createReportSummaryClipboard("receipt"));
    assert.equal(rows.length, 54);
    assert.equal(rows[8][0], "Ana");
    assert.ok(rows.slice(9, 49).every(row => row.every(value => value === "")));
});

test("listas cheias cabem na última linha e excesso impede a cópia sem descartar pessoas", async t => {
    const writes = [];
    const { text, expeditionText } = setup(t, { write: async items => writes.push(await items[0].data["text/plain"].text()) });
    for (const [kind, limit, notificationText] of [["receipt", 41, text], ["expedition", 41, expeditionText]]) {
        const setCount = count => {
            if (kind === "receipt") {
                restoreReceiptState({ operators: Array.from({ length: count }, (_, index) => ({
                    receiver: `Pessoa ${index + 1}`, packagesReceived: 1,
                })) });
            } else {
                restoreExpeditionState({ routes: Array.from({ length: count }, (_, index) => ({
                    code: `AT${index + 1}`, status: "Validated", validationOperator: `Pessoa ${index + 1}`,
                })) });
            }
        };
        setCount(limit + 1);
        const button = new Button();
        bindReportSummaryCopyButton(button, { reportId: kind, kind, subscribe: [] });
        const before = writes.length;
        const invalid = createReportSummaryClipboard(kind);
        assert.ok(invalid.copyError.includes(`comporta ${limit}`));
        assert.equal(invalid.html, "");
        assert.deepEqual(createReportSummaryClipboard(kind === "receipt" ? "expedition" : "receipt"), invalid);
        await button.fire();
        assert.equal(writes.length, before);
        assert.equal(notificationText.textContent, invalid.copyError);
        setCount(limit);
        const valid = createReportSummaryClipboard(kind);
        assert.equal(valid.copyError, "");
        assert.equal(matrix(valid)[48][kind === "receipt" ? 0 : 4], "Pessoa");
        await button.fire();
        assert.equal(writes.length, before + 1);
    }
});

function replaceGlobal(t, name, value) {
    const original = Object.getOwnPropertyDescriptor(globalThis, name);
    Object.defineProperty(globalThis, name, { configurable: true, writable: true, value });
    t.after(() => {
        if (original) Object.defineProperty(globalThis, name, original);
        else delete globalThis[name];
    });
}

class Element {
    dataset = {};
    attributes = {};
    textContent = "";
    setAttribute(name, value) { this.attributes[name] = value; }
    removeAttribute(name) { delete this.attributes[name]; }
}
class Image extends Element {}
class Button extends Element {
    listeners = {};
    addEventListener(name, handler) { (this.listeners[name] ??= []).push(handler); }
    async fire(name = "click", event = {}) {
        await Promise.all((this.listeners[name] ?? []).map(handler => handler(event)));
    }
}

function createCopyButtons() {
    const receipt = new Button(), expedition = new Button(), reverse = new Button();
    const planning = new Button();
    const root = { querySelector: selector => ({
        "#receiptCopySummaryButton": receipt, "#expeditionCopySummaryButton": expedition,
        "#planningCopySummaryButton": planning,
        "#reverseCopySummaryButton": reverse,
    })[selector] };
    return { receipt, expedition, planning, reverse, root };
}

function setup(t, clipboard, { nativeCopy = false, clipboardItem = true } = {}) {
    const notification = new Element();
    const text = new Element();
    const expeditionNotification = new Element();
    const expeditionText = new Element();
    const planningNotification = new Element();
    const planningText = new Element();
    const reverseNotification = new Element();
    const reverseText = new Element();
    const elements = {
        receiptNotification: notification, receiptNotificationIcon: new Image(), receiptNotificationText: text,
        expeditionNotification, expeditionNotificationIcon: new Image(), expeditionNotificationText: expeditionText,
        planningNotification, planningNotificationIcon: new Image(), planningNotificationText: planningText,
        reverseNotification, reverseNotificationIcon: new Image(), reverseNotificationText: reverseText,
    };
    replaceGlobal(t, "HTMLElement", Element);
    replaceGlobal(t, "HTMLButtonElement", Button);
    replaceGlobal(t, "HTMLImageElement", Image);
    const copyListeners = new Set();
    const nativeCopies = [];
    replaceGlobal(t, "document", {
        getElementById: id => elements[id],
        addEventListener: (type, handler) => { if (type === "copy") copyListeners.add(handler); },
        removeEventListener: (type, handler) => { if (type === "copy") copyListeners.delete(handler); },
        execCommand: command => {
            if (!nativeCopy || command !== "copy") return false;
            const data = {};
            const event = { clipboardData: { setData: (type, value) => { data[type] = value; } },
                preventDefault() { this.defaultPrevented = true; } };
            copyListeners.forEach(handler => handler(event));
            if (event.defaultPrevented) nativeCopies.push(data);
            return Boolean(event.defaultPrevented);
        },
    });
    replaceGlobal(t, "navigator", { clipboard });
    replaceGlobal(t, "ClipboardItem", clipboardItem ? class { constructor(data) { this.data = data; } } : undefined);
    return { notification, text, expeditionNotification, expeditionText, planningNotification, planningText,
        reverseNotification, reverseText, nativeCopies, copyListeners };
}

const receiptBinding = {
    reportId: "receipt", kind: "receipt",
    subscribe: [subscribeReceiptState, subscribeReceiptLinehaulState, subscribeReportContext],
};

test("botão de planejamento copia o relatório atual e indica C2:L3 da aba Modelo", async t => {
    const { planningNotification, planningText, nativeCopies } = setup(t, {}, { nativeCopy: true });
    const { planning, root } = createCopyButtons();
    assert.equal(initializeReportSummaryCopy(root), true);
    assert.equal(planning.disabled, true);
    restorePlanningState(createPlanningState());
    assert.equal(planning.disabled, false);
    for (const window of ["AM", "PM1", "PM2"]) {
        updateReportContextField("window", window);
        await planning.fire();
        const copy = nativeCopies.at(-1);
        assert.match(copy["text/plain"], /^PLANEJAMENTO LM HUB SP 63\t/);
        assert.match(copy["text/html"], /google-sheets-html-origin/);
        assert.match(copy["text/html"], />PLANEJAMENTO LM HUB SP 63<\/td>/);
    }
    assert.equal(nativeCopies.length, 3);
    assert.equal(planningNotification.dataset.notificationType, "success");
    assert.match(planningText.textContent, /Cole em C2:L3 da aba Modelo/);
    resetPlanningReport();
    assert.equal(planning.disabled, true);
});

test("clique grava o resumo do turno em HTML e TSV", async t => {
    populate();
    const writes = [];
    const { notification, text, copyListeners } = setup(t, { write: async items => writes.push(items[0].data) });
    const button = new Button();
    assert.equal(bindReportSummaryCopyButton(button, receiptBinding), true);
    assert.equal(bindReportSummaryCopyButton(button, receiptBinding), true);
    assert.equal(button.listeners.click.length, 1);
    assert.equal(button.listeners.contextmenu, undefined);
    await button.fire();
    assert.equal(await writes[0]["text/plain"].text(), createReportSummaryClipboard("receipt").text);
    assert.equal(await writes[0]["text/html"].text(), createReportSummaryClipboard("receipt").html);
    assert.equal(notification.dataset.notificationType, "success");
    assert.match(text.textContent, /Cole em C5 /);
    updateReportContextField("window", "PM1");
    await button.fire("contextmenu");
    assert.equal(writes.length, 1);
    await button.fire();
    assert.equal(await writes[1]["text/plain"].text(), createReportSummaryClipboard("receipt").text);
    assert.match(text.textContent, /Cole em C60 /);
    updateReportContextField("window", "PM2");
    await button.fire("click", { shiftKey: true });
    assert.equal(await writes[2]["text/plain"].text(), createReportSummaryClipboard("receipt").text);
    assert.match(text.textContent, /Cole em C115 /);
    assert.equal(copyListeners.size, 0);
});

test("evento nativo copia HTML e TSV juntos e lê os dados atuais após importação e edição", async t => {
    updateReportContextField("plannedVolume", null);
    const { nativeCopies, copyListeners } = setup(t, { write: async () => assert.fail("evento nativo deve ter prioridade") },
        { nativeCopy: true, clipboardItem: false });
    const button = new Button();
    bindReportSummaryCopyButton(button, receiptBinding);
    assert.equal(button.disabled, true);
    await button.fire();
    assert.deepEqual(nativeCopies, []);
    populate();
    assert.equal(button.disabled, false);
    updateReportContextField("plannedVolume", 4321);
    await button.fire();
    const payload = createReportSummaryClipboard("receipt");
    assert.equal(nativeCopies[0]["text/plain"], payload.text);
    assert.equal(nativeCopies[0]["text/html"], payload.html);
    assert.equal(matrix({ text: nativeCopies[0]["text/plain"] })[5][0], "4321");
    assert.equal(copyListeners.size, 0);
    resetReceiptReport();
    assert.equal(button.disabled, false);
    resetReceiptLinehaulState();
    assert.equal(button.disabled, false);
    resetExpeditionReport();
    updateReportContextField("plannedVolume", null);
    assert.equal(button.disabled, true);
});

test("somente texto simples não informa sucesso nem substitui a cópia formatada", async t => {
    populate();
    const writes = [];
    const { notification, text, copyListeners } = setup(t, { writeText: async value => writes.push(value) }, { clipboardItem: false });
    const button = new Button();
    bindReportSummaryCopyButton(button, receiptBinding);
    await button.fire();
    assert.deepEqual(writes, []);
    assert.equal(notification.dataset.notificationType, "error");
    assert.match(text.textContent, /tabela com formatação/);
    assert.equal(copyListeners.size, 0);
});

test("falha de permissão e cliques duplicados restauram o botão e permitem nova tentativa", async t => {
    populate();
    let finish;
    const writes = [];
    const { notification, copyListeners } = setup(t, { write: value => {
        writes.push(value);
        return new Promise(resolve => { finish = resolve; });
    } });
    document.execCommand = () => { throw new Error("Native copy unavailable"); };
    const button = new Button();
    bindReportSummaryCopyButton(button, receiptBinding);
    const pending = button.fire();
    assert.equal(button.disabled, true);
    assert.equal(button.attributes["aria-busy"], "true");
    await button.fire();
    assert.equal(writes.length, 1);
    finish();
    await pending;
    navigator.clipboard.write = async () => { throw new Error("NotAllowedError"); };
    await button.fire();
    assert.equal(notification.dataset.notificationType, "error");
    assert.equal(button.disabled, false);
    assert.equal(button.attributes["aria-busy"], undefined);
    navigator.clipboard = undefined;
    await button.fire();
    assert.equal(notification.dataset.notificationType, "error");
    navigator.clipboard = { write: async value => writes.push(value) };
    await button.fire();
    assert.equal(notification.dataset.notificationType, "success");
    assert.equal(copyListeners.size, 0);
});

test("os dois botões copiam os mesmos dados e indicam o destino da janela", async t => {
    populate();
    const { text, expeditionText, nativeCopies } = setup(t, {}, { nativeCopy: true });
    const { receipt, expedition, root } = createCopyButtons();
    assert.equal(initializeReportSummaryCopy(root), true);
    assert.equal(initializeReportSummaryCopy(root), true);
    updateReportContextField("plannedVolume", 4321);
    for (const [window, target] of [["AM", "C5"], ["PM1", "C60"], ["PM2", "C115"]]) {
        updateReportContextField("window", window);
        for (const button of [receipt, expedition]) {
            assert.ok(button.title.includes(`${target} da aba Base de Dados (${window})`));
            assert.equal(button.listeners.click.length, 1);
            await button.fire();
        }
        assert.deepEqual(nativeCopies.at(-1), nativeCopies.at(-2));
        assert.equal(text.textContent, expeditionText.textContent);
        assert.ok(text.textContent.includes(`Cole em ${target} da aba Base de Dados (${window})`));
        const rows = matrix({ text: nativeCopies.at(-1)["text/plain"] });
        assert.equal(rows[0][0], `Turno do ${window}`);
        assert.equal(rows[5][0], "4321");
    }
    assert.equal(nativeCopies.length, 6);
    assert.equal(bindReportSummaryCopyButton(null, receiptBinding), false);
    const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
    assert.doesNotMatch(html, /id="(?:expeditionCopyErrorsButton|parcelCopySummaryButton)"/);
    assert.throws(() => createReportSummaryClipboard("parcel"), /inválido/);
    for (const id of ["receiptCopySummaryButton", "expeditionCopySummaryButton", "planningCopySummaryButton", "reverseCopySummaryButton"]) {
        assert.equal(html.split(`id="${id}"`).length - 1, 1);
    }
});

test("as duas origens acompanham dados isolados, restauração e limpeza", async t => {
    updateReportContextField("plannedVolume", null);
    const { nativeCopies } = setup(t, {}, { nativeCopy: true });
    const { root, receipt, expedition, planning, reverse } = createCopyButtons();
    initializeReportSummaryCopy(root);
    const assertEnabled = enabled => {
        assert.equal(receipt.disabled, !enabled);
        assert.equal(expedition.disabled, !enabled);
        assert.equal(planning.disabled, true);
        assert.equal(reverse.disabled, true);
    };
    assertEnabled(false);
    restoreExpeditionState({ hasErrorData: true, errorTotals: { sortingErrors: 2, labelingErrors: 3 } });
    assertEnabled(true);
    await receipt.fire();
    const rows = matrix({ text: nativeCopies.at(-1)["text/plain"] });
    assert.deepEqual(rows[3], Array(8).fill(""));
    assert.deepEqual(rows[51], ["2", "", "3", "", "", "", "", ""]);
    assert.deepEqual(rows[53], ["5", "", "", "", "", "", "", ""]);
    resetExpeditionReport();
    assertEnabled(false);
    restoreReceiptState({ operators: [{ receiver: "Lia", packagesReceived: 7 }] });
    assertEnabled(true);
    await expedition.fire();
    assert.deepEqual(matrix({ text: nativeCopies.at(-1)["text/plain"] })[8], ["Lia", "", "7", "", "", "", "", ""]);
    resetReceiptReport();
    assertEnabled(false);
    restoreReceiptLinehaulState({ linehauls: [{ code: "LH1", loadedOrders: 4, selected: true }] });
    assertEnabled(true);
    resetReceiptLinehaulState();
    assertEnabled(false);
    updateReportContextField("plannedVolume", 0);
    assertEnabled(true);
    await expedition.fire();
    assert.equal(matrix({ text: nativeCopies.at(-1)["text/plain"] })[5][0], "0");
    updateReportContextField("plannedVolume", null);
    restoreExpeditionState({ floorVolume: 0 });
    assertEnabled(true);
    await receipt.fire();
    assert.equal(matrix({ text: nativeCopies.at(-1)["text/plain"] })[5][4], "0");
    resetExpeditionReport();
    assertEnabled(false);
});
