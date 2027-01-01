import { parsePlanningBacklogCodes } from "./backlog.js";
import { getPlanningCollectionPoolExcludedCodes, hasPlanningCollectionPoolExclusionChange } from "./calculations.js";
import { getPlanningManualBacklog, getPlanningState, subscribePlanningState, updatePlanningCollectionPoolExclusion } from "./state.js";
import { requestReportUpdate } from "../core/report-updates.js";
import { filterParcelPackageRows } from "../parcel-sweeper/model.js";
import { getParcelSnapshot, getParcelStateSummary, hasParcelRowsChanged, subscribeParcelState } from "../parcel-sweeper/state.js";
import { setReportNotification } from "../report-notifications.js";

function getManualCollectionPoolCodes() {
    const { packages, bulky } = getPlanningManualBacklog();
    return parsePlanningBacklogCodes(`${packages}\n${bulky}`)
        .filter(code => /^BR-?[A-Z0-9]+(?:-[A-Z0-9]+)*$/i.test(code))
        .map(code => code.toUpperCase());
}

function downloadPlanningCollectionPool() {
    const parcel = getParcelSnapshot();
    const manualCodes = getManualCollectionPoolCodes();
    if (parcel.rows.length === 0 && manualCodes.length === 0) return;

    try {
        const { collectionPoolExclusions } = getPlanningState();
        const excludedCodes = getPlanningCollectionPoolExcludedCodes(collectionPoolExclusions);
        const { commonRows, bulkyRows } = getParcelStateSummary(parcel);
        const tableRows = new Set(filterParcelPackageRows(commonRows.concat(bulkyRows), parcel.activeFilter, excludedCodes));

        const workbookRows = [["SPX TN"]];
        const remainingManualCodes = new Set(manualCodes.filter(code => !excludedCodes.has(code)));
        // As tabelas compartilham as linhas da base. Percorrê-las na ordem de importação preserva as ocorrências visíveis de cada BR.
        for (const row of parcel.rows) {
            if (!tableRows.has(row)) continue;
            workbookRows.push([row.trackingNumber]);
            remainingManualCodes.delete(row.trackingNumber.toUpperCase());
        }
        for (const code of remainingManualCodes) {
            workbookRows.push([code]);
        }

        const xlsx = window.XLSX;
        const sheet = xlsx.utils.aoa_to_sheet(workbookRows);
        const workbook = xlsx.utils.book_new();
        xlsx.utils.book_append_sheet(workbook, sheet, "Parcel Sweeper");
        xlsx.writeFile(workbook, "add-collection-pool.xlsx", { compression: true });

        setReportNotification({
            reportId: "planning",
            type: "success",
            message: "Planilha da Collection Pool gerada.",
        });
    } catch (error) {
        console.error("Não foi possível gerar a planilha da Collection Pool.", error);
        setReportNotification({
            reportId: "planning",
            type: "error",
            message: "Não foi possível gerar a planilha da Collection Pool.",
        });
    }
}

function initializePlanningCollectionPoolExport(rootElement) {
    const button = rootElement.querySelector("#planningDownloadCollectionPoolButton");
    if (!(button instanceof HTMLButtonElement)) return false;
    if (button.dataset.collectionPoolExportInitialized === "true") return true;

    const textareas = rootElement.querySelectorAll("[data-planning-collection-pool-exclusion]");

    function renderExclusions({ collectionPoolExclusions }) {
        for (const textarea of textareas) {
            const text = collectionPoolExclusions[textarea.dataset.planningCollectionPoolExclusion];
            if (textarea.value !== text) textarea.value = text;
        }
    }

    function renderDownloadStatus() {
        const disabled = getParcelSnapshot().rows.length === 0 && getManualCollectionPoolCodes().length === 0;
        if (button.disabled !== disabled) button.disabled = disabled;
    }

    for (const textarea of textareas) {
        textarea.addEventListener("input", () => {
            updatePlanningCollectionPoolExclusion(textarea.dataset.planningCollectionPoolExclusion, textarea.value);
        });
    }

    button.dataset.collectionPoolExportInitialized = "true";
    button.addEventListener("click", downloadPlanningCollectionPool);

    subscribePlanningState((state, change) => {
        if (hasPlanningCollectionPoolExclusionChange(change)) {
            renderExclusions(state);
        }
        const { type } = change;
        if (type === "planning-reset" || type === "planning-session-imported" ||
            (type === "backlog-updated" && change.sessionChanged !== false)) {
            requestReportUpdate(renderDownloadStatus);
        }
    });
    subscribeParcelState((_, change) => {
        if (hasParcelRowsChanged(change)) requestReportUpdate(renderDownloadStatus);
    });

    renderExclusions(getPlanningState());
    renderDownloadStatus();
    return true;
}

export { initializePlanningCollectionPoolExport };
