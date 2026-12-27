import {
    calculatePlanningAverageSpr,
    canExportPlanningReport,
    getPlanningBacklogCodes,
    getPlanningLhQuantity,
    getPlanningLhSegregatedQuantity,
    hasPlanningToInformation,
} from "./calculations.js";

const lastDataRow = 6000;
const backlogStart = 7;
const scheduledStart = 7;
const scheduledEnd = 21;
const segregatedStart = 24;
const segregatedEnd = 38;
const tosStart = 41;
const columnWidths = [252, 302, 101, 21, 181, 181, 21, 101, 101, 101];
const dateFormat = new Intl.DateTimeFormat("pt-BR", {
    day: "2-digit", month: "2-digit", timeZone: "America/Sao_Paulo",
});
const timeFormat = new Intl.DateTimeFormat("pt-BR", {
    hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: "America/Sao_Paulo",
});

const blank = { background: "#101010", fontSize: 10, inlineFormattingOnly: true };
const section = { ...blank, background: "#333333", fontSize: 12, border: true };
const title = { ...section, fontSize: 20, bold: true };
const heading = { ...blank, background: "#262626", fontSize: 11, border: true };
const segregationHeading = { ...heading, fontSize: 12 };
const data = { ...blank, border: true };
const stripedData = { ...data, background: "#1b1b1b" };
const indicatorValue = { ...data, fontSize: 19 };
const gap = { ...blank, borderColor: "#101010", borderSides: ["left", "right"] };
const blankSummary = { ...blank, border: true, borderColor: "#101010" };
const separatorTop = { ...blank, borderColor: "#101010", borderSides: ["top"] };
const separatorBottom = { ...blank, borderColor: "#101010", borderSides: ["bottom"] };

function hasPlanningLhInformation(lh) {
    return Boolean(lh.code?.trim() || lh.origin?.trim() || Number.isFinite(lh.quantity)
        || lh.segregate || lh.segregateTos || lh.tos?.some(hasPlanningToInformation));
}

function getPlanningClipboardData(state) {
    const status = {
        target: "C2:L3", sheet: "Modelo", label: "Relatório de planejamento",
        shift: null, hasData: canExportPlanningReport(state), copyError: "",
    };
    const lhs = [...state.lhs];
    while (lhs.length > 0 && !hasPlanningLhInformation(lhs.at(-1))) lhs.pop();

    const segregated = lhs.filter(lh => lh.segregate);
    const tos = segregated.filter(lh => lh.segregateTos).flatMap(lh =>
        (lh.tos ?? []).filter(hasPlanningToInformation).map(to => [to.code, lh.code, to.quantity]),
    );
    const packages = getPlanningBacklogCodes(state, "packages");
    const bulky = getPlanningBacklogCodes(state, "bulky");
    const overflow = [
        [lhs, scheduledEnd - scheduledStart + 1, "LHs programados"],
        [segregated, segregatedEnd - segregatedStart + 1, "LHs a segregar"],
        [tos, lastDataRow - tosStart + 1, "TOs para segregar"],
        [packages, lastDataRow - backlogStart + 1, "pacotes normais no backlog"],
        [bulky, lastDataRow - backlogStart + 1, "pacotes volumosos no backlog"],
    ].find(([records, limit]) => records.length > limit);
    if (overflow) {
        const [records, limit, label] = overflow;
        status.copyError = `O modelo comporta até ${limit} ${label}, mas o relatório possui ${records.length}.`;
    }
    return { status, lhs, segregated, tos, packages, bulky };
}

function cell(value, style, span = 1, rowSpan = 1) {
    return { value, style, span, rowSpan };
}

function cells(values, style) {
    return values.map(value => cell(value, style));
}

// O HTML do Google Sheets usa referências relativas R1C1. O texto tabulado usa A1.
function formulaCell(value, style, textFormula, column, row, span = 1, rowSpan = 1) {
    const formula = textFormula.replace(/([A-Z])(\d+)/g, (_, letter, number) => {
        const rowOffset = Number(number) - row;
        const columnOffset = letter.charCodeAt(0) - column.charCodeAt(0);
        const relativeRow = rowOffset ? `R[${rowOffset}]` : "R";
        const relativeColumn = columnOffset ? `C[${columnOffset}]` : "C";
        return relativeRow + relativeColumn;
    });
    return { ...cell(value, style, span, rowSpan), formula, textFormula };
}

function dataStyle(row) {
    const inSegregationBlock = row > scheduledEnd && row <= segregatedEnd;
    const striped = inSegregationBlock ? row % 2 === 1 : row % 2 === 0;
    return striped ? stripedData : data;
}

function backlogStyle(row) {
    // O modelo usa fundos fixos nas últimas linhas do backlog.
    if (row >= 5988 && row <= 5995) return data;
    if (row === 5997) return stripedData;
    return dataStyle(row);
}

function recordCells(record, row) {
    const values = record
        ? record.map((value, index) => {
            if (index === 0 && row <= scheduledEnd && !value?.trim()) return "";
            return value == null || value === "" ? "—" : value;
        })
        : ["", "", ""];
    const style = row >= 5979 ? stripedData : dataStyle(row);
    if (row >= segregatedStart && row <= segregatedEnd) {
        return [cell(values[0], data), ...cells(values.slice(1), style)];
    }
    return cells(values, style);
}

