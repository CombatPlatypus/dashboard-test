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

## 2026-12-25 · Modelo de Planejamento de 2027

A cópia de Planejamento passou a seguir a aba **Modelo** de 2027. As listas de LHs programados e a segregar comportam 15 linhas cada. As TOs começam na linha 41 e o backlog termina na linha 5990. O novo resumo reúne os volumes e as quantidades em `J5:L14`, com o volume estimado em `J13:L14`. [Planejamento](../Painel%20Relat%C3%B3rios/README.md#planejamento) · [Cópia para planilha](../Painel%20Relat%C3%B3rios/copia-de-dados-para-planilha.md#planejamento)

Os 315 testes Node passaram. A comparação da cópia completa com a aba **Modelo** confirmou as 5.992 mesclagens de `C2:L5990`. [Testes da cópia](../../tests/report-summary-copy.test.mjs)

## 2026-12-26 · Fórmulas do Modelo de Planejamento de 2027

A cópia do Planejamento leva as seis fórmulas de `L6:L10` e `J13` no HTML e no texto tabulado. A prévia inclui o volume segregado no Volume Estimado, conforme a soma de `L7:L10`. A última linha de dados passou a ser a 6000, com 5.960 TOs e 5.994 BRs por coluna de backlog. [Planejamento](../Painel%20Relat%C3%B3rios/README.md#planejamento) · [Cópia para planilha](../Painel%20Relat%C3%B3rios/copia-de-dados-para-planilha.md#planejamento)

A comparação da cópia completa com a nova aba **Modelo** confirmou as seis fórmulas e as 5.992 mesclagens em `C2:L6000`. No Edge, o teste do botão capturou o HTML e o texto tabulado e confirmou a atualização do volume e do SPR após editar uma TO e alterar a segregação de um LH. Os 316 testes Node passaram. [Testes da cópia](../../tests/report-summary-copy.test.mjs) · [Testes dos cálculos](../../tests/planning-backlog.test.mjs)

## 2026-12-26 · Cores da cópia do Planejamento

O HTML da cópia passou a usar o mesmo tom no rótulo e no valor de cada linha do resumo em `J6:L10`. As listas de segregação e de backlog seguem os fundos da aba **Modelo**, incluindo a parte final das listas. [Cópia para planilha](../Painel%20Relat%C3%B3rios/copia-de-dados-para-planilha.md#planejamento)

A comparação do HTML completo com a planilha de 2027 confirmou os fundos das 42.000 células emitidas, as seis fórmulas e as 5.992 mesclagens. Os 316 testes Node passaram. [Testes da cópia](../../tests/report-summary-copy.test.mjs)

## 2026-12-26 · SPR Médio e CAP do Dia na cópia do Planejamento

O resumo passa a ocupar `J5:L22`. A cópia preenche `J17:L18` e `J21:L22` com os valores da prévia para **SPR Médio** e **CAP do Dia**. O HTML e o texto tabulado incluem os dois indicadores mesmo com listas curtas. [Planejamento](../Painel%20Relat%C3%B3rios/README.md#planejamento) · [Cópia para planilha](../Painel%20Relat%C3%B3rios/copia-de-dados-para-planilha.md#planejamento)

Os 316 testes Node passaram. A comparação da cópia completa com o modelo confirmou as seis fórmulas, as 5.990 mesclagens e os fundos das 41.998 células do HTML. [Testes da cópia](../../tests/report-summary-copy.test.mjs)

## 2026-12-26 · Cores do backlog na cópia do Planejamento

A cópia inclui as duas tabelas de LHs até a linha 38 para aplicar as cores de `G7:H38` mesmo com o backlog vazio. O recorte se estende quando há TOs ou BRs abaixo da linha 38. [Cópia para planilha](../Painel%20Relatórios/copia-de-dados-para-planilha.md#planejamento)

No Edge, o botão de cópia com seis LHs e nenhum BR gerou 37 linhas em HTML e TSV. Os 64 fundos do backlog coincidiram com o modelo. A cópia completa também coincidiu nas seis fórmulas, nas 5.990 mesclagens e nos fundos das 41.998 células do HTML. Os 316 testes Node passaram. [Testes da cópia](../../tests/report-summary-copy.test.mjs)

## 2026-12-26 · Cores alternadas e borda do CAP do Dia na cópia do Planejamento

As três colunas de LHs a segregar e de TOs para segregar alternam os fundos a partir da primeira linha de cada tabela. As duas colunas do backlog alternam a partir da linha 7, inclusive nas células vazias do recorte. A célula vazia `J23:L23` passou a sair sem borda superior para preservar a borda cinza de `J21:L22`. [Cópia para planilha](../Painel%20Relatórios/copia-de-dados-para-planilha.md#planejamento)

No Edge, a cópia com listas vazias, com 14 TOs e com 48 BRs confirmou os fundos das tabelas e a borda inferior `#626262` dos três indicadores. A verificação da cópia completa conferiu a alternância até a linha 6000, as seis fórmulas e as 5.990 mesclagens. Os 316 testes Node passaram. [Testes da cópia](../../tests/report-summary-copy.test.mjs)

## 2026-12-27 · Título fixo na cópia do Planejamento

O título em `C2:L3` passou a conter apenas **PLANEJAMENTO LM HUB SP 63**. A montagem da cópia deixou de usar a janela, a data e a hora. [Planejamento](../Painel%20Relatórios/README.md#planejamento) · [Cópia para planilha](../Painel%20Relatórios/copia-de-dados-para-planilha.md#planejamento)

Os 316 testes Node passaram. O teste do botão confirmou o título no HTML e no texto tabulado nas janelas AM, PM1 e PM2. [Testes da cópia](../../tests/report-summary-copy.test.mjs)

## 2026-12-30 · Lista padrão do painel Planilhas

A lista padrão passou de 16 para 13 atalhos. O painel carrega os nomes, endereços e ordem de **Lista Padrão de Links**, de **Checklist de Tarefas** a **Base AppSheet**, tanto pelo JSON quanto pela lista incorporada. [Ajustes Pendentes.txt](../../notes/Ajustes%20Pendentes.txt) · [Contexto do painel Planilhas](../Painel%20Planilhas/README.md#lista-de-planilhas)

A comparação com o arquivo de ajustes confirmou os 13 pares de nome e endereço nas duas fontes. No Edge, o teste conferiu os nomes do menu, os destinos dos botões e dos iframes e a primeira posição livre no editor. Os 315 testes Node passaram. [Teste da lista padrão](../../tests/spreadsheet-default-config.test.mjs) · [Teste no navegador](../../tests/dashboard-settings.browser.mjs)

## 2026-12-30 · Link de Avarias e Perdas

O terceiro atalho do painel Planilhas passou a usar o novo endereço de **Avarias e Perdas** no JSON e na lista incorporada. No dashboard local, o teste no Edge confirmou o destino da visualização integrada e da seta que abre outra guia nas duas formas de carregamento. Os 315 testes Node passaram. [Contexto do painel Planilhas](../Painel%20Planilhas/README.md#lista-de-planilhas) · [Teste da lista padrão](../../tests/spreadsheet-default-config.test.mjs)

## 2026-12-30 · Painel Export SPX e analistas de Configurações

O painel Filtragem passou a se chamar **Export SPX**. As finalidades Export Erros e Filtragem Livre por arquivo e por área de transferência foram removidas. O painel abre em **Base de Avarias (.CSV - Rastreio de Pedidos)** com a importação e o campo de BRs habilitados. A importação preserva a lista digitada e libera **Filtrar Linhas** ao carregar uma base válida. [Guia do painel](../Painel%20Filtragem/README.md) · [Índice](../README.md) · [Arquitetura](../arquitetura.md) · [Sessão da aba](../Menu%20Principal/salvamento-de-sessao.md)

O seletor de analista passou a oferecer Thamyris Dias (PM2), Lucas Campos (AM) e Caio Vinicius (AM), com preenchimento automático do e-mail e do turno. [Página de Configurações](../Página%20de%20Configurações/README.md) · [Testes do Export SPX](../../tests/export-spx.test.mjs) · [Teste de Configurações no navegador](../../tests/dashboard-settings.browser.mjs)

Os 308 testes Node passaram. No Edge, o dashboard servido pelo XAMPP preservou o BR digitado antes da importação e recuperou a prévia ao recarregar. O seletor preencheu os e-mails e turnos dos três analistas. O roteiro de Configurações também passou.

## 2027-01-01 · Busca automática de BRs no Export SPX

A importação de arquivo ou da área de transferência passou a pesquisar os BRs já informados. Digitar, colar ou apagar no campo atualiza imediatamente a prévia e os dados para cópia e CSV. O botão **Filtrar Linhas** foi removido. A abertura de uma sessão com base e BRs também refaz a busca. [Guia do painel](../Painel%20Filtragem/README.md) · [Testes da busca automática](../../tests/export-spx.test.mjs)

## 2027-01-01 · Volume inicial de todas as rotas na taxa de erros da Expedição

O denominador da Taxa de Erros passou a incluir os pedidos iniciais de todas as rotas do Gestão Audit, independentemente do status ou da seleção de conferentes. O numerador continua somando os erros das rotas validadas dos conferentes selecionados. A Expedição, o Relatório Final e a cópia para planilha usam o cálculo compartilhado. [Expedição](../Painel%20Relatórios/README.md#expedição) · [Cópia para planilha](../Painel%20Relatórios/copia-de-dados-para-planilha.md) · [Teste com rotas pendentes](../../tests/expedition-withdrawn.test.mjs)

## 2027-01-01 · Cópias para o novo Resumo da Operação

Processamento e Expedição passaram a usar 41 linhas de colaboradores por turno na Base de Dados. A cópia da Expedição apresenta o resumo ou o quadro separado de Análise de Erros conforme a subaba aberta. A Reversa passou a copiar as três categorias e o total para `C175:J178`. O botão de cópia do Parcel para essa planilha foi removido. A comparação com o XLSX conferiu os destinos, os rótulos e as mesclagens dos três turnos, da Reversa e do Ranking de Colaboradores. [Guia das cópias](../Painel%20Relatórios/copia-de-dados-para-planilha.md#resumo-da-operação) · [Contexto dos relatórios](../Painel%20Relatórios/README.md) · [Testes das cópias](../../tests/report-summary-copy.test.mjs)

## 2027-01-01 · Cópia conjunta de Processamento e Expedição

Os dois botões de dados passaram a copiar o título do turno, os resumos disponíveis, as duas listas de colaboradores e a Análise de Erros em um único bloco. A colagem na Base de Dados começa em `C5` no AM, `C60` no PM1 e `C115` no PM2. Os 29 rótulos e as 79 mesclagens de cada turno foram conferidos com o modelo (3). O teste no Edge verificou a mesma cópia no Processamento e nas quatro subabas da Expedição. [Guia das cópias](../Painel%20Relatórios/copia-de-dados-para-planilha.md#resumo-da-operação) · [Contexto dos relatórios](../Painel%20Relatórios/README.md#expedição) · [Testes da cópia](../../tests/report-summary-copy.test.mjs)

## 2027-01-01 · Taxa Final da Expedição sobre os pedidos iniciais

A Taxa Final passou a dividir o total de erros após as reversões pelo volume inicial de todas as rotas importadas. A Expedição, o Relatório Final e a cópia para planilha usam esse cálculo. No CSV do Gestão Audit com 20.257 pedidos iniciais, 169 erros e 3 reversões, a Taxa de Erros ficou em 0,83% e a Taxa Final em 0,82%. [Expedição](../Painel%20Relatórios/README.md#expedição) · [Cópia para planilha](../Painel%20Relatórios/copia-de-dados-para-planilha.md#resumo-da-operação)

## 2027-01-01 · BRs das tabelas do Parcel no XLSX da Collection Pool

O download do Planejamento passou a reunir os BRs de Pacotes Comuns e Pacotes Volumosos do filtro ativo do Parcel, seguidos dos BRs manuais do backlog. As linhas do Parcel precisam ter status final `LMHub_Received` e tipo Backlog ou Exception. As listas de remoção valem para as duas fontes. [Planejamento](../Painel%20Relatórios/README.md#planejamento) · [Parcel Sweeper](../Painel%20Relatórios/README.md#parcel-sweeper) · [Teste do XLSX](../../tests/parcel-sweeper-export.test.mjs)

## 2027-01-01 · Modelo de Avarias e Perdas de 2027

A importação conjunta passou a usar Histórico Geral, Histórico de Avarias, Histórico de Análises, Avarias Recebidas e a série anual da Taxa de Perdas. O modelo vazio também pode ser importado. Pack Recovery passou a usar Feito, Pendente e Sem Dados. A remoção do Histórico de Retornados encerrou a comparação e a linha de retornados em Perdas do Mês, a linha correspondente do Relatório Final e o bloco Pacotes OFF do ranking e da cópia. [Relatórios](../Painel%20Relatórios/README.md#avarias-e-perdas) · [Ranking](../Painel%20Relatórios/ranking-de-colaboradores.md) · [Cópia do ranking](../Painel%20Relatórios/copia-de-dados-para-planilha.md#expedição-do-ranking-mensal)
