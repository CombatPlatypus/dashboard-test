import { getReportContext, subscribeReportContext } from "./core/report-context.js";
import { requestReportUpdate } from "./core/report-updates.js";
import { formatReportPersonWithOps } from "./core/person-name.js";
import { getReceiptState, getReceiptSummary, subscribeReceiptState } from "./receipt/state.js";
import { getReceiptLinehaulState, getReceiptLinehaulSummary, subscribeReceiptLinehaulState } from "./receipt/linehaul-state.js";
import { getExpeditionChangeScope, getExpeditionState, getExpeditionSummary, getExpeditionErrorAnalysis, getExpeditionOperatorRanking, subscribeExpeditionState } from "./expedition/state.js";
import { getPlanningState, subscribePlanningState } from "./planning/state.js";
import { hasPlanningExportInputChanged } from "./planning/calculations.js";
import { columnWidths as planningColumnWidths, createPlanningClipboardRows, getPlanningClipboardData } from "./planning/clipboard.js";
import { getReverseTotals, normalizeReverseTransfers } from "./reverse/model.js";
import { getReverseSnapshot, getReverseStateTotals, subscribeReverseState } from "./reverse/state.js";
import { setReportNotification } from "./report-notifications.js";

const shiftRows = { AM: 5, PM1: 60, PM2: 115 };
const operationDataSheet = "Base de Dados";
const operatorCapacity = 41;
const reverseClipboardDestination = {
    target: "C175", sheet: operationDataSheet, label: "Resumo de reversa", shift: null, copyError: "",
};
const shiftClipboardPalette = { background: "#101010", color: "#f8faf8", borderColor: "#626262" };
const errorDataStyle = { ...shiftClipboardPalette, fontSize: 10, border: true };
const errorHeaderStyle = { ...errorDataStyle, fontSize: 11 };
const reverseValueStyle = { background: "#101010", fontSize: 20, border: true };
const reverseHeaderStyle = { background: "#333333", fontSize: 11, border: true };
const rateFormatter = new Intl.NumberFormat("pt-BR", {
    style: "percent", minimumFractionDigits: 2, maximumFractionDigits: 2,
});
// Sheets' clipboard fields: centered alignment (64 | 128), font family (4096) and size (8192).
const sheetsFormatFields = 64 | 128 | 4096 | 8192;
const sheetsColorFields = 2 | 2048;

function formatDuration(seconds) {
    if (seconds === null || seconds === undefined) return "";
    const total = Math.max(0, Math.round(seconds));
    return [Math.floor(total / 3600), Math.floor(total % 3600 / 60), total % 60]
        .map(value => String(value).padStart(2, "0")).join(":");
}

function escapeHtml(value) {
    return String(value ?? "").replace(/[&<>"']/g, character => ({
        "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
    })[character]);
}

function sheetsColor(hex) {
    return { "1": 2, "2": Number.parseInt(hex.slice(1), 16) };
}

function createStyledCellAttributes({
    background, fontSize, bold, border, borderSides, borderColor = "#626262", bottom, inlineFormattingOnly,
    textAlign = "center", color = "#e4e6eb",
}) {
    const alignment = bottom ? "bottom" : "middle";
    const stroke = `1px solid ${borderColor}`;
    const borderCss = borderSides
        ? ["top", "right", "bottom", "left"].map(side => `border-${side}:${borderSides.includes(side) ? stroke : "none"}`).join(";")
        : `border:${border ? stroke : "none"}`;
    const css = [
        `background-color:${background}`, `color:${color}`, "font-family:Open Sans",
        `font-size:${fontSize}pt`, `font-weight:${bold ? "bold" : "normal"}`,
        `text-align:${textAlign}`, `vertical-align:${alignment}`, "white-space:nowrap",
        borderCss,
    ].join(";");
    if (inlineFormattingOnly) return `style="${css}"`;

    // Sheets stores fill, text color and bold in fields 4, 14 and 17, with bit flags for each.
    const format = {
        "2": sheetsFormatFields | sheetsColorFields | (bold ? 16384 : 0),
        "4": sheetsColor(background), "9": 1, "10": bottom ? 2 : 1,
        "14": sheetsColor(color), "15": "Open Sans", "16": fontSize,
    };
    if (bold) format["17"] = 1;
    return `data-sheets-userformat='${JSON.stringify(format)}' align="center" valign="${alignment}" style="${css}"`;
}

