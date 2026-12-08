# 2026-12-07 · Cruzamento de BRs no recebimento

O botão de importação de Processamento abre **Erros de Etiquetagem** antes do seletor do recebimento. O importador cruza os BRs na mesma passagem que agrega os pacotes por recebedor e preenche as quantidades de erros. A lista vazia preenche zero. A notificação indica os BRs sem correspondência e uma nova tentativa após a rejeição do arquivo recupera o texto digitado. [Reveal](../../index.html) · [Importador](../../js/reports/receipt/import.js)

Os contextos atualizados descrevem o fluxo em [Processamento](../Painel%20Relat%C3%B3rios/README.md#processamento), a atribuição dos erros no [ranking](../Painel%20Relat%C3%B3rios/ranking-de-colaboradores.md#recebimento-e-erros-de-etiquetagem) e a gravação dos totais na [sessão](../Menu%20Principal/salvamento-de-sessao.md#salvamento-automático-na-aba).

O [roteiro de Processamento no navegador](../../tests/receipt-layout.browser.mjs) cobre o seletor de arquivos, BRs repetidos e sem correspondência, descarte de arquivo inválido, lista vazia e restauração das contagens.
