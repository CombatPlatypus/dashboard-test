# Registro de Alterações

Esta pasta guarda o histórico das manutenções no código do dashboard. Ao concluir uma manutenção e atualizar o contexto da área, adicione aqui uma entrada que descreva a alteração e aponte para os arquivos de contexto atualizados. O [AGENTS.md](../../AGENTS.md) descreve o fluxo completo.

Uma entrada pode usar um nome como `AAAA-MM-DD-descricao.md` e incluir a data, a função afetada, o que mudou e as verificações realizadas.

## 2026-12-19 — Importação de várias partes do Parcel Sweeper

O seletor aceita vários arquivos e o importador reúne as partes antes de atualizar o relatório. Cabeçalhos repetidos são ignorados e falhas identificam o arquivo. Atualizados a orientação na tela e o [contexto do Parcel](../Painel%20Relatórios/README.md#parcel-sweeper). Testes do Parcel incluem CSV e XLSX juntos, colunas reordenadas e arquivo inválido.

## 2026-12-20 · Notificação padrão do Parcel Sweeper

A mensagem inicial e a mensagem após limpar o relatório voltaram a orientar a exportação pelo SPX e o clique em importar. A suíte Node passou e o teste do Parcel confirmou o mesmo texto na abertura e na restauração da notificação padrão. [Contexto do Parcel Sweeper](../Painel%20Relatórios/README.md#parcel-sweeper)
