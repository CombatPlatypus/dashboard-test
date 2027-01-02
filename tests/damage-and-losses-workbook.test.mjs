import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { beforeEach, test } from "node:test";

import {
    createDamageMonthData,
    createLossesMonthData,
    findDamageMonthSource,
    findLossesMonthSource,
    readDamageAndLossesFile,
} from "../js/reports/damage-and-losses/import.js";
import { getDamageAndLossesState, replaceDamageAndLossesData, resetDamageAndLossesState, subscribeDamageAndLossesState } from "../js/reports/damage-and-losses/state.js";
import { buildEmployeeOccurrenceRanking } from "../js/reports/employee-ranking/model.js";
import {
    createDamageAndLossesWorkbook,
} from "./fixtures/damage-and-losses-workbook.mjs";

const require = createRequire(import.meta.url);
const XLSX = require("../js/libraries/xlsx.full.min.js");
const historyName = "Histórico Geral";
const referenceDate = new Date(2026, 9, 20, 12);

function createFile(workbook) {
    const bytes = XLSX.write(workbook, { type: "array", bookType: "xlsx" });
    return {
        name: "Avarias e Perdas.xlsx",
        arrayBuffer: async () => bytes,
    };
}

beforeEach(() => {
    globalThis.window = { XLSX };
});

test("importa o novo XLSX completo sem misturar os históricos lado a lado", async () => {
    const result = await readDamageAndLossesFile(
        createFile(createDamageAndLossesWorkbook()),
        referenceDate,
    );

    assert.equal(result.damage.sourceSheetName, historyName);
    assert.equal(result.losses.sourceSheetName, historyName);
    assert.equal(result.damage.importedRows, 3);
    assert.deepEqual(result.damage.days.map(day => ({
        date: day.date,
        hub: day.hub,
        soc: day.soc,
        liquid: day.liquid,
        glass: day.glass,
    })), [
        { date: "2026-10-01", hub: 1, soc: 0, liquid: 1, glass: 0 },
        { date: "2026-10-05", hub: 0, soc: 1, liquid: 0, glass: 0 },
        { date: "2026-10-06", hub: 1, soc: 0, liquid: 0, glass: 1 },
    ]);
    assert.deepEqual(result.damage.socStations, [
        { name: "SOC_SP_Cajamar", count: 1 },
    ]);
    assert.deepEqual(result.damage.receivedDamage, { month: "2026-10", operators: [] });
    assert.equal(result.losses.importedRows, 4);
    assert.deepEqual(result.losses.days, [
        { date: "2026-10-01", underReview: 0, confirmedLosses: 1, recoveryDone: 1, recoveryPending: 0, recoveryUninformed: 0 },
        { date: "2026-10-02", underReview: 1, confirmedLosses: 0, recoveryDone: 0, recoveryPending: 1, recoveryUninformed: 0 },
        { date: "2026-10-03", underReview: 0, confirmedLosses: 2, recoveryDone: 0, recoveryPending: 1, recoveryUninformed: 1 },
    ]);
    assert.equal(result.lossesRate.importedRows, 12);
    assert.deepEqual(result.lossesRate.history[9], {
        possibleLosses: 111, lost: 26, damage: 60, moved: 356741,
    });
    assert.deepEqual(result.lossesRate.history[0], {
        possibleLosses: 0, lost: 0, damage: 0, moved: 0,
    });
});

test("conta Avarias Recebidas por data e colaborador do recebimento no mês, independentemente do turno", async t => {
    const workbook = createDamageAndLossesWorkbook();
    const novemberSerial = Date.UTC(2026, 10, 15) / 86_400_000 + 25569;
    workbook.Sheets["Avarias Recebidas"] = XLSX.utils.aoa_to_sheet([
        ["", "Avarias Recebidas"],
        ["", "Semana", "Data", "Código BR", "Turno", "Tipo de Avaria", "Local de Apuração", "Colaborador do Recebimento"],
        ["", "W44", "31/10/2026", "AV1", "AM", "Líquido", "Recebimento", "Ana da Rocha Lima"],
        ["", "W46", "15/11/2026", "AV2", "AM", "Vidro", "Recebimento", " MARIA da SILVA Santos "],
        ["", "W46", new Date(2026, 10, 16, 12), "AV2", "PM2", "Vidro", "Expedição", "Maria   da Silva Santos"],
        ["", "W46", novemberSerial, "AV3", "PM1", "Líquido", "Sorting/Alocação", "João de Souza Assis"],
        ["", "W46", "2026-11-16", "AV4", "AM", "Vidro", "Recebimento", "Ana da Rocha Lima"],
        ["", "W46", "16/11/2025", "AV5", "AM", "Vidro", "Recebimento", "Outro Ano"],
        ["", "W46", "16/11/2026", "AV6", "AM", "Vidro", "Recebimento", " "],
        ["", "W46", "", "AV7", "AM", "Vidro", "Recebimento", "Sem Data"],
    ]);
    const file = createFile(workbook);
    const { damage } = await readDamageAndLossesFile(file, new Date("2026-11-16T15:00:00Z"));
    assert.equal(damage.receivedDamage.month, "2026-11");
    assert.deepEqual(buildEmployeeOccurrenceRanking(damage.receivedDamage.operators).map(entry => [
        entry.displayName, entry.quantity,
    ]), [
        ["Ana Rocha", 1],
        ["João Souza", 1],
        ["Maria Silva", 2],
    ]);

    const beginningOfMonthUtc = await readDamageAndLossesFile(file, new Date("2026-11-01T01:00:00Z"));
    assert.deepEqual(beginningOfMonthUtc.damage.receivedDamage, {
        month: "2026-10", operators: [{ operator: "Ana da Rocha Lima", quantity: 1 }],
    });

    const receivedDamageChanges = [];
    const unsubscribe = subscribeDamageAndLossesState((_, change) => receivedDamageChanges.push(change.receivedDamageChanged));
    t.after(() => {
        unsubscribe();
        resetDamageAndLossesState();
    });
    replaceDamageAndLossesData(damage);
    assert.deepEqual(getDamageAndLossesState().receivedDamage, damage.receivedDamage);
    replaceDamageAndLossesData({ ...damage, sourceFileName: "Outra cópia.xlsx" });
    assert.deepEqual(receivedDamageChanges, [true, false]);
    resetDamageAndLossesState();
    assert.equal(getDamageAndLossesState().receivedDamage, null);
    assert.deepEqual(receivedDamageChanges, [true, false, true]);
});

