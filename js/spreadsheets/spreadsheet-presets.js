const SPREADSHEET_MENU_NAME_MAX_LENGTH = 60;

function createSpreadsheetPreset(entries) {
    return Object.freeze(entries.map(([menuName, spreadsheetId]) => Object.freeze({
        menuName,
        link: `https://docs.google.com/spreadsheets/d/${spreadsheetId}/`,
    })));
}

const FALLBACK_SPREADSHEET_SETTINGS = createSpreadsheetPreset([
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
]);

export {
    FALLBACK_SPREADSHEET_SETTINGS,
    SPREADSHEET_MENU_NAME_MAX_LENGTH,
};
