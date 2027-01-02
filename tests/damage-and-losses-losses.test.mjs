import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { beforeEach, test } from "node:test";
import {
    createDamageAndLossesWorkbook as createLossesWorkbook,
} from "./fixtures/damage-and-losses-workbook.mjs";

import {
    createLossesMonthData,
    findLossesMonthSource,
} from "../js/reports/damage-and-losses/import.js";
import {
    getLossesSummary,
    replaceLossesData,
    resetLossesState,
} from "../js/reports/damage-and-losses/losses-state.js";
import { initializeLossesCharts } from "../js/reports/damage-and-losses/losses-charts.js";

const require = createRequire(import.meta.url);
const XLSX = require("../js/libraries/xlsx.full.min.js");

beforeEach(() => {
    globalThis.window = { XLSX };
    resetLossesState();
});

test("importa Feito, Pendente e o marcador vazio do Pack Recovery", () => {
    const source =
        findLossesMonthSource(
            createLossesWorkbook(),
        );
    const imported =
        createLossesMonthData(
            source,
            new Date(2026, 9, 3, 12),
        );

    replaceLossesData(imported);

    const summary = getLossesSummary();
    assert.equal(summary.confirmedLosses, 3);
    assert.equal(summary.underReview, 1);
    assert.equal(summary.recoveryDone, 1);
    assert.equal(summary.recoveryPending, 2);
    assert.equal(summary.recoveryUninformed, 1);
    assert.equal(summary.packRecoveryTotal, 4);
});

test("conta células vazias como Sem Dados e ignora rótulos fora das opções atuais", () => {
    const workbook = createLossesWorkbook();
    const sheet = workbook.Sheets["Histórico de Análises"];
    XLSX.utils.sheet_add_aoa(sheet, [["Não Feito"]], { origin: "J7" });
    delete sheet.J9;
    const source = findLossesMonthSource(workbook);
    const result = createLossesMonthData(source, new Date(2026, 9, 3, 12));
    replaceLossesData(result);

    const summary = getLossesSummary();
    assert.equal(summary.recoveryPending, 0);
    assert.equal(summary.recoveryUninformed, 2);
    assert.equal(summary.packRecoveryTotal, 3);
    assert.equal(summary.total, 4);
});

test("Perdas do Mês remove o gráfico e a linha de retornados", () => {
    const html = readFileSync(
        new URL("../index.html", import.meta.url),
        "utf8",
    );
    assert.doesNotMatch(html, /id="lossesReturnedComparisonChart"|data-losses-analysis-field="returnedPackages"/);
});

test("Pack Recovery exibe os estados do modelo e acompanha importação e limpeza", t => {
    class Element {
        constructor(id) {
            this.id = id;
            this.dataset = {};
            this.classList = { contains: () => true };
        }
        setAttribute(name, value) { this[name] = value; }
        addEventListener() {}
        querySelectorAll() { return []; }
    }
    class Canvas extends Element {}
    const charts = new Map();
    const elements = new Map([
        ["#losses", new Element("losses")],
        ["#lossesLastSevenDaysChart", new Canvas("lossesLastSevenDaysChart")],
        ["#lossesPackRecoveryChart", new Canvas("lossesPackRecoveryChart")],
        ["#lossesChartPeriodTitle", new Element("lossesChartPeriodTitle")],
        ["#lossesChartPeriodSelector", new Element("lossesChartPeriodSelector")],
    ]);
    const panel = new Element("damage-and-losses");
    panel.querySelector = selector => elements.get(selector);
    const previousGlobals = new Map();
    for (const [name, value] of Object.entries({
        HTMLElement: Element,
        HTMLCanvasElement: Canvas,
        MutationObserver: class { observe() {} },
        window: { XLSX, Chart: class {
            constructor(canvas, config) {
                Object.assign(this, config, { canvas });
                charts.set(canvas.id, this);
            }
            update() {}
            resize() {}
        } },
    })) {
        previousGlobals.set(name, Object.getOwnPropertyDescriptor(globalThis, name));
        Object.defineProperty(globalThis, name, { value, configurable: true, writable: true });
    }
    t.after(() => {
        resetLossesState();
        for (const [name, descriptor] of previousGlobals) {
            if (descriptor) Object.defineProperty(globalThis, name, descriptor);
            else delete globalThis[name];
        }
    });

    assert.equal(initializeLossesCharts(panel), true);
    assert.deepEqual([...charts.values()].map(chart => chart.options.devicePixelRatio), [2, 2]);
    const period = charts.get("lossesLastSevenDaysChart");
    assert.ok(period.plugins.some(
        plugin => plugin.id === "lossesPeriodBars3D",
    ));
    const recovery = charts.get("lossesPackRecoveryChart");
    assert.deepEqual(recovery.data.labels, ["Feito", "Pendente", "Sem Dados"]);
    assert.deepEqual(recovery.data.datasets[0].backgroundColor, ["#007A48", "#f99400", "#8B0000"]);
    assert.deepEqual(recovery.data.datasets[0].data, [0, 0, 0]);

    const workbook = createLossesWorkbook();
    XLSX.utils.sheet_add_aoa(workbook.Sheets["Histórico de Análises"],
        [["Pendente"], ["Pendente"], ["Pendente"]], { origin: "J6" });
    const source = findLossesMonthSource(workbook);
    replaceLossesData(createLossesMonthData(source, new Date(2026, 9, 3, 12)));
    assert.deepEqual(recovery.data.datasets[0].data, [0, 4, 0]);

    resetLossesState();
    assert.deepEqual(recovery.data.datasets[0].data, [0, 0, 0]);
});
