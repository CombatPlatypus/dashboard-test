import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { test } from "node:test";
import { batchReportUpdates } from "../js/reports/core/report-updates.js";
import { getPlanningClipboardData } from "../js/reports/planning/clipboard.js";
import { initializePlanningCollectionPoolExport } from "../js/reports/planning/collection-pool-export.js";
import { exportPlanningSession } from "../js/reports/planning/controller.js";
import {
    getPlanningState, resetPlanningReport, restorePlanningState,
    updatePlanningBacklogField, updatePlanningCollectionPoolExclusion,
} from "../js/reports/planning/state.js";
import { readParcelFile } from "../js/reports/parcel-sweeper/import.js";
import { initializeParcelCharts } from "../js/reports/parcel-sweeper/charts.js";
import { getParcelPackageCodes } from "../js/reports/parcel-sweeper/package-copy.js";
import { initializeParcelView } from "../js/reports/parcel-sweeper/view.js";
import {
    getParcelSnapshot, replaceParcelRows, resetParcelReport, restoreParcelState, toggleParcelOperatorBulky, updateParcelFilter,
} from "../js/reports/parcel-sweeper/state.js";

function replaceGlobal(t, name, value) {
    const original = Object.getOwnPropertyDescriptor(globalThis, name);
    Object.defineProperty(globalThis, name, { configurable: true, writable: true, value });
    t.after(() => {
        if (original) Object.defineProperty(globalThis, name, original);
        else delete globalThis[name];
    });
}

function initializeReport(t) {
    t.after(resetParcelReport);
    class Element extends EventTarget {
        constructor(tag = "div") {
            super();
            this.tag = tag; this.dataset = {}; this.style = {}; this.children = []; this.textContent = "";
        }
        setAttribute(name, value) { this[name] = value; }
        querySelector(selector) {
            return selector === "[data-parcel-package-count]" ? this.packageCount ?? null : null;
        }
        get cells() { return this.children; }
        querySelectorAll(selector) { return selector === "tr" ? this.children.filter(child => child.tag === "tr") : []; }
        closest() { return this.table ?? this; }
        replaceChildren() { this.children = []; }
        appendChild(child) {
            if (child.tag === "fragment") this.children.push(...child.children);
            else this.children.push(child);
        }
    }
    class Button extends Element {}
    class Canvas extends Element {
        constructor() { super("canvas"); this.parentElement = new Element(); }
    }
    const charts = [];
    const ids = ["parcelTotalScanned", "parcelBacklogTotal", "parcelExceptionTotal", "parcelMissortedTotal",
        "parcelUnscannedTotal", "parcelCoverageScanned", "parcelCoverageUnscanned", "parcelOperatorDistributionBody",
        "parcelPackageFilter", "parcelCommonPackagesBody", "parcelBulkyPackagesBody"];
    const elements = new Map(ids.map(id => [id, new Element()]));
    for (const id of ["parcelCommonPackagesBody", "parcelBulkyPackagesBody"]) {
        const table = new Element("table");
        table.packageCount = new Element("span");
        elements.get(id).table = table;
    }
    for (const id of ["parcelCoverageChart", "parcelAgingChart", "parcelScannedStatusChart", "parcelFinalStatusChart", "parcelNextStepActionChart"]) {
        elements.set(id, new Canvas());
    }
    const panel = new Element();
    panel.id = "parcel";
    panel.querySelector = selector => elements.get(selector.slice(1));
    replaceGlobal(t, "HTMLElement", Element);
    replaceGlobal(t, "HTMLButtonElement", Button);
    replaceGlobal(t, "HTMLCanvasElement", Canvas);
    replaceGlobal(t, "MutationObserver", class { observe() {} disconnect() {} });
    replaceGlobal(t, "document", {
        createElement: tag => tag === "button" ? new Button(tag) : new Element(tag),
        createDocumentFragment: () => new Element("fragment"),
    });
    const require = createRequire(import.meta.url);
    replaceGlobal(t, "window", { XLSX: require("../js/libraries/xlsx.full.min.js"), Chart: class {
        constructor(canvas, config) { Object.assign(this, config); this.canvas = canvas; charts.push(this); }
        resize() {} update() {}
    } });
    resetParcelReport();
    assert.equal(initializeParcelCharts(panel), true);
    assert.equal(initializeParcelView(panel), true);
    return { elements, coverage: charts[0] };
}

