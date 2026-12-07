const SPREADSHEET_MENU_NAME_MAX_LENGTH = 60;

function createSpreadsheetPreset(entries) {
    return Object.freeze(entries.map(([menuName, spreadsheetId]) => Object.freeze({
        menuName,
        link: `https://docs.google.com/spreadsheets/d/${spreadsheetId}/`,
    })));
}

const FALLBACK_SPREADSHEET_SETTINGS = createSpreadsheetPreset([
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
]);

export {
    FALLBACK_SPREADSHEET_SETTINGS,
    SPREADSHEET_MENU_NAME_MAX_LENGTH,
};
