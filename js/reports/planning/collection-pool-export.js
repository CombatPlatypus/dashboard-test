import { parsePlanningBacklogCodes } from "./calculations.js";
import { getPlanningState, subscribePlanningState, updatePlanningCollectionPoolExclusion } from "./state.js";
import { isParcelLMHubReceived } from "../parcel-sweeper/model.js";
import { getParcelSnapshot, hasParcelRowsChanged, subscribeParcelState } from "../parcel-sweeper/state.js";
import { setReportNotification } from "../report-notifications.js";

function downloadPlanningCollectionPool() {
    const { rows } = getParcelSnapshot();
    if (rows.length === 0) return;

    try {
        const { collectionPoolExclusions } = getPlanningState();
        const excludedCodes = new Set(Object.values(collectionPoolExclusions)
            .flatMap(parsePlanningBacklogCodes)
            .map(code => code.toUpperCase()));

        const workbookRows = [["SPX TN"]];
        for (const row of rows) {
            if (isParcelLMHubReceived(row) && !excludedCodes.has(row.trackingNumber.toUpperCase())) {
                workbookRows.push([row.trackingNumber]);
            }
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

    function renderDownloadStatus({ rows }) {
        const disabled = rows.length === 0;
        if (button.disabled !== disabled) button.disabled = disabled;
    }

    for (const textarea of textareas) {
        textarea.addEventListener("input", () => {
            updatePlanningCollectionPoolExclusion(textarea.dataset.planningCollectionPoolExclusion, textarea.value);
        });
    }

    button.dataset.collectionPoolExportInitialized = "true";
    button.addEventListener("click", downloadPlanningCollectionPool);

    subscribePlanningState((state, { type }) => {
        if (["collection-pool-exclusion-updated", "planning-reset", "planning-session-imported"].includes(type)) {
            renderExclusions(state);
        }
    });
    subscribeParcelState((state, change) => {
        if (hasParcelRowsChanged(change)) renderDownloadStatus(state);
    });

    renderExclusions(getPlanningState());
    renderDownloadStatus(getParcelSnapshot());
    return true;
}

export { initializePlanningCollectionPoolExport };
