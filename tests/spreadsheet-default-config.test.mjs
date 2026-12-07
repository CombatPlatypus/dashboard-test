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
    ["Checklist Operacional", "1r8GntVQJVpipIiZyEMPnVTf53l7ypcNCSRe7FxBs5cc"],
    ["Avarias", "1QfZASG6mmQ55gqneFGPsQCyCgTGUrSVo"],
    ["Pacotes em Análise", "1PbcN8GGb1iyBlYVNBZFeaj2LxCHzT_Wf"],
    ["Justificativas", "1sOzs3lgS6dO0WluGRQR2B8kmFTDUR5VC"],
    ["Erros de Etiquetagem", "1MJFZlrUrcZXve4WOYYLjCrKeUkD0QgSshCfZdWxNMZA"],
    ["Controle de Endereços", "14aIyfflsf5BKQEgwf6q-mUUdtPVjDTOadggJhqY_C2s"],
    ["Backlog", "1YV6PpyG-v0pPghadGRjYavw9dirDXt2Z5mkWupRYkKw"],
    ["Pacotes Retornados", "1B7O34EvfNNT_nu5b6SCW_pltrmRc8RkM"],
    ["Reversa", "1wtALHYfXyFm9nfkV9TP1idnVV12oBwa-"],
    ["Controle Operacional", "1UWlOQfVw-eD1ZkD5gxCo2MHZ4CEyJUd4osungKFTfwA"],
    ["Stuck Orders", "1FisKLnYYdqg94k6ZFENFIj8nJaCv4-rr4TeCHm4mCSw"],
    ["Pacotes Full", "1ajJ-SvYqpu2gek2P1I9qG70cz_2oRpnP_4SW2dSdIrE"],
    ["Insucesso", "1dUr9qyzi164wltzsZRhlKFlde1NDC3w7"],
    ["Controle de Equipamentos", "1EDSg6R1qmHWpif4b-0J-qxUo78XUK-a8"],
    ["Mapa de Calor", "1sx3ws5o-UfZxk1xXsashNwnhEDVbiRxM"],
    ["Avarias AppSheet", "1SpChx2r8HHeqWQAYDELewvKzQM8eRLIgknT2EiMjPnU"],
];

test("ordem padrão mantém os dezesseis nomes e links solicitados", async () => {
    const configuration = JSON.parse(await readFile(configPath, "utf8"));
    const spreadsheets = normalizeDefaultSpreadsheetSettings(configuration);
    assert.deepEqual(spreadsheets.map(({ menuName, link }) => [menuName, new URL(link).pathname.split("/")[3]]),
        expectedSpreadsheets);
    assert.equal(spreadsheets.find(item => item.menuName === "Controle de Equipamentos").menuName,
        "Controle de Equipamentos");
});

test("configuração incorporada mantém a mesma ordem e os mesmos links da configuração padrão", async () => {
    const configuration = JSON.parse(await readFile(configPath, "utf8"));
    assert.deepEqual(FALLBACK_SPREADSHEET_SETTINGS, normalizeDefaultSpreadsheetSettings(configuration));
});

test(
    "configuração padrão contém o link atualizado de Pacotes Retornados",
    async function () {
        const configuration =
            JSON.parse(
                await readFile(
                    configPath,
                    "utf8",
                ),
            );

        const spreadsheets =
            normalizeDefaultSpreadsheetSettings(
                configuration,
            );

        const returnedPackages =
            spreadsheets.find(
                function (spreadsheet) {
                    return spreadsheet.menuName ===
                        "Pacotes Retornados";
                },
            );

        assert.equal(
            returnedPackages?.link,
            "https://docs.google.com/spreadsheets/d/1B7O34EvfNNT_nu5b6SCW_pltrmRc8RkM/",
        );
    },
);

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
