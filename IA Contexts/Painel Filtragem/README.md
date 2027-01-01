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

O botão **Importar** e o campo de BRs ficam disponíveis desde a abertura. O usuário pode colar a lista antes de importar ou trocar de finalidade. Ao concluir a importação de um arquivo ou da área de transferência, o painel busca imediatamente os BRs já informados. Com a base carregada, cada digitação, colagem ou exclusão atualiza a prévia, a cópia e o CSV. Apagar toda a lista limpa os resultados e mantém a base disponível. Se a leitura falhar, a lista de BRs fica disponível para a próxima tentativa. [Controle de importação](../../js/filter/init.js)

A tabela de prévia, o conteúdo copiado e o CSV podem ter colunas diferentes. Ao alterar uma finalidade, confira em conjunto o campo de pesquisa, os cabeçalhos obrigatórios, a ordem dos valores e as projeções de cada saída. O painel indexa a base pelo BR na importação e na restauração da sessão. Cada edição consulta esse índice por código completo e preserva a ordem da lista. A troca de finalidade limpa os resultados da base anterior.

A aba guarda a finalidade, a base e a lista de BRs em `dashboard-filter-session-v1`. Ao recarregar, o painel abre em **Base de Avarias (.CSV - Rastreio de Pedidos)**. Se o trabalho salvo for dessa finalidade, a lista é restaurada e a prévia recalculada na abertura, inclusive para sessões antigas com uma busca manual pendente. Se for de outra finalidade disponível, selecioná-la antes de iniciar outro trabalho recupera a sessão. Sessões de finalidades removidas são descartadas. Limpar os dados apaga a sessão do painel e retorna à opção inicial. A troca de finalidade invalida leituras pendentes.

## Verificação

Rode `node --test tests/filter-clipboard.test.mjs tests/export-spx.test.mjs` para conferir a leitura de cabeçalhos, os formatos de entrada, a ordem e o conteúdo das saídas e a busca automática após importar, digitar, colar, apagar ou restaurar os BRs.
