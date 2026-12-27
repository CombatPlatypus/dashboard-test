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
import { replaceParcelRows, resetParcelReport, restoreParcelState, toggleParcelOperatorBulky, updateParcelFilter } from "../js/reports/parcel-sweeper/state.js";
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
const parcelRows = [
    { trackingNumber: "BR1", countType: "Backlog", expected: "Y", operator: "[Ops100]ANA TESTE" },
    { trackingNumber: "BR2", countType: "Exception", expected: "Y", operator: "[ops100]ana teste" },
    { trackingNumber: "BR3", countType: "Missing", expected: "Y", operator: "[Ops100]ANA TESTE" },
    { trackingNumber: "BR4", countType: "Missing", expected: "Y" },
    { trackingNumber: "BR5", countType: "Mis-sorted", expected: "N", operator: "[Ops200]CAIO TESTE" },
    { trackingNumber: "BR6", countType: "Exception", expected: "N" },
];
const reverseTransfers = [
    { to: "TO1", quantities: { return: 5, missorted: 2, liquidate: 0, confiscated: 1 } },
    { to: "TO2", quantities: { return: 3, missorted: 0, liquidate: 7, confiscated: 2 } },
];

beforeEach(() => {
    resetReceiptReport();
    resetReceiptLinehaulState();
    resetExpeditionReport();
    resetPlanningReport();
    resetParcelReport();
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

test("processamento inclui o resumo e a lista dos recebedores selecionados em C7:F62", () => {
    populate();
    const payload = createReportSummaryClipboard("receipt");
    assert.equal(payload.target, "C7");
    assert.equal(payload.hasData, true);
    const rows = matrix(payload);
    assert.equal(rows.length, 56);
    assert.deepEqual(rows.slice(0, 9), [
        ["Último Processamento", "", "", ""],
        ["LHs Descarregados", "", "Volume Descarregado", ""],
        ["2", "", "1200", ""],
        ["Volume Esperado", "", "Volume Recebido", ""],
        ["1500", "", "1100", ""],
        ["Lista de Recebedores", "", "", ""],
        ["Recebor SPX", "Etiquetador", "Recebido", "Erros"],
        ["Ana", "Lia", "900", "12"],
        ["Bia", "Duda", "200", "0"],
    ]);
    assert.ok(rows.slice(9).every(row => row.every(value => value === "")));
    assert.doesNotMatch(payload.text, /Caio/);
    const workbook = XLSX.read(payload.html, { type: "string" });
    const sheet = workbook.Sheets[workbook.SheetNames[0]];
    assert.deepEqual(sheet["!merges"].map(XLSX.utils.encode_range), [
        "A1:D1", "A2:B2", "C2:D2", "A3:B3", "C3:D3", "A4:B4", "C4:D4", "A5:B5", "C5:D5", "A6:D6",
    ]);
    assert.equal(sheet.A3.v, 2);
    assert.equal(sheet.C3.v, 1200);
    assert.equal(sheet.A8.v, "Ana");
    assert.equal(sheet.B8.v, "Lia");
    assert.equal(sheet.C8.v, 900);
    assert.equal(sheet.D9.v, 0);
});

test("expedição inclui resumo, erros e lista de conferentes em G7:J62", () => {
    populate();
    const payload = createReportSummaryClipboard("expedition");
    assert.equal(payload.target, "G7");
    assert.equal(payload.hasData, true);
    const rows = matrix(payload);
    assert.equal(rows.length, 56);
    assert.deepEqual(rows.slice(0, 17), [
        ["Última Expedição", "", "", ""],
        ["Rotas Conferidas", "", "Volume Expedido e Inicial", ""],
        ["1", "", "1000", "1250"],
        ["Volume no Piso", "", "Duração", ""],
        ["100", "", "01:05:30", ""],
        ["Análise de Erros", "", "", ""],
        ["Sorting", "", "Etiquetagem", ""],
        ["30", "", "20", ""],
        ["Revertidos", "", "Taxa de Revertidos", ""],
        ["10", "", "20,00%", ""],
        ["Total de Erros", "", "Taxa de Erros", ""],
        ["50", "", "4,00%", ""],
        ["Saldo Final", "", "Taxa Final", ""],
        ["40", "", "4,00%", ""],
        ["Lista de Conferentes", "", "", ""],
        ["Conferente SPX", "", "Rotas Feitas", "Tempo Médio"],
        ["Ana", "", "1", "01:05:30"],
    ]);
    assert.ok(rows.slice(17).every(row => row.every(value => value === "")));
    const workbook = XLSX.read(payload.html, { type: "string" });
    const sheet = workbook.Sheets[workbook.SheetNames[0]];
    assert.equal(sheet["!merges"].length, 67);
    assert.ok(sheet["!merges"].some(range => XLSX.utils.encode_range(range) === "C2:D2"));
    assert.ok(!sheet["!merges"].some(range => XLSX.utils.encode_range(range) === "C3:D3"));
    assert.deepEqual([sheet.C3.v, sheet.D3.v], [1000, 1250]);
    assert.ok(sheet["!merges"].some(range => XLSX.utils.encode_range(range) === "A6:D6"));
    assert.ok(sheet["!merges"].some(range => XLSX.utils.encode_range(range) === "C14:D14"));
    assert.ok(sheet["!merges"].some(range => XLSX.utils.encode_range(range) === "A15:D15"));
    assert.ok(sheet["!merges"].some(range => XLSX.utils.encode_range(range) === "A17:B17"));
    assert.equal(sheet.A17.v, "Ana");
    assert.equal(sheet.C17.v, 1);
    assert.doesNotMatch(payload.text, /Processamento|Volume Recebido/);
});

test("parcel copia indicadores e distribuição por operador em C185:J199", () => {
    replaceParcelRows(parcelRows);
    const payload = createReportSummaryClipboard("parcel");
    assert.equal(payload.target, "C185");
    assert.equal(payload.sheet, "Base de Dados");
    assert.equal(payload.hasData, true);
    assert.equal(payload.copyError, "");
    const rows = matrix(payload);
    assert.equal(rows.length, 15);
    assert.ok(rows.every(row => row.length === 8));
    assert.deepEqual(rows.slice(0, 7), [
        ["Relatório Parcel Sweeper", "", "", "", "", "", "", ""],
        ["Porcentagem Total", "", "Total de Bipado", "Não Escaneados", "Pacotes Backlog", "Pacotes Exception", "Pacotes Missorted", ""],
        ["50,00%", "-", "4", "2", "1", "2", "1", ""],
        ["Distribuição por Operador", "", "", "", "", "", "", ""],
        ["Operador", "", "", "", "Quantidade", "", "Percentual", ""],
        ["[Ops100] Ana", "", "", "", "2", "", "66,67%", ""],
        ["[Ops200] Caio", "", "", "", "1", "", "33,33%", ""],
    ]);
    assert.ok(rows.slice(7).every(row => row.every(value => value === "")));
    const workbook = XLSX.read(payload.html, { type: "string" });
    const sheet = workbook.Sheets[workbook.SheetNames[0]];
    assert.deepEqual(sheet["!merges"].map(XLSX.utils.encode_range), [
        "A1:H1", "A2:B2", "G2:H2", "G3:H3", "A4:H4",
        ...Array.from({ length: 11 }, (_, index) => index + 5)
            .flatMap(row => [`A${row}:D${row}`, `E${row}:F${row}`, `G${row}:H${row}`]),
    ]);
    assert.equal(sheet.B3.v, "-");
    assert.deepEqual(["C3", "D3", "E3", "F3", "G3"].map(address => sheet[address].v), [4, 2, 1, 2, 1]);
    assert.equal(sheet.A6.v, "[Ops100] Ana");
    assert.equal(sheet.E6.v, 2);
    assert.equal([...payload.html.matchAll(/<col width="150"/g)].length, 8);
    assert.equal([...payload.html.matchAll(/<tr style="height:35px">/g)].length, 15);
    const percentages = [...payload.html.matchAll(/data-sheets-value="([^"]+)" data-sheets-numberformat="([^"]+)">([^<]+)</g)];
    const decode = attribute => JSON.parse(attribute.replaceAll("&quot;", '"'));
    assert.deepEqual(percentages.map(([, value, , text]) => [decode(value), text]), [
        [{ "1": 3, "3": 0.5 }, "50,00%"],
        [{ "1": 3, "3": 2 / 3 }, "66,67%"],
        [{ "1": 3, "3": 1 / 3 }, "33,33%"],
    ]);
    for (const [, , format] of percentages) {
        assert.equal(decode(format)["2"], "0.00%");
    }
    assert.match(payload.html, /background-color:#333333[^"]*font-family:Open Sans;.*font-size:12pt/);
    assert.match(payload.html, /background-color:#262626/);
    assert.match(payload.html, /background-color:#1b1b1b/);
    assert.match(payload.html, /text-align:center;vertical-align:middle;white-space:nowrap;border:1px solid #626262/);
});

test("parcel mantém zeros reais e deixa a porcentagem vazia quando não há base de cobertura", () => {
    let payload = createReportSummaryClipboard("parcel");
    assert.equal(payload.hasData, false);
    assert.deepEqual(matrix(payload)[2], Array(8).fill(""));
    replaceParcelRows([{ trackingNumber: "BR1", countType: "Missing", expected: "Y" }]);
    payload = createReportSummaryClipboard("parcel");
    assert.equal(payload.hasData, true);
    assert.deepEqual(matrix(payload)[2], ["0,00%", "-", "0", "1", "0", "0", "0", ""]);
    replaceParcelRows(parcelRows.map(row => ({ ...row, expected: "N" })));
    payload = createReportSummaryClipboard("parcel");
    assert.deepEqual(matrix(payload)[2], ["", "-", "4", "2", "1", "2", "1", ""]);
    replaceParcelRows(parcelRows.map(({ expected, ...row }) => row));
    assert.equal(matrix(createReportSummaryClipboard("parcel"))[2][0], "66,67%");
});

test("parcel copia o resumo completo em C185 independentemente da janela, do filtro e da classificação manual", () => {
    replaceParcelRows(parcelRows);
    const original = createReportSummaryClipboard("parcel");
    toggleParcelOperatorBulky("[Ops100]ANA TESTE");
    for (const window of ["AM", "PM1", "PM2"]) {
        updateReportContextField("window", window);
        for (const filter of ["backlog", "exception", "all"]) {
            updateParcelFilter(filter);
            const payload = createReportSummaryClipboard("parcel");
            assert.equal(payload.text, original.text);
            assert.equal(payload.html, original.html);
            assert.equal(payload.target, "C185");
            assert.equal(payload.shift, null);
        }
    }
});

test("botão do parcel acompanha importação, limpeza e restauração e orienta colar na Base de Dados", async t => {
    const { nativeCopies, parcelNotification, parcelText } = setup(t, {}, { nativeCopy: true, clipboardItem: false });
    const { parcel, root } = createCopyButtons();
    assert.equal(initializeReportSummaryCopy(root), true);
    assert.equal(initializeReportSummaryCopy(root), true);
    assert.equal(parcel.listeners.click.length, 1);
    assert.equal(parcel.disabled, true);
    await parcel.fire();
    assert.equal(nativeCopies.length, 0);
    replaceParcelRows(parcelRows);
    assert.equal(parcel.disabled, false);
    await parcel.fire();
    const payload = createReportSummaryClipboard("parcel");
    assert.equal(nativeCopies[0]["text/plain"], payload.text);
    assert.equal(nativeCopies[0]["text/html"], payload.html);
    assert.equal(parcelNotification.dataset.notificationType, "success");
    assert.equal(parcelText.textContent,
        "Relatório Parcel Sweeper copiado. Cole em C185 da aba Base de Dados. Use Ctrl+V para manter mesclagens e alinhamento.");
    assert.equal(parcel.attributes["aria-busy"], undefined);
    resetParcelReport();
    assert.equal(parcel.disabled, true);
    await parcel.fire();
    assert.equal(nativeCopies.length, 1);
    restoreParcelState({ rows: [{ trackingNumber: "BR1", countType: "Mis-sorted", expected: "Y" }] });
    assert.equal(parcel.disabled, false);
    await parcel.fire();
    const restored = matrix({ text: nativeCopies[1]["text/plain"] });
    assert.deepEqual(restored[2], ["100,00%", "-", "1", "0", "0", "0", "1", ""]);
    assert.ok(restored.slice(5).every(row => row.every(value => value === "")));
});

test("parcel avisa quando há mais que 10 operadores e mantém os totais de todo o relatório", async t => {
    const { nativeCopies, parcelText } = setup(t, {}, { nativeCopy: true });
    const { parcel, root } = createCopyButtons();
    initializeReportSummaryCopy(root);
    replaceParcelRows(Array.from({ length: 13 }, (_, index) => ({
        trackingNumber: `BR${index}`, countType: "Backlog",
        operator: `[Ops${100 + index}] Pessoa`,
    })));
    await parcel.fire();
    const rows = matrix({ text: nativeCopies[0]["text/plain"] });
    assert.deepEqual(rows[2], ["100,00%", "-", "13", "0", "13", "0", "0", ""]);
    assert.equal(rows.length, 15);
    assert.equal(rows[14][0], "[Ops109] Pessoa");
    assert.equal(rows[14][6], "7,69%");
    assert.match(parcelText.textContent, /A lista inclui 10 de 13 operadores\./);
    assert.ok(parcelText.textContent.length <= 146);
});

test("reversa copia totais e distribuição por TO em C201:J215", () => {
    const payload = createReportSummaryClipboard("reverse", { reverse: { transfers: reverseTransfers } });
    assert.equal(payload.target, "C201");
    assert.equal(payload.sheet, "Base de Dados");
    assert.equal(payload.hasData, true);
    assert.equal(payload.copyError, "");
    const rows = matrix(payload);
    assert.equal(rows.length, 15);
    assert.ok(rows.every(row => row.length === 8));
    assert.deepEqual(rows.slice(0, 7), [
        ["Relatório da Reversa", "", "", "", "", "", "", ""],
        ["Total da Reversa", "", "Return / Missorted", "", "Liquidate", "", "Confiscado", ""],
        ["20", "", "10", "", "7", "", "3", ""],
        ["Distribuição por TO", "", "", "", "", "", "", ""],
        ["TO", "", "Quantidade", "", "Percentual", "", "Tipo", ""],
        ["TO2", "", "12", "", "60,00%", "", "Return / Missorted / Liquidate / Confiscado", ""],
        ["TO1", "", "8", "", "40,00%", "", "Return / Missorted / Confiscado", ""],
    ]);
    assert.ok(rows.slice(7).every(row => row.every(value => value === "")));
    const workbook = XLSX.read(payload.html, { type: "string" });
    const sheet = workbook.Sheets[workbook.SheetNames[0]];
    assert.deepEqual(sheet["!merges"].map(XLSX.utils.encode_range), [
        "A1:H1",
        ...[2, 3].flatMap(row => [`A${row}:B${row}`, `C${row}:D${row}`, `E${row}:F${row}`, `G${row}:H${row}`]),
        "A4:H4",
        ...Array.from({ length: 11 }, (_, index) => index + 5)
            .flatMap(row => [`A${row}:B${row}`, `C${row}:D${row}`, `E${row}:F${row}`, `G${row}:H${row}`]),
    ]);
    assert.deepEqual([sheet.A3.v, sheet.C3.v, sheet.E3.v, sheet.G3.v], [20, 10, 7, 3]);
    assert.equal([...payload.html.matchAll(/<col width="150"/g)].length, 8);
    assert.deepEqual([...payload.html.matchAll(/<tr style="height:(\d+)px">/g)].map(([, height]) => Number(height)),
        [35, 35, 35, ...Array(12).fill(30)]);
    const cells = [...payload.html.matchAll(/<td\b([^>]*)>([^<]*)<\/td>/g)];
    assert.equal(cells.length, 54);
    for (const [, attributes] of cells) {
        assert.match(attributes, /border:1px solid #626262/);
        assert.match(attributes, /text-align:center;vertical-align:middle/);
    }
    assert.match(cells[0][1], /colspan="8"/);
    assert.match(cells[0][1], /font-size:12pt/);
    assert.match(payload.html, /data-sheets-value="\{&quot;1&quot;:3,&quot;3&quot;:12\}">12<\/td>/);
    assert.match(payload.html, /data-sheets-value="\{&quot;1&quot;:3,&quot;3&quot;:0.6\}" data-sheets-numberformat="[^"]+">60,00%<\/td>/);
});

test("reversa deixa totais vazios sem dados e preserva zeros com uma categoria importada", () => {
    let payload = createReportSummaryClipboard("reverse");
    assert.equal(payload.hasData, false);
    assert.deepEqual(matrix(payload)[2], Array(8).fill(""));
    upsertReverseTransfer({ to: "TO1", quantities: { return: 10 } });
    payload = createReportSummaryClipboard("reverse");
    assert.equal(payload.hasData, true);
    assert.deepEqual(matrix(payload)[2], ["10", "", "10", "", "0", "", "0", ""]);
    for (const window of ["AM", "PM1", "PM2"]) {
        updateReportContextField("window", window);
        assert.equal(createReportSummaryClipboard("reverse").target, "C201");
        assert.equal(createReportSummaryClipboard("reverse").shift, null);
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
        "Resumo de reversa copiado. Cole em C201 da aba Base de Dados. Use Ctrl+V para manter mesclagens e alinhamento.");
    upsertReverseTransfer({ to: "TO1", quantities: { return: 2 } });
    await reverse.fire();
    const updated = matrix({ text: nativeCopies[1]["text/plain"] });
    assert.deepEqual(updated[2], ["14", "", "5", "", "7", "", "2", ""]);
    assert.deepEqual(updated[6], ["TO1", "", "2", "", "14,29%", "", "Return / Missorted", ""]);
    resetReverseReport();
    assert.equal(reverse.disabled, true);
    await reverse.fire();
    assert.equal(nativeCopies.length, 2);
    restoreReverseState({ transfers: [reverseTransfers[0]] });
    assert.equal(reverse.disabled, false);
    await reverse.fire();
    const restored = matrix({ text: nativeCopies[2]["text/plain"] });
    assert.deepEqual(restored[2], ["8", "", "7", "", "0", "", "1", ""]);
    assert.deepEqual(restored[5], ["TO1", "", "8", "", "100,00%", "", "Return / Missorted / Confiscado", ""]);
    assert.ok(restored.slice(6).every(row => row.every(value => value === "")));
});

test("reversa copia as primeiras 10 TOs da prévia e calcula os percentuais sobre todos os pacotes", async t => {
    restoreReverseState({
        transfers: Array.from({ length: 11 }, (_, index) => ({
            to: `TO${index + 1}`, quantities: { return: index + 1 },
        })),
    });
    const { nativeCopies, reverseText } = setup(t, {}, { nativeCopy: true });
    const { reverse, root } = createCopyButtons();
    initializeReportSummaryCopy(root);
    await reverse.fire();
    const rows = matrix({ text: nativeCopies[0]["text/plain"] });
    assert.deepEqual(rows[2], ["66", "", "66", "", "0", "", "0", ""]);
    assert.equal(rows.length, 15);
    assert.deepEqual(rows[5], ["TO11", "", "11", "", "16,67%", "", "Return / Missorted", ""]);
    assert.deepEqual(rows[14], ["TO2", "", "2", "", "3,03%", "", "Return / Missorted", ""]);
    assert.match(reverseText.textContent, /A lista inclui 10 de 11 TOs\./);
    assert.ok(reverseText.textContent.length <= 146);
});

test("colagem dos turnos na Base de Dados inclui cores, bordas e fontes", () => {
    populate();
    for (const kind of ["receipt", "expedition"]) {
        const { html } = createReportSummaryClipboard(kind);
        assert.match(html, /<google-sheets-html-origin><table\b[^>]*data-sheets-root="1"/);
        assert.ok(html.startsWith('<html><head><meta charset="utf-8"></head><body><!--StartFragment-->'));
        assert.ok(html.endsWith('</tbody></table></google-sheets-html-origin><!--EndFragment--></body></html>'));
        assert.match(html, /data-sheets-baot="1"/);
        assert.equal([...html.matchAll(/<col width="150"/g)].length, 4);
        assert.equal([...html.matchAll(/<tr\b/g)].length, 56);
        const cells = [...html.matchAll(/<td\b([^>]*)>([^<]*)<\/td>/g)];
        assert.equal(cells.length, kind === "receipt" ? 210 : 151);
        for (const [, attributes] of cells) {
            const format = JSON.parse(attributes.match(/data-sheets-userformat='([^']+)'/)[1]);
            assert.equal(format["2"] & (64 | 128), 64 | 128);
            assert.equal(format["9"], 1);
            assert.equal(format["10"], 1);
            assert.match(attributes, /rowspan="1"/);
            const span = Number(attributes.match(/colspan="(\d+)"/)[1]);
            assert.match(attributes, new RegExp(`width="${150 * span}"`));
            assert.match(attributes, /text-align:center;vertical-align:middle/);
            assert.match(attributes, /background-color:#101010;color:#f8faf8;border:1px solid #626262;/);
            assert.equal(format["2"] & (2 | 2048), 2 | 2048);
            assert.deepEqual(format["4"], { "1": 2, "2": 0x101010 });
            assert.deepEqual(format["14"], { "1": 2, "2": 0xf8faf8 });
            assert.equal(format["2"] & (4096 | 8192), 4096 | 8192);
            assert.ok(["Roboto", "Arial"].includes(format["15"]));
            assert.match(attributes, new RegExp(`font-family:${format["15"]};font-size:${format["16"]}pt`));
        }
        const fontSizes = new Map(cells.map(([, attributes, value]) => [value,
            JSON.parse(attributes.match(/data-sheets-userformat='([^']+)'/)[1])["16"],
        ]));
        if (kind === "receipt") {
            assert.equal(fontSizes.get("Último Processamento"), 11);
            assert.equal(fontSizes.get("Lista de Recebedores"), 12);
            assert.equal(fontSizes.get("Recebor SPX"), 11);
            assert.equal(fontSizes.get("LHs Descarregados"), 11);
        } else {
            for (const title of ["Última Expedição", "Análise de Erros", "Lista de Conferentes"]) {
                assert.equal(fontSizes.get(title), 12);
            }
            assert.equal(fontSizes.get("Conferente SPX"), 11);
            assert.equal(fontSizes.get("Rotas Conferidas"), 11);
            assert.equal(fontSizes.get("Volume Expedido e Inicial"), 11);
        }
    }
});

test("resumos e listas ocupam apenas o bloco reservado de cada janela", () => {
    populate();
    const occupied = new Set();
    for (const [window, firstRow] of [["AM", 7], ["PM1", 67], ["PM2", 127]]) {
        const options = { context: { window } };
        const receipt = createReportSummaryClipboard("receipt", options);
        const expedition = createReportSummaryClipboard("expedition", options);
        assert.equal(receipt.target, `C${firstRow}`);
        assert.equal(expedition.target, `G${firstRow}`);
        assert.equal(matrix(receipt).length, 56);
        assert.equal(matrix(expedition).length, 56);
        for (const payload of [receipt, expedition]) {
            assert.ok(matrix(payload).every(row => row.length === 4));
            const heights = [...payload.html.matchAll(/<tr style="height:(\d+)px">/g)].map(([, height]) => Number(height));
            assert.deepEqual(heights, [35, ...Array(55).fill(window === "PM1" ? 21 : 30)]);
            const [, column, rowNumber] = payload.target.match(/^([A-Z]+)(\d+)$/);
            const pasted = new Map(matrix(payload).flatMap((row, rowOffset) => row.map((value, columnOffset) => {
                const cell = `${String.fromCharCode(column.charCodeAt(0) + columnOffset)}${Number(rowNumber) + rowOffset}`;
                assert.equal(occupied.has(cell), false, `${window}: sobreposição em ${cell}`);
                occupied.add(cell);
                return [cell, value];
            })));
            const valuesByRow = payload === receipt
                ? [[2, "2", "1200"], [4, "1500", "1100"], [7, "Ana", "900"], [8, "Bia", "200"]]
                : [[2, "1", "1000"], [4, "100", "01:05:30"], [7, "30", "20"],
                    [9, "10", "20,00%"], [11, "50", "4,00%"], [13, "40", "4,00%"], [16, "Ana", "1"]];
            const secondColumn = String.fromCharCode(column.charCodeAt(0) + 2);
            for (const [rowOffset, left, right] of valuesByRow) {
                assert.equal(pasted.get(`${column}${firstRow + rowOffset}`), left);
                assert.equal(pasted.get(`${secondColumn}${firstRow + rowOffset}`), right);
            }
            if (payload === expedition) assert.equal(pasted.get(`J${firstRow + 2}`), "1250");
        }
        for (const column of "CDEFGHIJ") {
            assert.equal(occupied.has(`${column}${firstRow - 2}`), false);
            assert.equal(occupied.has(`${column}${firstRow - 1}`), false);
            assert.equal(occupied.has(`${column}${firstRow + 56}`), false);
        }
    }
});

test("campos ausentes ficam vazios, zeros continuam numéricos e dados parciais não inventam resultados", () => {
    assert.equal(createReportSummaryClipboard("receipt").hasData, false);
    assert.equal(createReportSummaryClipboard("expedition").hasData, false);
    populate();
    resetReceiptLinehaulState();
    assert.deepEqual(matrix(createReportSummaryClipboard("receipt"))[2], ["", "", "", ""]);
    restoreExpeditionState({ routes, floorVolume: 0 });
    let rows = matrix(createReportSummaryClipboard("expedition"));
    assert.equal(rows[4][0], "0");
    assert.deepEqual(rows[9], ["", "", "", ""]);
    restoreExpeditionState({ routes: [{ ...routes[0], initialOrders: undefined }] });
    assert.deepEqual(matrix(createReportSummaryClipboard("expedition"))[2], ["1", "", "1000", ""]);
    restoreExpeditionState({ routes: [], hasErrorData: true, errorTotals: { sortingErrors: 0, labelingErrors: 0 } });
    const payload = createReportSummaryClipboard("expedition");
    rows = matrix(payload);
    assert.equal(payload.hasData, true);
    assert.deepEqual(rows[2], ["", "", "", ""]);
    assert.deepEqual(rows[7], ["0", "", "0", ""]);
    assert.deepEqual(rows[11], ["0", "", "", ""]);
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
    assert.deepEqual(matrix(payload).slice(7, 9), [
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
    assert.deepEqual(matrix(createReportSummaryClipboard("receipt"))[7],
        ["[ops112064] Mariane", "[ops209316] João", "10", ""]);
    restoreExpeditionState({ routes: [{ ...routes[0], validationOperator: "[ops434601]WILLIAN SILVA SOUZA" }] });
    assert.equal(matrix(createReportSummaryClipboard("expedition"))[16][0], "[ops434601] Willian");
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
    assert.deepEqual(rows.slice(16, 19), [
        ["Ana", "", "2", "00:01:30"], ["Bruno", "", "1", "00:00:00"], ["Bia", "", "1", ""],
    ]);
    assert.ok(rows.slice(19).every(row => row.every(value => value === "")));
});

test("nova cópia com menos recebedores apaga as linhas restantes da lista anterior", () => {
    populate();
    assert.equal(matrix(createReportSummaryClipboard("receipt"))[8][0], "Bia");
    restoreReceiptState({ operators: [{ receiver: "Ana", packagesReceived: 10 }] });
    const rows = matrix(createReportSummaryClipboard("receipt"));
    assert.equal(rows.length, 56);
    assert.equal(rows[7][0], "Ana");
    assert.ok(rows.slice(8).every(row => row.every(value => value === "")));
});

test("listas cheias cabem na última linha e excesso impede a cópia sem descartar pessoas", async t => {
    const writes = [];
    const { text, expeditionText } = setup(t, { write: async items => writes.push(await items[0].data["text/plain"].text()) });
    for (const [kind, limit, notificationText] of [["receipt", 49, text], ["expedition", 40, expeditionText]]) {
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
        await button.fire();
        assert.equal(writes.length, before);
        assert.equal(notificationText.textContent, invalid.copyError);
        setCount(limit);
        const valid = createReportSummaryClipboard(kind);
        assert.equal(valid.copyError, "");
        assert.equal(matrix(valid)[55][0], "Pessoa");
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
    const receipt = new Button(), expedition = new Button(), parcel = new Button(), reverse = new Button();
    const planning = new Button();
    const root = { querySelector: selector => ({
        "#receiptCopySummaryButton": receipt, "#expeditionCopySummaryButton": expedition,
        "#planningCopySummaryButton": planning,
        "#parcelCopySummaryButton": parcel, "#reverseCopySummaryButton": reverse,
    })[selector] };
    return { receipt, expedition, planning, parcel, reverse, root };
}

function setup(t, clipboard, { nativeCopy = false, clipboardItem = true } = {}) {
    const notification = new Element();
    const text = new Element();
    const expeditionNotification = new Element();
    const expeditionText = new Element();
    const planningNotification = new Element();
    const planningText = new Element();
    const parcelNotification = new Element();
    const parcelText = new Element();
    const reverseNotification = new Element();
    const reverseText = new Element();
    const elements = {
        receiptNotification: notification, receiptNotificationIcon: new Image(), receiptNotificationText: text,
        expeditionNotification, expeditionNotificationIcon: new Image(), expeditionNotificationText: expeditionText,
        planningNotification, planningNotificationIcon: new Image(), planningNotificationText: planningText,
        parcelNotification, parcelNotificationIcon: new Image(), parcelNotificationText: parcelText,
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
    return { notification, text, expeditionNotification, expeditionText, planningNotification, planningText, parcelNotification, parcelText,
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

test("clique grava apenas os dados e cabeçalhos do relatório em HTML e TSV", async t => {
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
    assert.match(text.textContent, /Cole em C7/);
    updateReportContextField("window", "PM1");
    await button.fire("contextmenu");
    assert.equal(writes.length, 1);
    await button.fire();
    assert.equal(await writes[1]["text/plain"].text(), createReportSummaryClipboard("receipt").text);
    assert.match(text.textContent, /Cole em C67/);
    updateReportContextField("window", "PM2");
    await button.fire("click", { shiftKey: true });
    assert.equal(await writes[2]["text/plain"].text(), createReportSummaryClipboard("receipt").text);
    assert.match(text.textContent, /Cole em C127/);
    assert.equal(copyListeners.size, 0);
});

test("evento nativo copia HTML e TSV juntos e lê os dados atuais após importação e edição", async t => {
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
    assert.equal(matrix({ text: nativeCopies[0]["text/plain"] })[4][0], "4321");
    assert.equal(copyListeners.size, 0);
    resetReceiptReport();
    assert.equal(button.disabled, false);
    resetReceiptLinehaulState();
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

test("ambos os botões atualizam as notificações e dicas de colagem conforme a janela selecionada", async t => {
    populate();
    const writes = [];
    const { text, expeditionText } = setup(t, { write: async items => writes.push(await items[0].data["text/plain"].text()) });
    const { receipt, expedition, root } = createCopyButtons();
    assert.equal(initializeReportSummaryCopy(root), true);
    assert.equal(initializeReportSummaryCopy(root), true);
    updateReportContextField("analyst", "Ana");
    updateReportContextField("plannedVolume", 4321);
    restoreReportContext({ window: "AM", analyst: "Bia", plannedVolume: 4321 });
    for (const [window, receiptTarget, expeditionTarget] of [
        ["AM", "C7", "G7"], ["PM1", "C67", "G67"], ["PM2", "C127", "G127"],
    ]) {
        updateReportContextField("window", window);
        for (const button of [receipt, expedition]) {
            await button.fire();
        }
        assert.equal(text.textContent,
            `Resumo de processamento copiado. Cole em ${receiptTarget} da aba Base de Dados (${window}). Use Ctrl+V para manter mesclagens e alinhamento.`);
        assert.equal(expeditionText.textContent,
            `Resumo de expedição e erros copiado. Cole em ${expeditionTarget} da aba Base de Dados (${window}). Use Ctrl+V para manter mesclagens e alinhamento.`);
    }
    assert.equal(writes.length, 6);
    assert.ok(writes.every(value => value.split("\n").length === 56));
    assert.equal(matrix({ text: writes[0] })[4][0], "4321");
    restoreReportContext({ window: "AM", plannedVolume: 4321 });
    assert.equal(expedition.listeners.click.length, 1);
    resetExpeditionReport();
    assert.equal(expedition.disabled, true);
    assert.equal(bindReportSummaryCopyButton(null, receiptBinding), false);
    const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
    for (const id of ["receiptCopySummaryButton", "expeditionCopySummaryButton", "planningCopySummaryButton", "parcelCopySummaryButton", "reverseCopySummaryButton"]) {
        assert.equal(html.split(`id="${id}"`).length - 1, 1);
    }
});
