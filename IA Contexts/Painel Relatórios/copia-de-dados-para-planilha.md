# Cópia de dados para planilha

O botão de cópia de dados usa o estado atual do relatório para montar a tabela. A área de transferência recebe HTML com mesclagens, bordas e alinhamento, além de texto tabulado. A dica do botão e a mensagem de sucesso indicam a aba e a célula inicial. Use `Ctrl+V` para colar o bloco formatado. [Implementação](../../js/reports/summary-copy.js)

## Resumo da Operação

Os botões de Processamento e Expedição copiam o mesmo bloco da janela selecionada, em qualquer subaba. Cole uma vez na aba **Base de Dados**, sobre o título do turno.

| Turno | Colar em | Bloco completo | Análise de Erros |
| --- | --- | --- | --- |
| AM | `C5` | `C5:J58` | `C54:J58` |
| PM1 | `C60` | `C60:J113` | `C109:J113` |
| PM2 | `C115` | `C115:J168` | `C164:J168` |

O título ocupa C:J. Nas 48 linhas seguintes, C:F reúne os LHs, os volumes e os recebedores selecionados do Processamento. G:J reúne as rotas, os volumes, a duração e os conferentes selecionados da Expedição. Cada lista comporta 41 pessoas. Se qualquer lista exceder o limite, os dois botões indicam qual seleção precisa ser reduzida.

Os dois botões ficam disponíveis assim que há dados de qualquer uma das fontes, inclusive apenas a base de erros, o Volume Esperado ou o Volume no Piso. A cópia lê os dados no clique, preserva zeros e envia células vazias nos campos sem dados. Ao colar novamente, o bloco inteiro substitui os valores anteriores do turno.

As cinco últimas linhas trazem a Análise de Erros em C:J. As quatro colunas duplas recebem Sorting, Etiquetagem, Revertidos e Taxa de Revertidos no primeiro grupo, e Total de Erros, Taxa de Erros, Saldo Final e Taxa Final no segundo. O HTML leva percentuais numéricos com duas casas decimais. As 54 linhas têm 30 px.