function createStyledClipboardCell({ value, span, rowSpan, style, textValue, numberFormat, inferValueType, formula }, attributes) {
    if (!attributes.has(style)) attributes.set(style, createStyledCellAttributes(style));
    let typedValue = "";
    if (!inferValueType && value != null && value !== "") {
        const data = typeof value === "number" ? { "1": 3, "3": value } : { "1": 2, "2": String(value) };
        typedValue = ` data-sheets-value="${escapeHtml(JSON.stringify(data))}"`;
    }
    const numberFormatAttribute = numberFormat
        ? ` data-sheets-numberformat="${escapeHtml(JSON.stringify({ "1": 2, "2": numberFormat, "3": 1 }))}"`
        : "";
    const formulaAttribute = formula ? ` data-sheets-formula="${escapeHtml(formula)}"` : "";
    return `<td rowspan="${rowSpan}" colspan="${span}" ${attributes.get(style)}${typedValue}${numberFormatAttribute}${formulaAttribute}>${escapeHtml(textValue ?? value)}</td>`;
}

// HTML carries the template's merges; TSV keeps a placeholder for every physical column.
function createClipboardTable(rows, { columnWidth = 150, columnWidths, palette, getRowHeight = () => 25 } = {}) {
    const text = rows.map(row => row.flatMap(cell => {
        if (!cell) return [""];
        const { value, span, style } = cell;
        const content = String(cell.textFormula ?? cell.textValue ?? value ?? "");
        const field = style && /[\t\r\n"]/.test(content) ? `"${content.replaceAll('"', '""')}"` : content;
        return [field, ...Array(span - 1).fill("")];
    }).join("\t")).join("\n");
    // Sheets only applies data-sheets-* formatting when its clipboard origin marker is present.
    const columnCount = rows[0].reduce((total, cell) => total + cell.span, 0);
    const widths = columnWidths ?? Array(columnCount).fill(columnWidth);
    const columns = '<colgroup>' + widths.map(width => `<col width="${width}" style="width:${width}px">`).join("") + '</colgroup>';
    const baseFormat = { "2": sheetsFormatFields, "9": 1, "10": 1 };
    const borderColor = palette?.borderColor ?? "#000000";
    let colorStyles = "";
    if (palette) {
        const { background, color } = palette;
        baseFormat["2"] |= sheetsColorFields;
        baseFormat["4"] = sheetsColor(background);
        baseFormat["14"] = sheetsColor(color);
        colorStyles = `background-color:${background};color:${color};`;
    }
    const styledAttributes = new WeakMap();
    const html = '<html><head><meta charset="utf-8"></head><body><!--StartFragment-->' +
        '<google-sheets-html-origin><table xmlns="http://www.w3.org/1999/xhtml" data-sheets-root="1" data-sheets-baot="1" ' +
        'cellspacing="0" cellpadding="0" dir="ltr" style="table-layout:fixed;border-collapse:collapse;font-family:Roboto;font-size:10pt">' +
        columns + '<tbody>' + rows.map((row, index) =>
        `<tr style="height:${getRowHeight(index)}px">` + row.map(cell => {
            if (!cell) return "";
            if (cell.style) return createStyledClipboardCell(cell, styledAttributes);
            const { value, span, fontSize, fontFamily } = cell;
            const format = JSON.stringify({ ...baseFormat, "15": fontFamily, "16": fontSize });
            return `<td rowspan="1" colspan="${span}" width="${columnWidth * span}" data-sheets-userformat='${format}' align="center" valign="middle" ` +
                `style="${colorStyles}border:1px solid ${borderColor};width:${columnWidth * span}px;text-align:center;vertical-align:middle;font-family:${fontFamily};font-size:${fontSize}pt;font-weight:normal;white-space:nowrap">${escapeHtml(value)}</td>`;
        }).join("") + "</tr>",
    ).join("") + '</tbody></table></google-sheets-html-origin><!--EndFragment--></body></html>';
    return { text, html };
}

function getShiftClipboardStatus(shift, receipt, unloaded, expedition) {
    const hasData = receipt.expectedVolume != null || unloaded.hasData ||
        receipt.operators?.some(operator => operator.selected !== false) ||
        expedition.routes?.length > 0 || expedition.hasErrorData === true || expedition.floorVolume != null;
    return { target: `C${shiftRows[shift]}`, sheet: operationDataSheet, label: "Resumo do turno", shift, hasData, copyError: "" };
}

function getReportSummaryCopyStatus(kind) {
    if (kind === "planning") return getPlanningClipboardData(getPlanningState()).status;
    if (kind === "reverse") return { ...reverseClipboardDestination, hasData: getReverseSnapshot().transfers.length > 0 };

    if (kind === "receipt" || kind === "expedition") {
        return getShiftClipboardStatus(getReportContext().window, getReceiptState(), getReceiptLinehaulSummary(), getExpeditionState());
    }
    throw new Error("Tipo de resumo inválido.");
}

function operationCell(value, span, style, rowSpan = 1) {
    return { value, span, style, rowSpan };
}

function errorPercentCell(value) {
    const cell = operationCell(value, 2, errorDataStyle);
    return value == null ? cell : { ...cell, textValue: rateFormatter.format(value), numberFormat: "0.00%" };
}

function createErrorClipboardRows(analysis) {
    const headers = labels => labels.map(label => operationCell(label, 2, errorHeaderStyle));
    const value = quantity => operationCell(quantity, 2, errorDataStyle);
    return [
        [operationCell("Análise de Erros", 8, { ...errorHeaderStyle, fontSize: 12 })],
        headers(["Sorting", "Etiquetagem", "Revertidos", "Taxa de Revertidos"]),
        [value(analysis.sortingErrors), value(analysis.labelingErrors), value(analysis.totalRevertedErrors), errorPercentCell(analysis.revertedRate)],
        headers(["Total de Erros", "Taxa de Erros", "Saldo Final", "Taxa Final"]),
        [value(analysis.totalErrors), errorPercentCell(analysis.errorRate), value(analysis.finalErrors), errorPercentCell(analysis.finalRate)],
    ];
}

function createReverseClipboardRows(totals) {
    const { returnMissorted, liquidate, confiscated } = totals.quantities;
    return [
        [operationCell("Reversa no Piso", 8, { ...reverseHeaderStyle, fontSize: 12 })],
        ["Return / Missorting", "Liquidate", "Confiscado", "Total"].map(label => operationCell(label, 2, reverseHeaderStyle)),
        [returnMissorted, liquidate, confiscated, totals.total].map(value => operationCell(totals.hasData ? value : null, 2, reverseValueStyle, 2)),
        Array(8).fill(null),
    ];
}

function createShiftClipboard(shift, receipt, linehaul, expedition) {
    const unloaded = getReceiptLinehaulSummary(linehaul);
    const status = getShiftClipboardStatus(shift, receipt, unloaded, expedition);
    const receivers = (receipt.operators ?? []).filter(operator => operator.selected !== false);
    const checkers = getExpeditionOperatorRanking(expedition).filter(operator => operator.selected !== false);
    for (const [list, count] of [["recebedores", receivers.length], ["conferentes", checkers.length]]) {
        if (count > operatorCapacity) {
            const copyError = `A lista de ${list} tem ${count} registros, mas a janela ${shift} comporta ${operatorCapacity}. Reduza a seleção antes de copiar.`;
            return { ...status, copyError, text: "", html: "" };
        }
    }

    const received = getReceiptSummary(receipt);
    const summary = getExpeditionSummary(expedition);
    const errors = getExpeditionErrorAnalysis(expedition, { summary, includeStreets: false });
    const cell = (value, span = 2, fontSize = 10) => ({ value, span, fontSize, fontFamily: "Open Sans" });
    const headings = (...values) => values.map(value => cell(value, 2, 11));
    const rows = [
        [operationCell(`Turno do ${shift}`, 8, { ...errorHeaderStyle, background: "#333333", fontSize: 12 })],
        [cell("Último Processamento", 4, 11), cell("Última Expedição", 4, 11)],
        headings("LHs Descarregados", "Volume Descarregado", "Rotas Conferidas", "Volume Expedido e Inicial"),
        [cell(unloaded.hasData ? unloaded.unloadedCount : null), cell(unloaded.hasData ? unloaded.unloadedVolume : null),
            cell(summary.hasData ? summary.validatedRoutes : null), cell(summary.hasData ? summary.volumeChecked : null, 1),
            cell(summary.hasData ? summary.totalInitialOrders : null, 1)],
        headings("Volume Esperado", "Volume Recebido", "Volume no Piso", "Duração"),
        [cell(receipt.expectedVolume), cell(received.receivedVolume), cell(summary.floorVolume), cell(formatDuration(summary.expeditionDurationSeconds))],
        [cell("Lista de Recebedores", 4, 12), cell("Lista de Conferentes", 4, 12)],
        [cell("Recebor SPX", 1, 11), cell("Etiquetador", 1, 11), cell("Recebido", 1, 11), cell("Erros", 1, 11),
            cell("Conferente SPX", 2, 11), cell("Rotas Feitas", 1, 11), cell("Tempo Médio", 1, 11)],
    ];
    // Both lists have a fixed place in the template, even when only one report has data.
    for (let index = 0; index < operatorCapacity; index++) {
        const receiver = receivers[index];
        const checker = checkers[index];
        rows.push([
            cell(formatReportPersonWithOps(receiver?.receiver), 1), cell(formatReportPersonWithOps(receiver?.labeler), 1),
            cell(receiver?.packagesReceived, 1), cell(receiver?.errorQuantity, 1), cell(formatReportPersonWithOps(checker?.operator)),
            cell(checker?.routesChecked, 1), cell(formatDuration(checker?.averageDurationSeconds), 1),
        ]);
    }
    rows.push(...createErrorClipboardRows(errors));
    return { ...status, ...createClipboardTable(rows, { palette: shiftClipboardPalette, getRowHeight: () => 30 }) };
}

function createReportSummaryClipboard(kind, {
    context,
    receipt,
    linehaul,
    expedition,
    planning,
    reverse,
} = {}) {
    if (kind === "planning") {
        const state = planning ?? getPlanningState();
        const data = getPlanningClipboardData(state);
        const { status } = data;
        if (!status.hasData || status.copyError) return { ...status, text: "", html: "" };
        const rows = createPlanningClipboardRows(state, data);
        return { ...status, ...createClipboardTable(rows, {
            columnWidths: planningColumnWidths, getRowHeight: index => index === 2 ? 20 : 30,
        }) };
    }
    if (kind === "reverse") {
        const totals = reverse ? getReverseTotals(normalizeReverseTransfers(reverse.transfers)) : getReverseStateTotals();
        return {
            ...reverseClipboardDestination, hasData: totals.hasData,
            ...createClipboardTable(createReverseClipboardRows(totals), { getRowHeight: () => 30 }),
        };
    }
    if (kind === "receipt" || kind === "expedition") {
        return createShiftClipboard((context ?? getReportContext()).window, receipt ?? getReceiptState(),
            linehaul ?? getReceiptLinehaulState(), expedition ?? getExpeditionState());
    }
    throw new Error("Tipo de resumo inválido.");
}

function writeSummaryCopyEvent(payload) {
    if (typeof document?.execCommand !== "function" || typeof document?.addEventListener !== "function") return false;
    let handled = false;
    const onCopy = event => {
        if (!event.clipboardData) return;
        event.clipboardData.setData("text/html", payload.html);
        event.clipboardData.setData("text/plain", payload.text);
        event.preventDefault();
        handled = true;
    };
    document.addEventListener("copy", onCopy);
    try {
        return document.execCommand("copy") && handled;
    } catch {
        return false;
    } finally {
        document.removeEventListener("copy", onCopy);
    }
}

async function writeSummaryClipboard(payload) {
    // DataTransfer retains table metadata that the async clipboard path can sanitize.
    // https://chromium.googlesource.com/chromium/src/+/main/third_party/blink/renderer/core/clipboard/README.md#sanitization
    if (writeSummaryCopyEvent(payload)) return;
    const clipboard = navigator.clipboard;
    if (typeof clipboard?.write === "function" && typeof ClipboardItem === "function") {
        await clipboard.write([new ClipboardItem({
            "text/html": new Blob([payload.html], { type: "text/html" }),
            "text/plain": new Blob([payload.text], { type: "text/plain" }),
        })]);
    } else {
        throw new Error("Cópia formatada indisponível.");
    }
}

function bindReportSummaryCopyButton(button, {
    reportId, kind, subscribe, getStatus = () => getReportSummaryCopyStatus(kind),
}) {
    if (!(button instanceof HTMLButtonElement)) return false;
    if (button.dataset.summaryCopyInitialized === "true") return true;
    button.dataset.summaryCopyInitialized = "true";
    let busy = false;

    const destination = payload => `${payload.target} da ${payload.sheet ? `aba ${payload.sheet}` : "planilha"}`;

    function render() {
        const payload = getStatus();
        button.disabled = busy || !payload.hasData;
        if (payload.shift) button.title = `Copiar Processamento e Expedição para ${payload.target} da aba ${payload.sheet} (${payload.shift})`;
    }

    async function copy() {
        if (busy) return;
        const payload = createReportSummaryClipboard(kind);
        if (!payload.hasData) return;
        if (payload.copyError) {
            setReportNotification({ reportId, type: "error", message: payload.copyError });
            return;
        }
        busy = true;
        button.disabled = true;
        button.setAttribute("aria-busy", "true");

        try {
            await writeSummaryClipboard(payload);
            setReportNotification({ reportId, type: "success",
                message: `${payload.label} copiado. Cole em ${destination(payload)}${payload.shift ? ` (${payload.shift})` : ""}. Use Ctrl+V para manter mesclagens e alinhamento.`,
            });
        } catch {
            setReportNotification({ reportId, type: "error",
                message: "Não foi possível copiar a tabela com formatação. Verifique a permissão da área de transferência e acesse o dashboard por localhost ou HTTPS.",
            });
        } finally {
            busy = false;
            button.removeAttribute("aria-busy");
            render();
        }
    }

    button.addEventListener("click", copy);
    subscribe.forEach(listen => listen(() => requestReportUpdate(render)));
    render();
    return true;
}

function initializeReportSummaryCopy(root = document) {
    const receiptButton = root.querySelector("#receiptCopySummaryButton");
    const expeditionButton = root.querySelector("#expeditionCopySummaryButton");
    const planningButton = root.querySelector("#planningCopySummaryButton");
    const reverseButton = root.querySelector("#reverseCopySummaryButton");
    const shiftSubscriptions = [
        render => subscribeReportContext((_, change) => {
            if (change.type === "report-context-restored" || ["window", "plannedVolume"].includes(change.field)) render();
        }),
        render => subscribeReceiptState((_, change) => {
            if (change.type !== "operator-field-updated" && change.type !== "general-field-updated") render();
        }),
        render => subscribeReceiptLinehaulState((_, change) => {
            if (change.type === "linehaul-selection-updated" ||
                (change.type === "linehaul-record-updated" && ["vehiclePlate", "origin"].includes(change.field))) return;
            render();
        }),
        render => subscribeExpeditionState((_, change) => {
            const scope = getExpeditionChangeScope(change);
            if (scope.availability || scope.manualField === "floorVolume") render();
        }),
    ];
    const receiptBound = bindReportSummaryCopyButton(receiptButton, {
        reportId: "receipt", kind: "receipt", subscribe: shiftSubscriptions,
    });
    const expeditionBound = bindReportSummaryCopyButton(expeditionButton, {
        reportId: "expedition", kind: "expedition", subscribe: shiftSubscriptions,
    });
    const planningBound = bindReportSummaryCopyButton(planningButton, {
        reportId: "planning", kind: "planning",
        subscribe: [render => subscribePlanningState((state, change) => {
            if (hasPlanningExportInputChanged(change, state) || change.type === "lh-updated" || change.type.startsWith("to-")) render();
        })],
    });
    const reverseBound = bindReportSummaryCopyButton(reverseButton, {
        reportId: "reverse", kind: "reverse",
        subscribe: [render => subscribeReverseState((state, change) => {
            if (change.type !== "reverse-transfer-updated") render();
        })],
    });
    return receiptBound && expeditionBound && planningBound && reverseBound;
}

export {
    bindReportSummaryCopyButton,
    createClipboardTable,
    createReportSummaryClipboard,
    initializeReportSummaryCopy,
    writeSummaryClipboard,
};
