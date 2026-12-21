# Registro de Alterações

Esta pasta guarda o histórico das manutenções no código do dashboard. Ao concluir uma manutenção e atualizar o contexto da área, adicione aqui uma entrada que descreva a alteração e aponte para os arquivos de contexto atualizados. O [AGENTS.md](../../AGENTS.md) descreve o fluxo completo.

Uma entrada pode usar um nome como `AAAA-MM-DD-descricao.md` e incluir a data, a função afetada, o que mudou e as verificações realizadas.

## 2026-12-19 — Importação de várias partes do Parcel Sweeper

O seletor aceita vários arquivos e o importador reúne as partes antes de atualizar o relatório. Cabeçalhos repetidos são ignorados e falhas identificam o arquivo. Atualizados a orientação na tela e o [contexto do Parcel](../Painel%20Relatórios/README.md#parcel-sweeper). Testes do Parcel incluem CSV e XLSX juntos, colunas reordenadas e arquivo inválido.

## 2026-12-20 · Notificação padrão do Parcel Sweeper

A mensagem inicial e a mensagem após limpar o relatório voltaram a orientar a exportação pelo SPX e o clique em importar. A suíte Node passou e o teste do Parcel confirmou o mesmo texto na abertura e na restauração da notificação padrão. [Contexto do Parcel Sweeper](../Painel%20Relatórios/README.md#parcel-sweeper)

## 2026-12-20 · Exclusões da Collection Pool nas tabelas do Parcel

As listas **Avarias e Análise** e **Comercial Segregado** do Planejamento passam a excluir os mesmos BRs do download da Collection Pool e das tabelas **Pacotes Comuns** e **Pacotes Volumosos**. As tabelas acompanham as edições, a limpeza e a restauração da sessão. Os contadores e a cópia usam as linhas exibidas. [Planejamento e Parcel Sweeper](../Painel%20Relatórios/README.md#planejamento) · [Salvamento de sessão](../Menu%20Principal/salvamento-de-sessao.md#salvamento-automático-na-aba)

Os 312 testes Node passaram. O teste das tabelas cobre a edição dos dois campos, BRs repetidos, filtros, cópia e restauração conjunta. [Teste das exclusões](../../tests/parcel-sweeper-coverage.test.mjs)

## 2026-12-20 · Preenchimento do backlog a partir do Parcel Sweeper

As tabelas **Pacotes Comuns** e **Pacotes Volumosos** alimentam os campos **Pacotes** e **Volumosos** do Backlog do Planejamento. A prévia e a cópia para planilha usam os campos preenchidos. O texto manual fica na sessão do Planejamento e o preenchimento automático é refeito ao restaurar o Parcel. [Painel Relatórios](../Painel%20Relat%C3%B3rios/README.md#planejamento) · [Cópia para planilha](../Painel%20Relat%C3%B3rios/copia-de-dados-para-planilha.md#planejamento) · [Salvamento de sessão](../Menu%20Principal/salvamento-de-sessao.md#salvamento-automático-na-aba)

Os 313 testes Node passaram. No Edge, os campos e os indicadores acompanharam a classificação, o filtro, as exclusões e o recarregamento. [Teste da integração](../../tests/parcel-sweeper-coverage.test.mjs)

## 2026-12-21 · Download da Collection Pool com BRs manuais

Inserir um BR em **Pacotes** ou **Volumosos** no Backlog do Planejamento habilita o download de `add-collection-pool.xlsx`. A coluna `SPX TN` inclui os BRs manuais elegíveis e os recebidos do Parcel Sweeper. As exclusões da Collection Pool se aplicam às duas fontes. [Planejamento](../Painel%20Relat%C3%B3rios/README.md#planejamento) · [Salvamento de sessão](../Menu%20Principal/salvamento-de-sessao.md#salvamento-automático-na-aba)

Os 314 testes Node passaram. O teste do XLSX verificou a geração com BRs manuais, a combinação com o Parcel e a reativação após restaurar a sessão. [Teste do XLSX](../../tests/parcel-sweeper-export.test.mjs)
