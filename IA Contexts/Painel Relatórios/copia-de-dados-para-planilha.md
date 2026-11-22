# Cópia de dados para planilha

O botão de cópia de dados usa o estado atual do relatório para montar a tabela. A área de transferência recebe HTML com mesclagens, bordas e alinhamento, além de texto tabulado. A dica do botão e a mensagem de sucesso indicam a aba e a célula inicial. Use `Ctrl+V` para colar o bloco formatado. [Implementação](../../js/reports/summary-copy.js)

## Resumo da Operação

Cole os blocos na aba **Base de Dados**, começando pela primeira célula do intervalo indicado.

| Relatório | AM | PM1 | PM2 |
| --- | --- | --- | --- |
| Processamento | `C7:F62` | `C67:F122` | `C127:F182` |
| Expedição | `G7:J62` | `G67:J122` | `G127:J182` |

Cada bloco por janela tem 56 linhas. Processamento copia o resumo de LHs, os volumes e a lista dos recebedores selecionados. Expedição copia o resumo de rotas e volumes, a análise de erros e o ranking dos conferentes selecionados. As linhas restantes da lista ficam vazias para limpar os dados de uma colagem anterior. A cópia informa quando a seleção excede a capacidade do bloco.

| Relatório | Intervalo | Data | Indicadores |
| --- | --- | --- | --- |
| Parcel Sweeper | `C185:J200` | | Porcentagem em `C187`, separador em `D187`, Total de Bipado em `E187`, Não Escaneados em `F187`, Backlog em `G187`, Exception em `H187` e Missorted em `I187` |
| Reversa | `C202:J204` | `G202` | Return em `C204`, Missorted em `E204`, Liquidate em `G204` e Confiscado em `I204` |

A janela selecionada não altera os destinos de Parcel Sweeper e Reversa. A Reversa usa o dia da cópia no horário de São Paulo em `G202`, com o título em `C202:F202` e a data em `G202:J202`.

### Parcel Sweeper

Selecione o título mesclado `C185:J185` na aba **Base de Dados** e cole com `Ctrl+V`. A Porcentagem Total usa os pacotes esperados como base. **Total de Bipado** e **Não Escaneados** usam todas as linhas importadas. A linha 188 contém o título **Distribuição por Operador**. De 189 a 200, cada nome ocupa `C:H` mesclado, a quantidade fica em I e o percentual em J. O HTML leva os percentuais como números com duas casas decimais.

A lista segue a ordem da prévia, por quantidade decrescente, com a mesma formatação de nomes e o mesmo percentual sobre os pacotes bipados por operadores identificados. Quando houver mais de 12 operadores, a cópia inclui os primeiros 12 e informa quantos entraram. Os indicadores e os percentuais mantêm o cálculo sobre a base completa. As linhas livres são copiadas vazias para apagar registros de uma colagem anterior. [Testes da cópia](../../tests/report-summary-copy.test.mjs)

### Expedição do Ranking Mensal

No [Ranking Mensal de Colaboradores](ranking-de-colaboradores.md), selecione o título mesclado `C2:S3` da aba **Ranking de Colaboradores** e cole com `Ctrl+V`. O HTML aplica o alinhamento horizontal e vertical centralizado e a fonte diretamente às células. A fonte Open Sans usa 20 pt no título mesclado, 12 pt nos títulos das seções, 11 pt nos cabeçalhos das colunas e 10 pt nos dados.

Mesa de Recebimento ocupa C:E, Erros de Etiquetagem ocupa G:I e Rotas Conferidas ocupa K:M. Esses blocos têm **ID OPS**, **Colaborador** e **Quantidade**. Os IDs são preenchidos em C, G e K. Avarias Recebidas ocupa O:P e Pacotes OFF ocupa R:S. Esses blocos têm **Colaborador** e **Quantidade**.

A cópia ocupa as colunas C a S, a partir da linha 2. Os títulos dos blocos ficam na linha 5, os cabeçalhos de coluna na linha 6 e os dados começam na linha 7.

A cópia define as quatro bordas externas de cada título mesclado e as quatro bordas de cada célula nos cabeçalhos e dados. Os separadores F, J, N e Q levam as mesclagens e as bordas do modelo.

O bloco tem pelo menos 150 linhas de dados. Se as tabelas já ocuparam mais linhas na aba do navegador, a cópia inclui vazios até esse tamanho para sobrescrever a colagem anterior. A célula de colaborador leva a posição seguida do nome abreviado, como `1º Bruno Santos`, em HTML e texto tabulado. Na reimportação, a área de transferência precisa incluir os IDs. Se a planilha copiar apenas os nomes, reexiba C, G e K e copie novamente. [Cópia do ranking](../../js/reports/employee-ranking/clipboard.js)

Recebimento, Erros de Etiquetagem e Rotas Conferidas incluem apenas os totais com OPS identificado. Um aviso junto da confirmação da cópia indica quando há registros pendentes na fonte.

## Listas de pacotes da Reversa

O botão ao lado do título de Return, Missorted, Liquidate ou Confiscado copia os pares da tabela correspondente em texto tabulado. A colagem começa pelo primeiro pacote e preenche **Código BR** na primeira coluna e **Respectiva TO** na segunda. [Implementação](../../js/reports/reverse/package-copy.js) · [Teste](../../tests/reverse-packages.test.mjs)

## Planejamento

Selecione o título mesclado `C2:L3` da aba **Modelo** na planilha de Planejamento e cole com `Ctrl+V`. O título usa o turno selecionado e a data e hora da cópia no horário de São Paulo, como `PLANEJAMENTO LM HUB SP 63 - AM 19/11 23:07`. [Montagem do bloco](../../js/reports/planning/clipboard.js)

LHs programados, LHs a segregar e TOs ocupam C:E e começam nas linhas 7, 29 e 51. O backlog começa na linha 7 em G:H. Os resumos e os valores da Collection Pool ficam em J:L até a linha 18, com os rótulos mesclados em J:K e os valores em L. A cópia termina na última linha necessária para incluir esses resumos e as listas preenchidas. F e I funcionam como separadores dentro desse recorte.

O HTML reproduz as bordas da grade e dos títulos mesclados, aplica Open Sans de 20 pt no título, 12 pt nos títulos das seções e nos cabeçalhos de segregação, 11 pt nos demais cabeçalhos e 10 pt nos dados e rótulos dos resumos. Os rótulos dos resumos ficam à esquerda e os dados são centralizados verticalmente. [Testes da cópia](../../tests/report-summary-copy.test.mjs)
