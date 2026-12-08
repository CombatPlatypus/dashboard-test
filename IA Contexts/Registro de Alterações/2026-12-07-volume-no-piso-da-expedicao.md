# 2026-12-07 · Volume no Piso da Expedição

Ao importar o Gestão Audit, o **Volume no Piso** soma **Total Initial Orders Inside AT/TO** de todas as rotas com status diferente de `Validated`. A comparação usa a normalização de status da Expedição. [Cálculo](../../js/reports/expedition/state.js) · [Contexto atualizado](../Painel%20Relat%C3%B3rios/README.md#expedição)

Os testes cobrem os status alternativos e vazios, a restauração do total salvo e os valores exibidos no Relatório Final. [Expedição](../../tests/expedition-progress.test.mjs) · [Relatório Final](../../tests/expedition-withdrawn.test.mjs)