function createPlanningSummaryRows(state, lhs, segregatedLhs, packages, bulky) {
    const lhCodes = new Set(lhs.map(lh => lh.code?.trim().toUpperCase()).filter(Boolean));
    const segregatedVolume = getPlanningLhQuantity(segregatedLhs);
    const metrics = [
        ["Qtd de LHs", lhCodes.size, `=COUNTUNIQUE(C${scheduledStart}:C${scheduledEnd})`],
        ["Volume nos LHs", getPlanningLhQuantity(lhs), `=SUM(E${scheduledStart}:E${scheduledEnd})`],
        ["Volume Segregado", segregatedVolume, `=SUM(E${segregatedStart}:E${segregatedEnd})`],
        ["Qtd Backlog Pacotes", packages.length, `=COUNTUNIQUE(G${backlogStart}:G${lastDataRow + 1})`],
        ["Qtd Backlog Volumosos", bulky.length, `=COUNTUNIQUE(H${backlogStart}:H${lastDataRow + 1})`],
    ];
    const estimated = metrics.slice(1).reduce((total, [, value]) => total + value, 0);
    const rows = new Map([
        [5, [cell("Resumo do Planejamento", section, 3)]],
        [11, [cell("", gap, 3)]],
        [12, [cell("Volume Estimado", section, 3)]],
        [13, [formulaCell(estimated, indicatorValue, "=SUM(L7:L10)", "J", 13, 3, 2)]],
        [14, [null, null, null]],
        [15, [cell("", gap, 3)]],
        [16, [cell("SPR Médio", section, 3)]],
        [17, [cell(calculatePlanningAverageSpr(state), indicatorValue, 3, 2)]],
        [18, [null, null, null]],
        [19, [cell("", gap, 3)]],
        [20, [cell("CAP do Dia", section, 3)]],
        [21, [cell(state.dailyCapacity, indicatorValue, 3, 2)]],
        [22, [null, null, null]],
        [23, [cell("", blankSummary, 3)]],
    ]);
    for (const [index, [name, value, formula]] of metrics.entries()) {
        const row = 6 + index;
        const style = index % 2 === 0 ? data : stripedData;
        rows.set(row, [
            cell(name, { ...style, textAlign: "left" }, 2),
            formulaCell(value, style, formula, "L", row),
        ]);
    }
    return rows;
}

function createPlanningClipboardRows(state, { lhs, segregated, tos, packages, bulky }, { shift, now }) {
    const lastUsedRow = Math.max(
        22,
        scheduledStart + lhs.length - 1,
        segregated.length > 0 ? segregatedStart + segregated.length - 1 : 0,
        tos.length > 0 ? tosStart + tos.length - 1 : 0,
        backlogStart + Math.max(packages.length, bulky.length) - 1,
    );
    const left = new Map([
        [5, [cell("LHs Programados", section, 3)]],
        [6, cells(["LHs Programados", "Origem", "QTD"], heading)],
        [22, [cell("", gap, 3)]],
        [23, cells(["LHs a Segregar", "Origem", "QTD"], segregationHeading)],
        [39, [cell("", gap, 3)]],
        [40, cells(["TOs para Segregar", "LH", "QTD"], segregationHeading)],
    ]);
    const segregatedLhs = segregated.map(lh => ({
        code: lh.code, origin: lh.origin, quantity: getPlanningLhSegregatedQuantity(lh),
    }));
    const recordSections = [
        [scheduledStart, scheduledEnd, lhs.map(lh => [lh.code, lh.origin, lh.quantity])],
        [segregatedStart, segregatedEnd, segregatedLhs.map(lh => [lh.code, lh.origin, lh.quantity])],
        [tosStart, lastDataRow, tos],
    ];
    for (const [start, end, records] of recordSections) {
        const lastSectionRow = Math.min(end, lastUsedRow);
        for (let row = start; row <= lastSectionRow; row += 1) {
            left.set(row, recordCells(records[row - start], row));
        }
    }

    const reportTitle = `PLANEJAMENTO LM HUB SP 63 - ${shift} ${dateFormat.format(now)} ${timeFormat.format(now)}`;
    const rows = [
        [cell(reportTitle, title, columnWidths.length, 2)],
        Array(columnWidths.length).fill(null),
        [...cells(["", "", "", ""], blank), cell("", blank, 2), ...cells(["", "", "", ""], blank)],
    ];
    const summary = createPlanningSummaryRows(state, lhs, segregatedLhs, packages, bulky);
    const emptySummary = [cell("", blankSummary, 3)];
    const unmergedSummary = cells(["", "", ""], blankSummary);
    const backlogHeadings = new Map([
        [5, [cell("Backlog Adicionado", section, 2)]],
        [6, cells(["Pacotes Normais", "Pacotes Volumosos"], heading)],
    ]);
    for (let row = 5; row <= lastUsedRow; row += 1) {
        const backlogIndex = row - backlogStart;
        const backlog = backlogHeadings.get(row) ?? cells([packages[backlogIndex], bulky[backlogIndex]], backlogStyle(row));
        const leftSeparator = row === 5 ? cell("", separatorTop, 1, lastUsedRow - 4) : null;
        const separatorStyle = row === 5 ? separatorTop : row === lastDataRow ? separatorBottom : blank;
        const rightSeparator = cell("", separatorStyle);
        const summaryCells = row >= 5988 && row <= 5997 ? unmergedSummary : summary.get(row) ?? emptySummary;
        rows.push([...left.get(row), leftSeparator, ...backlog, rightSeparator, ...summaryCells]);
    }
    return rows;
}

export { columnWidths, createPlanningClipboardRows, getPlanningClipboardData };
