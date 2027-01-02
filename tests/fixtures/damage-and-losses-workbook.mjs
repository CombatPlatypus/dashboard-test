import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const XLSX = require("../../js/libraries/xlsx.full.min.js");

export function createDamageAndLossesWorkbook() {
    const workbook = XLSX.utils.book_new();
    const history = [
        ["Histórico de Avarias", "", "", "", "", "Composição das Ocorrências", "", "", "", "", "Histórico de Perdas"],
        ["Semana", "Data", "Código BR", "Situação", "", "", "", "", "", "", "Semana", "Data", "Código BR", "Situação"],
        ["W40", new Date(2026, 9, 1, 12), "AV1", "Avaria do Hub", "", "", "", "", "", "", "W40", new Date(2026, 9, 1, 12), "BR1", "Lost"],
        ["W41", new Date(2026, 9, 5, 12), "AV2", "Avaria do Soc", "", "", "", "", "", "", "W40", new Date(2026, 9, 2, 12), "BR2", "Em Análise"],
        ["W41", new Date(2026, 9, 6, 12), "AV3", "Avaria do Hub", "", "", "", "", "", "", "W40", new Date(2026, 9, 3, 12), "BR3", "Lost"],
        ["", "", "", "", "", "", "", "", "", "", "W40", new Date(2026, 9, 3, 12), "BR4", "Lost"],
    ];
    const damageBase = [
        ["Informações dos Pacotes Avariados"],
        ["Data", "Código BR", "Status Inicial", "Estação Inicial", "Ticket"],
        [new Date(2026, 9, 1, 12), "AV1", "LMHub_Received", "LM Hub_SP_Santos_PraiaGrande_02", "Aprovado"],
        [new Date(2026, 9, 5, 12), "AV2", "SOC_Received", "SOC_SP_Cajamar", "Aprovado"],
        [new Date(2026, 9, 6, 12), "AV3", "LMHub_Received", "LM Hub_SP_Santos_PraiaGrande_02", "Aprovado"],
    ];
    const products = [
        ["Apuração de Avarias Recebidas"],
        ["Semana", "Data", "Código BR", "Turno", "Tipo de Avaria", "Local de Apuração", "Colaborador do Recebimento", "Produto"],
        ["W40", new Date(2026, 9, 1, 12), "AV1", "AM", "Líquido", "", "⬝", "Produto A"],
        ["W41", new Date(2026, 9, 6, 12), "AV3", "AM", "Vidro", "", "⬝", "Produto B"],
    ];
    const lossesBase = [
        ["Acompanhamento dos Pacotes em Análise"],
        ["Data", "Código BR", "Rota", "AT", "ID do Motorista", "Motorista", "Produto", "Situação", "Pack Recovery"],
        [new Date(2026, 9, 1, 12), "BR1", "", "", "", "", "", "Lost", "Feito"],
        [new Date(2026, 9, 2, 12), "BR2", "", "", "", "", "", "Em Análise", "Pendente"],
        [new Date(2026, 9, 3, 12), "BR3", "", "", "", "", "", "Lost", "⬝"],
        [new Date(2026, 9, 3, 12), "BR4", "", "", "", "", "", "Lost", "Pendente"],
    ];
    const months = [
        "Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho",
        "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro",
    ];
    const rate = [
        ["LM HUB SP Santos Praia Grande 02 / LSP-63 - SPM07"],
        ["Possíveis Perdas", "Lost", "Avaria", "Volume Movimentado", "Taxa", "Mês"],
        ...months.map((month, index) => index === 9
            ? [111, 26, 60, 356741, 0.000241071, month]
            : [0, 0, 0, 0, 0, month]),
    ];

    for (const [name, rows, origin] of [
        ["Histórico Geral", history, "B10"],
        ["Taxa de Perdas", rate, "C5"],
        ["Avarias Recebidas", products, "B8"],
        ["Histórico de Avarias", damageBase, "C4"],
        ["Histórico de Análises", lossesBase, "B4"],
    ]) {
        const sheet = XLSX.utils.aoa_to_sheet([]);
        XLSX.utils.sheet_add_aoa(sheet, rows, { origin });
        XLSX.utils.book_append_sheet(workbook, sheet, name);
    }

    return workbook;
}
