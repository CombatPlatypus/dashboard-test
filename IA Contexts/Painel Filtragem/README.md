# Painel Export SPX

O painel recebe uma base e uma lista de valores, um por linha. A finalidade escolhida define como a base é lida, quais campos são pesquisados e o formato da prévia e da exportação.

## Finalidades

| Finalidade | Regra principal |
| --- | --- |
| Base de Avarias (.CSV - Rastreio de Pedidos) | Opção inicial. Pesquisa `Order ID` e usa o registro mais antigo por `Current Station Received Time` para extrair o status e a estação. |
| Base de Avarias (Área de Transferência) | Lê dados copiados do SPX e reconhece nomes alternativos de cabeçalhos, inclusive em português. |
| Base de Análise (.CSV - Relatório Final) | Pesquisa `Shipment_id` e seleciona campos como rota, AT e motorista. Usa a primeira ocorrência e mantém a posição dos valores sem correspondência. |

## Implementação

Os controles ficam em `#filter` de [index.html](../../index.html). [init.js](../../js/filter/init.js) reúne as regras em `FILTER_PURPOSES` e controla a sequência de seleção, leitura da fonte, `filterRows()`, prévia, cópia e download. [clipboard-source.js](../../js/filter/clipboard-source.js) interpreta tabelas HTML e texto tabulado e localiza os cabeçalhos da fonte copiada.

O botão **Importar** e o campo de BRs ficam disponíveis desde a abertura. O usuário pode colar a lista antes de importar ou trocar de finalidade. **Filtrar Linhas** é habilitado quando a importação encontra uma base válida com dados. Se a leitura falhar, a lista de BRs fica disponível para a próxima tentativa. [Controle de importação](../../js/filter/init.js)

A tabela de prévia, o conteúdo copiado e o CSV podem ter colunas diferentes. Ao alterar uma finalidade, confira em conjunto o campo de pesquisa, os cabeçalhos obrigatórios, a ordem dos valores e as projeções de cada saída. Trocar de finalidade ou editar a lista invalida os resultados anteriores.

A aba guarda a finalidade, a base, a lista de BRs e o estado da prévia em `dashboard-filter-session-v1`. Ao recarregar, o painel abre em **Base de Avarias (.CSV - Rastreio de Pedidos)**. Se o trabalho salvo for dessa finalidade, a lista e a prévia são recuperadas na abertura. Se for de outra finalidade disponível, selecioná-la antes de iniciar outro trabalho recupera a sessão. Sessões de finalidades removidas são descartadas. Limpar os dados apaga a sessão do painel e retorna à opção inicial. A troca de finalidade invalida leituras pendentes.

## Verificação

Rode `node --test tests/filter-clipboard.test.mjs tests/export-spx.test.mjs` para conferir a leitura de cabeçalhos, os formatos de entrada, a ordem e o conteúdo das saídas e a recuperação dos BRs digitados antes da importação.