function centerText(chart) {
    const texts = [];
    chart.ctx = { save() {}, restore() {}, fillText: text => texts.push(text) };
    chart.$parcelCoverageGeometry = { centerX: 100, textCenterY: 100 };
    chart.plugins.find(plugin => plugin.id === "parcelCoverageCenterText").afterDraw(chart);
    return texts[0];
}

test("CSV do SPX exibe 354 escaneados, 370 não escaneados e 48,47%, inclusive após restaurar sessão", async t => {
    const { elements, coverage } = initializeReport(t);
    // Quantidades e categorias do export de 09/10, sem códigos ou nomes reais.
    const groups = [
        [370, "Missing", "-", "Y"], [239, "Backlog", "LMHub_Received", "Y"],
        [51, "Exception", "LMHub_Received", "Y"], [26, "Mis-sorted", "LMHub_Received", "Y"],
        [19, "Exception", "Return_LMHub_Received", "Y"], [9, "Backlog", "Return_LMHub_Received", "Y"],
        [3, "Backlog", "SOC_LHTransported", "Y"], [1, "Processed", "-", "Y"],
        [3, "Exception", "Delivered", "N"], [1, "Mis-sorted", "SOC_Received", "N"],
        [1, "Backlog", "OnHold", "N"], [1, "Exception", "SP_Collection_Collected", "N"],
    ];
    const lines = ["SPX Tracking Number,Scanned Status,Count Type,Expected,Operator,Aging Time,Scanned Time"];
    for (const [quantity, countType, status, expected] of groups) {
        for (let i = 0; i < quantity; i += 1) lines.push(`BRTEST${lines.length},${status},${countType},${expected},,,`);
    }
    const imported = await readParcelFile(new File([lines.join("\n")], "parcel.csv"));
    assert.equal(imported.rows.length, 724);
    const check = () => {
        assert.equal(elements.get("parcelCoverageScanned").textContent, "48,47%");
        assert.equal(elements.get("parcelTotalScanned").textContent, "354");
        assert.equal(elements.get("parcelCoverageUnscanned").textContent, "51,53%");
        assert.equal(elements.get("parcelUnscannedTotal").textContent, "370");
        assert.deepEqual(coverage.data.datasets[0].data, [348, 370]);
        assert.equal(coverage.$parcelTotal, 718);
        assert.equal(centerText(coverage), "48,47%");
    };
    replaceParcelRows(imported.rows);
    check();
    for (const filter of ["backlog", "exception", "all"]) {
        updateParcelFilter(filter);
        check();
    }
    resetParcelReport();
    assert.equal(elements.get("parcelCoverageScanned").textContent, "—");
    assert.equal(elements.get("parcelCoverageUnscanned").textContent, "—");
    assert.equal(centerText(coverage), "—");
    assert.equal(restoreParcelState({ rows: imported.rows }), true);
    check();
});

test("totais da legenda preservam outros exports, arquivos sem Expected e arquivos sem pacotes esperados", t => {
    const { elements, coverage } = initializeReport(t);
    const groups = [[319, "Backlog", "Y"], [242, "Missing", "Y"], [7, "Backlog", "N"]];
    const rows = groups.flatMap(([quantity, countType, expected], group) => Array.from(
        { length: quantity }, (_, index) => ({ trackingNumber: `BR${group}-${index}`, countType, expected }),
    ));
    replaceParcelRows(rows);
    assert.equal(elements.get("parcelCoverageScanned").textContent, "56,86%");
    assert.equal(elements.get("parcelCoverageUnscanned").textContent, "43,14%");
    assert.equal(centerText(coverage), "56,86%");
    const small = [{ trackingNumber: "BR1", countType: "Backlog" }, { trackingNumber: "BR2", countType: "Missing" }];
    replaceParcelRows(small);
    assert.equal(elements.get("parcelCoverageScanned").textContent, "50,00%");
    assert.equal(elements.get("parcelCoverageUnscanned").textContent, "50,00%");
    assert.equal(centerText(coverage), "50,00%");
    replaceParcelRows(small.map(row => ({ ...row, expected: "N" })));
    assert.equal(elements.get("parcelCoverageScanned").textContent, "—");
    assert.equal(elements.get("parcelCoverageUnscanned").textContent, "—");
    assert.equal(centerText(coverage), "—");
});

