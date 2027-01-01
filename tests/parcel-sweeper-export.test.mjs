import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { test } from "node:test";
import { initializePlanningCollectionPoolExport } from "../js/reports/planning/collection-pool-export.js";
import {
    getPlanningSessionState, getPlanningState, resetPlanningReport, restorePlanningState, updatePlanningBacklogField,
} from "../js/reports/planning/state.js";
import { readParcelFile } from "../js/reports/parcel-sweeper/import.js";
import {
    replaceParcelRows, resetParcelReport, restoreParcelState, toggleParcelOperatorBulky, updateParcelFilter,
} from "../js/reports/parcel-sweeper/state.js";

const XLSX = createRequire(import.meta.url)("../js/libraries/xlsx.full.min.js");

function setupCollectionPoolExport(t) {
    resetPlanningReport();
    resetParcelReport();
    class Element extends EventTarget {
        dataset = {};
    }
    class Button extends Element {
        click() { this.dispatchEvent(new Event("click")); }
    }
    class Textarea extends Element {
        value = "";

        constructor(field) {
            super();
            this.dataset.planningCollectionPoolExclusion = field;
        }

        fill(value) {
            this.value = value;
            this.dispatchEvent(new Event("input"));
        }
    }

    const downloads = [];
    const globals = {
        HTMLElement: Element,
        HTMLButtonElement: Button,
        document: { getElementById: () => null },
        window: { XLSX: { ...XLSX, writeFile(workbook, name) {
            const bytes = XLSX.write(workbook, { type: "array", bookType: "xlsx" });
            downloads.push({ name, workbook: XLSX.read(bytes, { type: "array" }) });
        } } },
    };
    for (const [key, value] of Object.entries(globals)) {
        const original = Object.getOwnPropertyDescriptor(globalThis, key);
        Object.defineProperty(globalThis, key, { configurable: true, value });
        t.after(() => {
            if (original) Object.defineProperty(globalThis, key, original);
            else delete globalThis[key];
        });
    }

    const button = new Button();
    const damageAndAnalysis = new Textarea("damageAndAnalysis");
    const segregatedCommercial = new Textarea("segregatedCommercial");
    const panel = {
        querySelector(selector) {
            assert.equal(selector, "#planningDownloadCollectionPoolButton");
            return button;
        },
        querySelectorAll(selector) {
            assert.equal(selector, "[data-planning-collection-pool-exclusion]");
            return [damageAndAnalysis, segregatedCommercial];
        },
    };
    const checkWorkbook = (index, expected) => {
        const { name, workbook } = downloads[index];
        assert.equal(name, "add-collection-pool.xlsx");
        assert.deepEqual(workbook.SheetNames, ["Parcel Sweeper"]);
        const sheet = workbook.Sheets["Parcel Sweeper"];
        assert.deepEqual(XLSX.utils.decode_range(sheet["!ref"]).e, { c: 0, r: expected.length - 1 });
        assert.deepEqual(XLSX.utils.sheet_to_json(sheet, { header: 1 }), expected);
    };

    assert.equal(initializePlanningCollectionPoolExport(panel), true);
    return { button, damageAndAnalysis, segregatedCommercial, downloads, checkWorkbook };
}

