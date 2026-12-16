# 2026-12-15 · Download da Collection Pool no Planejamento

O botão XLSX foi movido do Parcel Sweeper para o Planejamento e depende da base importada ou restaurada do Parcel. O arquivo `add-collection-pool.xlsx` mantém a coluna `SPX TN` e usa os BRs cujo `Final Status` é `LMHub_Received`. A aba **Remover da Collection Pool** permite excluir códigos usando as listas **Avarias e Análise** e **Comercial Segregado**. [Exportador](../../js/reports/planning/collection-pool-export.js)

Os contextos atualizados descrevem o download em [Planejamento e Parcel Sweeper](../Painel%20Relat%C3%B3rios/README.md#planejamento), o uso da prévia nas abas de [cópia de imagem](../Painel%20Relat%C3%B3rios/copia-de-imagem.md) e a restauração das listas na [sessão](../Menu%20Principal/salvamento-de-sessao.md#salvamento-automático-na-aba).

O teste do XLSX verifica o nome, o cabeçalho, o filtro de status e os BRs removidos. O teste da sessão cobre a gravação da parte de Planejamento e a restauração das listas. [XLSX](../../tests/parcel-sweeper-export.test.mjs) · [Sessão](../../tests/report-session-autosave.test.mjs)
