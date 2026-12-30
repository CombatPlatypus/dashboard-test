import assert from "node:assert/strict";
import {
    readFile,
} from "node:fs/promises";
import {
    test,
} from "node:test";

import {
    loadDefaultSpreadsheetSettings,
    normalizeDefaultSpreadsheetSettings,
} from "../js/spreadsheets/default-spreadsheets.js";
import {
    FALLBACK_SPREADSHEET_SETTINGS,
} from "../js/spreadsheets/spreadsheet-presets.js";

const configPath =
    new URL(
        "../config/spreadsheets.json",
        import.meta.url,
    );

const expectedSpreadsheets = [
    ["Checklist de Tarefas", "15goeiy-QDNIVC6N1kFSG55rqECRwv58FMXwgoDyt25o"],
    ["Resumo da Operação", "1ikhuvRYNdqlEmkBPuclqLqqeSO88ITvAtxZN0nhhzFs"],
    ["Avarias e Perdas", "11jdHDwRBiDKTpP2G7s02v0wR2K27nJ5mG9G6aExwESQ"],
    ["Problema de Endereços", "1GfLIW5jpRWm7JnsvnJQvXhFQw2bF2b8tEnBb7CD-qNE"],
    ["Pacotes OFF", "1MJoNKuIryeixRY-HwB_PCP9n3irJ4AZ75XFTPcI3_EY"],
    ["Erros de Processo", "10qRP4k-3VYNqvzQMrRjJ4rmsLK4ihh9I95GLPz8KCls"],
    ["Insucesso", "1dUr9qyzi164wltzsZRhlKFlde1NDC3w7"],
    ["Backlog", "1PUheTCH7QeLo-4c3t3-GS8eQrtAHiZ8B4ICZFsUJ8hA"],
    ["Planejamentos", "1vdJ7cgfN56hlKR1UnGDpctzfxZK2EkLSXfgxCIEMUNE"],
    ["Reversa", "1CIdBvPaCkLo9elCjyHuKzQ7rfLepiMv6xBXAeYxUL1Y"],
    ["Controle Operacional", "1UWlOQfVw-eD1ZkD5gxCo2MHZ4CEyJUd4osungKFTfwA"],
    ["Stuck Orders", "1FisKLnYYdqg94k6ZFENFIj8nJaCv4-rr4TeCHm4mCSw"],
    ["Base AppSheet", "1SpChx2r8HHeqWQAYDELewvKzQM8eRLIgknT2EiMjPnU"],
];

test("lista padrão contém os treze nomes e links na ordem solicitada", async () => {
    const configuration = JSON.parse(await readFile(configPath, "utf8"));
    const spreadsheets = normalizeDefaultSpreadsheetSettings(configuration);
    assert.deepEqual(spreadsheets, expectedSpreadsheets.map(([menuName, id]) => ({
        menuName,
        link: `https://docs.google.com/spreadsheets/d/${id}/`,
    })));
});

test("configuração incorporada mantém a mesma ordem e os mesmos links da configuração padrão", async () => {
    const configuration = JSON.parse(await readFile(configPath, "utf8"));
    assert.deepEqual(FALLBACK_SPREADSHEET_SETTINGS, normalizeDefaultSpreadsheetSettings(configuration));
});

test(
    "carrega a configuração sem cache e com endereço único",
    async function () {
        let requestedUrl = "";
        let requestedOptions = null;

        const configuration = {
            spreadsheets: [
                {
                    link:
                        "https://docs.google.com/spreadsheets/d/teste/",
                    menuName:
                        "Planilha de Teste",
                },
            ],
        };

        const spreadsheets =
            await loadDefaultSpreadsheetSettings({
                baseUrl:
                    "https://example.com/dashboard/",
                now:
                    function () {
                        return 123456;
                    },
                fetchFunction:
                    async function (
                        url,
                        options,
                    ) {
                        requestedUrl =
                            url;

                        requestedOptions =
                            options;

                        return {
                            ok: true,
                            json:
                                async function () {
                                    return configuration;
                                },
                        };
                    },
            });

        assert.equal(
            requestedUrl,
            "https://example.com/dashboard/config/spreadsheets.json?cache-bust=123456",
        );

        assert.deepEqual(
            requestedOptions,
            {
                cache: "no-store",
            },
        );

        assert.equal(
            spreadsheets[0].menuName,
            "Planilha de Teste",
        );
    },
);