test("Planejamento exporta as duas tabelas do Parcel conforme o filtro e as exclusões do turno", async t => {
    const { button, damageAndAnalysis, segregatedCommercial, downloads, checkWorkbook } = setupCollectionPoolExport(t);
    assert.equal(button.disabled, true);
    button.click();
    assert.equal(downloads.length, 0);

    const csv = [
        "SPX Tracking Number,Final Status,Scanned Status,Count Type,Operator,Aging Time,Scanned Time",
        "BR103,LMHub_Received,-,Missing,[Ops1] ANA,,",
        "BR101,LMHub_Received,-,Backlog,[Ops1] ANA,,",
        "BR102,LMHub_Received,-,Exception,[Ops2] BRUNO,,",
        "BR106,LMHub_Received,-,Processed,[Ops1] ANA,,",
        "BR104,SOC_Received,LMHub_Received,Backlog,[Ops1] ANA,,",
        "BR105,Return_LMHub_Received,LMHub_Received,Exception,[Ops2] BRUNO,,",
        "BR107,LMHub_Received,-,Mis-sorted,[Ops2] BRUNO,,",
        "BR108,LMHub_Received,-,Exception, analista@SHOPEE.COM ,,",
        "BR109,LMHub_Received,-,Backlog,,,",
        "BR110,LMHub_Received,-,Exception,ANA,,",
        "BR111,LMHub_Received,-,Backlog,operador@empresa.com,,",
        "BR112,LMHub_Received,-,Exception,operador@shopee.com.exemplo.net,,",
        "BR101,LMHub_Received,-,Backlog,[Ops1] ANA,,",
        "BR101,SOC_Received,-,Backlog,[Ops2] BRUNO,,",
    ].join("\n");
    const imported = await readParcelFile(new File([csv], "parcel.csv"));
    replaceParcelRows(imported.rows, "parcel.csv", { normalized: true });
    toggleParcelOperatorBulky("[Ops1] ANA");
    assert.equal(button.disabled, false);
    button.click();
    checkWorkbook(0, [["SPX TN"], ["BR101"], ["BR102"], ["BR108"], ["BR110"], ["BR111"], ["BR112"], ["BR101"]]);

    updateParcelFilter("exception");
    button.click();
    checkWorkbook(1, [["SPX TN"], ["BR102"], ["BR108"], ["BR110"], ["BR112"]]);

    damageAndAnalysis.fill(" br101 \r\nBR104; BR109");
    segregatedCommercial.fill("BR102, br101\nBR108\nBR105");
    button.click();
    checkWorkbook(2, [["SPX TN"], ["BR110"], ["BR112"]]);

    const savedPlanning = JSON.parse(JSON.stringify(getPlanningState()));
    assert.deepEqual(savedPlanning.collectionPoolExclusions, {
        damageAndAnalysis: damageAndAnalysis.value,
        segregatedCommercial: segregatedCommercial.value,
    });

    replaceParcelRows([{ trackingNumber: "BR109", finalStatus: "LMHub_Received", countType: "Backlog", operator: "Ana" }]);
    button.click();
    checkWorkbook(3, [["SPX TN"]]);

    resetPlanningReport();
    assert.equal(button.disabled, false);
    assert.equal(damageAndAnalysis.value, "");
    assert.equal(segregatedCommercial.value, "");

    resetParcelReport();
    assert.equal(button.disabled, true);
    button.click();
    assert.equal(downloads.length, 4);

    assert.equal(restorePlanningState(savedPlanning), true);
    assert.equal(damageAndAnalysis.value, savedPlanning.collectionPoolExclusions.damageAndAnalysis);
    assert.equal(segregatedCommercial.value, savedPlanning.collectionPoolExclusions.segregatedCommercial);
    assert.equal(button.disabled, true);
    assert.equal(restoreParcelState({ rows: imported.rows, activeFilter: "backlog" }), true);
    assert.equal(button.disabled, false);
    button.click();
    checkWorkbook(4, [["SPX TN"], ["BR111"]]);

    delete savedPlanning.collectionPoolExclusions;
    assert.equal(restorePlanningState(savedPlanning), true);
    assert.equal(damageAndAnalysis.value, "");
    assert.equal(segregatedCommercial.value, "");
});

test("BRs manuais dos dois campos habilitam o XLSX e complementam os dados do Parcel", t => {
    const { button, damageAndAnalysis, segregatedCommercial, downloads, checkWorkbook } = setupCollectionPoolExport(t);
    const manualOnly = [["SPX TN"], ["BR222"], ["BR-444"], ["BR555"]];

    updatePlanningBacklogField("packages", " \nBR, código");
    assert.equal(button.disabled, true);
    button.click();
    assert.equal(downloads.length, 0);

    updatePlanningBacklogField("bulky", " br222\nBR556 ");
    assert.equal(button.disabled, false);
    updatePlanningBacklogField("packages", "BR333, br222; br-444\nBR555");
    damageAndAnalysis.fill(" br333 ");
    segregatedCommercial.fill("br556");
    button.click();
    checkWorkbook(0, manualOnly);

    const savedPlanning = getPlanningSessionState();
    resetPlanningReport();
    assert.equal(button.disabled, true);
    assert.equal(restorePlanningState(savedPlanning), true);
    assert.equal(button.disabled, false);
    button.click();
    checkWorkbook(1, manualOnly);

    replaceParcelRows([
        { trackingNumber: "BR222", finalStatus: "LMHub_Received", countType: "Backlog", operator: "Ana" },
        { trackingNumber: "BR222", finalStatus: "LMHub_Received", countType: "Exception", operator: "Bia" },
        { trackingNumber: "BR222", finalStatus: "LMHub_Received", countType: "Exception", operator: "-" },
        { trackingNumber: "BR555", finalStatus: "SOC_Received", countType: "Exception", operator: "Bia" },
        { trackingNumber: "BR557", finalStatus: "LMHub_Received", countType: "Exception", operator: "Bia" },
    ]);
    button.click();
    checkWorkbook(2, [["SPX TN"], ["BR222"], ["BR222"], ["BR557"], ["BR-444"], ["BR555"]]);
    updateParcelFilter("backlog");
    button.click();
    checkWorkbook(3, manualOnly);

    resetParcelReport();
    assert.equal(button.disabled, false);
    updatePlanningBacklogField("bulky", "");
    assert.equal(button.disabled, false);
    updatePlanningBacklogField("packages", "");
    assert.equal(button.disabled, true);
});