test("cada histórico seleciona seu próprio mês quando um bloco só tem dados anteriores", () => {
    const workbook = createDamageAndLossesWorkbook();
    const sheet = workbook.Sheets[historyName];
    for (const [address, day] of [["C12", 1], ["C13", 5], ["C14", 6]]) {
        sheet[address] = { t: "d", v: new Date(2026, 8, day, 12) };
    }

    const damage = createDamageMonthData(findDamageMonthSource(workbook), referenceDate);
    const losses = createLossesMonthData(findLossesMonthSource(workbook), referenceDate);
    assert.equal(damage.monthIndex, 8);
    assert.equal(damage.fallbackUsed, true);
    assert.equal(damage.importedRows, 3);
    assert.equal(losses.monthIndex, 9);
    assert.equal(losses.fallbackUsed, false);
    assert.equal(losses.importedRows, 4);
});

test("identifica os blocos pelos títulos mesmo se as posições forem trocadas", () => {
    const workbook = createDamageAndLossesWorkbook();
    const rows = XLSX.utils.sheet_to_json(workbook.Sheets[historyName], {
        header: 1, defval: "", raw: true, blankrows: false, range: "B10:O15",
    });
    workbook.Sheets[historyName] = XLSX.utils.aoa_to_sheet(rows.map(row => [
        ...row.slice(10, 14), ...Array(6).fill(""), ...row.slice(0, 4),
    ]));

    assert.equal(createDamageMonthData(findDamageMonthSource(workbook), referenceDate).importedRows, 3);
    assert.equal(createLossesMonthData(findLossesMonthSource(workbook), referenceDate).importedRows, 4);
});

test("não usa o cabeçalho do bloco vizinho quando faltam colunas de avarias", () => {
    const workbook = createDamageAndLossesWorkbook();
    delete workbook.Sheets[historyName].D11;
    assert.throws(() => findDamageMonthSource(workbook), /bloco Histórico de Avarias.*colunas necessárias/);
    assert.equal(createLossesMonthData(findLossesMonthSource(workbook), referenceDate).importedRows, 4);
});

test("informa bloco ausente e cabeçalho incompleto nas perdas", () => {
    const workbook = createDamageAndLossesWorkbook();
    delete workbook.Sheets[historyName].O11;
    assert.throws(() => findLossesMonthSource(workbook), /bloco Histórico de Perdas.*Situação/);

    delete workbook.Sheets[historyName].L10;
    assert.throws(() => findLossesMonthSource(workbook), /não possui o bloco Histórico de Perdas/);
});

test("exige a nova aba unificada em vez do modelo antigo com abas separadas", async () => {
    const workbook = createDamageAndLossesWorkbook();
    workbook.SheetNames = workbook.SheetNames.filter(name => name !== historyName);
    delete workbook.Sheets[historyName];

    assert.throws(() => findDamageMonthSource(workbook), /não possui a aba Histórico Geral/);
    assert.throws(() => findLossesMonthSource(workbook), /não possui a aba Histórico Geral/);
    assert.equal(findDamageMonthSource(workbook, { required: false }), null);
    assert.equal(findLossesMonthSource(workbook, { required: false }), null);
    await assert.rejects(readDamageAndLossesFile(createFile(workbook), referenceDate), /Histórico Geral/);
});

test("importa a taxa anual com históricos vazios ou parcialmente preenchidos", async () => {
    const workbook = createDamageAndLossesWorkbook();
    const history = workbook.Sheets[historyName];
    function clearColumns(columns) {
        for (let row = 12; row <= 15; row++) {
            for (const column of columns) delete history[column + row];
        }
    }

    clearColumns("BCDE");
    const partial = await readDamageAndLossesFile(createFile(workbook), referenceDate);
    assert.equal(partial.damage.importedRows, 0);
    assert.equal(partial.losses.importedRows, 4);
    assert.equal(partial.lossesRate.importedRows, 12);

    clearColumns("LMNO");
    const empty = await readDamageAndLossesFile(createFile(workbook), referenceDate);
    for (const section of [empty.damage, empty.losses]) {
        assert.deepEqual(section.days, []);
        assert.equal(section.monthIndex, referenceDate.getMonth());
        assert.equal(section.fallbackUsed, false);
    }
    assert.equal(empty.lossesRate.importedRows, 12);

    history.D12 = { t: "s", v: "BR123" };
    await assert.rejects(readDamageAndLossesFile(createFile(workbook), referenceDate), /Nenhuma avaria válida/);
});