Na cópia da Expedição, **Volume Expedido e Inicial** apresenta o volume final das rotas validadas e o volume inicial de todas as rotas importadas. A **Taxa de Erros** divide o total de erros pelo volume inicial. A **Taxa Final** divide o saldo após as reversões pelo mesmo volume inicial. [Regra da Expedição](README.md#expedição)

### Resumo da Reversa

Cole o resumo em `C175` da aba **Base de Dados** em qualquer janela. O quadro **Reversa no Piso** ocupa `C175:J178`. Os valores de Return / Missorted, Liquidate, Confiscado e Total ficam nas células mescladas iniciadas em `C177`, `E177`, `G177` e `I177`. O primeiro cabeçalho usa a grafia **Return / Missorting** do modelo. [Testes de cópia](../../tests/report-summary-copy.test.mjs)

### Expedição do Ranking Mensal

Selecione o título mesclado `B2:W3` da aba **Ranking de Colaboradores** e cole com `Ctrl+V`. O HTML aplica o alinhamento horizontal e vertical centralizado e a fonte diretamente às células. A fonte Open Sans usa 20 pt no título, 12 pt nos títulos das seções, 17 pt no cabeçalho 🏅, 11 pt nos outros cabeçalhos e 10 pt nos dados. [Ranking Mensal de Colaboradores](ranking-de-colaboradores.md)

| Bloco | Colunas | Posição | ID |
| --- | --- | --- | --- |
| Pacotes Recebidos | B:E | B | C |
| Erros de Etiquetagem | G:J | G | H |
| Rotas Conferidas | L:O | L | M |
| Avarias Recebidas | Q:S | Q | |

As colunas U:W ficam vazias na colagem. Os títulos dos blocos ficam na linha 5, os cabeçalhos de coluna na linha 6 e os dados começam na linha 7. A posição é numérica no HTML, com formato ordinal como `1º`. O nome abreviado da prévia vai na coluna **Colaborador**.

A cópia define as quatro bordas externas de cada título mesclado e as quatro bordas de cada célula nos cabeçalhos e dados. A linha 4 fica mesclada de B a W. Os separadores verticais F, K, P e T levam as mesclagens e as bordas do modelo.

O bloco tem pelo menos 150 linhas de dados. Se as tabelas já ocuparam mais linhas na aba do navegador, a cópia inclui vazios até esse tamanho para sobrescrever a colagem anterior. Na reimportação, a área de transferência precisa incluir os IDs. Se a planilha copiar apenas os nomes, reexiba C, H e M e copie novamente. [Cópia do ranking](../../js/reports/employee-ranking/clipboard.js)

Recebimento, Erros de Etiquetagem e Rotas Conferidas incluem apenas os totais com OPS identificado. Um aviso junto da confirmação da cópia indica quando há registros pendentes na fonte.

## Listas de pacotes da Reversa

O botão ao lado do título de **Return / Missorted**, **Liquidate** ou **Confiscado** copia os pares da tabela correspondente em texto tabulado. A colagem começa pelo primeiro pacote e preenche **Código BR** na primeira coluna e **Respectiva TO** na segunda. [Implementação](../../js/reports/reverse/package-copy.js) · [Teste](../../tests/reverse-packages.test.mjs)

## Planejamento

Selecione o título mesclado `C2:L3` da aba **Modelo** na planilha de Planejamento e cole com `Ctrl+V`. O HTML e o texto tabulado usam o título fixo **PLANEJAMENTO LM HUB SP 63**. [Montagem do bloco](../../js/reports/planning/clipboard.js)

No modelo de 2027, os LHs programados ocupam `C7:E21` e os LHs a segregar ocupam `C24:E38`, com até 15 linhas em cada lista. As TOs para segregar ocupam `C41:E6000`, com até 5.960 registros. Os pacotes normais e volumosos ocupam `G7:H6000`, com até 5.994 BRs por coluna. A linha 6001 fecha o modelo. A cópia inclui as duas tabelas de LHs até a linha 38, mesmo vazias. Se houver TOs ou BRs abaixo dessa linha, a cópia vai até o último registro. A coluna F fica mesclada da linha 5 até o fim do recorte e a coluna I separa o backlog do resumo. As células de `J5988:L5997` são individuais.

O **Resumo do Planejamento** ocupa `J5:L22`. Nas linhas 6 a 10, os rótulos ocupam J:K e as fórmulas ficam em L. A cópia inclui as fórmulas no atributo `data-sheets-formula` do HTML em referências relativas R1C1 e no texto tabulado em referências A1. O HTML também inclui os valores calculados no momento da cópia.

| Célula | Indicador | Fórmula |
| --- | --- | --- |
| `L6` | Qtd de LHs | `=COUNTUNIQUE(C7:C21)` |
| `L7` | Volume nos LHs | `=SUM(E7:E21)` |
| `L8` | Volume Segregado | `=SUM(E24:E38)` |
| `L9` | Qtd Backlog Pacotes | `=COUNTUNIQUE(G7:G6001)` |
| `L10` | Qtd Backlog Volumosos | `=COUNTUNIQUE(H7:H6001)` |
| `J13:L14` | Volume Estimado | `=SUM(L7:L10)` |

O título **Volume Estimado** ocupa `J12:L12`. O volume segregado usa o total das TOs de cada LH com segregação parcial e a quantidade do LH na segregação integral. A soma considera as quantidades numéricas. A prévia inclui o volume segregado na estimativa e usa esse total para calcular o SPR quando há veículos informados. [Cálculos](../../js/reports/planning/calculations.js)

O título **SPR Médio** ocupa `J16:L16` e o título **CAP do Dia** ocupa `J20:L20`. A cópia escreve os valores numéricos da prévia em `J17:L18` e `J21:L22`. O SPR vem de `calculatePlanningAverageSpr` e a capacidade vem de `state.dailyCapacity`. A borda inferior do CAP do Dia usa `#626262`. A célula mesclada `J23:L23` fica sem borda superior para preservar esse contorno na colagem. [Montagem do resumo](../../js/reports/planning/clipboard.js)

A cópia usa o conteúdo atual dos campos de backlog, incluindo os BRs preenchidos a partir das tabelas do Parcel Sweeper. [Backlog do Planejamento](README.md#planejamento)

O HTML reproduz as bordas da grade e dos títulos mesclados. A fonte Open Sans usa 20 pt no título, 19 pt nos valores de Volume Estimado, SPR Médio e CAP do Dia, 12 pt nos títulos das seções e nos cabeçalhos de segregação, 11 pt nos demais cabeçalhos e 10 pt nos dados e rótulos do resumo. Os rótulos ficam à esquerda e os dados são centralizados verticalmente. [Testes da cópia](../../tests/report-summary-copy.test.mjs)

Cada tabela começa com `#101010` na primeira linha de dados e alterna com `#1B1B1B` até o fim do recorte. Todas as colunas de uma mesma tabela usam o mesmo fundo por linha, inclusive nas células vazias. Os LHs programados começam na linha 7, os LHs a segregar na 24 e as TOs a segregar na 41. O backlog alterna continuamente a partir da linha 7 nas duas colunas G:H. No resumo, o rótulo em J:K e o valor em L usam o mesmo fundo, começando na linha 6. [Formatação da cópia](../../js/reports/planning/clipboard.js)