test("contadores dos títulos acompanham o filtro e a classificação das duas tabelas de BRs", t => {
    const { elements } = initializeReport(t);
    const tables = ["parcelCommonPackagesBody", "parcelBulkyPackagesBody"].map(id => elements.get(id));
    const checkCounts = (common, bulky) => {
        assert.deepEqual(tables.map(body => body.table.packageCount.textContent), [`(${common})`, `(${bulky})`]);
        assert.deepEqual(tables.map(body => body.children.filter(row => row.className !== "empty-row").length),
            [common, bulky]);
    };
    const rows = [
        ["Backlog", "LMHub_Received", "[Ops1] ANA"],
        ["Backlog", "LMHub_Received", "[Ops1] ANA"],
        ["Exception", "LMHub_Received", "[Ops1] ANA"],
        ["Exception", "LMHub_Received", "[Ops2] BRUNO"],
        ["Exception", "LMHub_Received", "[Ops2] BRUNO"],
        ["Backlog", "SOC_Received", "[Ops2] BRUNO"],
        ["Exception", "", "[Ops1] ANA"],
        ["Processed", "LMHub_Received", "[Ops2] BRUNO"],
    ].map(([countType, finalStatus, operator], index) => ({
        trackingNumber: `BR${index + 1}`, countType, finalStatus, operator,
    }));

    checkCounts(0, 0);
    replaceParcelRows(rows);
    checkCounts(5, 0);
    toggleParcelOperatorBulky("[Ops2] BRUNO");
    checkCounts(3, 2);
    updateParcelFilter("backlog");
    checkCounts(2, 0);
    updateParcelFilter("exception");
    checkCounts(1, 2);
    assert.equal(restoreParcelState({ rows, activeFilter: "backlog", operatorKindOverrides: { "[ops1] ana": true } }), true);
    checkCounts(0, 2);
    resetParcelReport();
    checkCounts(0, 0);
});

test("exclusões do Planejamento atualizam as listas e a cópia do Parcel sem alterar a base", t => {
    t.after(resetPlanningReport);
    const { elements, coverage } = initializeReport(t);
    const textareas = new Map(["damageAndAnalysis", "segregatedCommercial"].map(field => {
        const textarea = new HTMLElement("textarea");
        textarea.dataset.planningCollectionPoolExclusion = field;
        return [field, textarea];
    }));
    const download = new HTMLButtonElement("button");
    assert.equal(initializePlanningCollectionPoolExport({
        querySelector: () => download,
        querySelectorAll: () => [...textareas.values()],
    }), true);
    const fillExclusion = (field, value) => {
        const textarea = textareas.get(field);
        textarea.value = value;
        textarea.dispatchEvent(new Event("input"));
    };
    const common = elements.get("parcelCommonPackagesBody");
    const bulky = elements.get("parcelBulkyPackagesBody");
    const checkLists = (expectedCommon, expectedBulky) => {
        assert.deepEqual(getParcelPackageCodes(common), expectedCommon);
        assert.deepEqual(getParcelPackageCodes(bulky), expectedBulky);
        assert.equal(common.table.packageCount.textContent, `(${expectedCommon.length})`);
        assert.equal(bulky.table.packageCount.textContent, `(${expectedBulky.length})`);
    };
    const ana = "[Ops1] ANA";
    const bruno = "[Ops2] BRUNO";
    const rows = [
        ["BR1", "Backlog", ana], ["BR1", "Exception", bruno], ["BR2", "Backlog", bruno],
        ["BR3", "Exception", ana], ["BR4", "Backlog", ana],
    ].map(([trackingNumber, countType, operator]) => ({
        trackingNumber, countType, operator, finalStatus: "LMHub_Received",
    }));
    replaceParcelRows(rows);
    toggleParcelOperatorBulky(bruno);
    checkLists(["BR1", "BR3", "BR4"], ["BR1", "BR2"]);
    const importedRows = getParcelSnapshot().rows;
    const operatorRows = elements.get("parcelOperatorDistributionBody").children;
    let coverageUpdates = 0;
    coverage.update = () => { coverageUpdates += 1; };

    fillExclusion("damageAndAnalysis", " br1 ; BR999 ");
    checkLists(["BR3", "BR4"], ["BR2"]);
    const commonRows = common.children;
    fillExclusion("segregatedCommercial", "br2,BR1");
    checkLists(["BR3", "BR4"], []);
    assert.equal(common.children, commonRows);

    const savedPlanning = getPlanningState();
    fillExclusion("damageAndAnalysis", "");
    checkLists(["BR3", "BR4"], []);
    assert.equal(common.children, commonRows);
    assert.equal(getParcelSnapshot().rows, importedRows);
    assert.equal(elements.get("parcelOperatorDistributionBody").children, operatorRows);
    assert.equal(elements.get("parcelBacklogTotal").textContent, "3");
    assert.equal(coverageUpdates, 0);

    updateParcelFilter("exception");
    fillExclusion("segregatedCommercial", "");
    checkLists(["BR3"], ["BR1"]);

    batchReportUpdates(() => {
        restoreParcelState({ rows, activeFilter: "backlog", operatorKindOverrides: { "[ops2] bruno": true } });
        restorePlanningState(savedPlanning);
    });
    checkLists(["BR4"], []);
    resetPlanningReport();
    checkLists(["BR1", "BR4"], ["BR2"]);
});

test("backlog do Planejamento acompanha as tabelas do Parcel e conserva os BRs manuais", t => {
    t.after(resetPlanningReport);
    initializeReport(t);
    updatePlanningBacklogField("packages", "BRMANUAL");
    updatePlanningBacklogField("bulky", "br1");

    const ana = "[Ops1] ANA";
    const bruno = "[Ops2] BRUNO";
    const rows = [
        ["BR1", "Backlog", ana], ["BR1", "Backlog", ana], ["BR2", "Exception", bruno],
        ["BR3", "Processed", ana],
    ].map(([trackingNumber, countType, operator]) => ({
        trackingNumber, countType, operator, finalStatus: "LMHub_Received",
    }));
    replaceParcelRows(rows);
    toggleParcelOperatorBulky(bruno);
    assert.deepEqual(getPlanningState().backlog, { packages: "BR1\nBRMANUAL", bulky: "BR2" });

    const { packages, bulky } = getPlanningClipboardData(getPlanningState());
    assert.deepEqual(packages, ["BR1", "BRMANUAL"]);
    assert.deepEqual(bulky, ["BR2"]);
    updatePlanningBacklogField("bulky", "BR2\nBRMANUAL2");
    const savedPlanning = exportPlanningSession();
    assert.deepEqual(savedPlanning.backlog, { packages: "BRMANUAL", bulky: "BRMANUAL2\nbr1" });

    updateParcelFilter("backlog");
    assert.deepEqual(getPlanningState().backlog, { packages: "BR1\nBRMANUAL", bulky: "BRMANUAL2" });
    toggleParcelOperatorBulky(ana);
    assert.deepEqual(getPlanningState().backlog, { packages: "BRMANUAL", bulky: "BR1\nBRMANUAL2" });
    updatePlanningCollectionPoolExclusion("damageAndAnalysis", "br1");
    assert.deepEqual(getPlanningState().backlog, { packages: "BRMANUAL", bulky: "BRMANUAL2\nbr1" });
    resetParcelReport();
    assert.deepEqual(getPlanningState().backlog, savedPlanning.backlog);

    batchReportUpdates(() => {
        restorePlanningState(savedPlanning);
        restoreParcelState({ rows, activeFilter: "all", operatorKindOverrides: { "[ops2] bruno": true } });
    });
    assert.deepEqual(getPlanningState().backlog, { packages: "BR1\nBRMANUAL", bulky: "BR2\nBRMANUAL2" });
});
