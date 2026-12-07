# 2026-12-07 · Remoção de `aria-label` e `aria-description`

Removidos os dois atributos das páginas, dos elementos gerados por JavaScript, das versões distribuídas do Select2 e do Foundation, do Relatório Final e dos exemplos de teste. O botão do Relatório Final continua condicionado às regras de completude. A descrição que listava as pendências foi retirada do botão.

Os guias registram o comportamento dos controles e seletores após a remoção. [Arquitetura](../arquitetura.md#rótulos-e-descrições-dos-controles) · [Menu Principal](../Menu%20Principal/README.md) · [Planilhas](../Painel%20Planilhas/README.md) · [Configurações](../P%C3%A1gina%20de%20Configura%C3%A7%C3%B5es/README.md) · [Relatórios](../Painel%20Relat%C3%B3rios/README.md) · [Análises](../Painel%20An%C3%A1lises/README.md) · [Filtragem](../Painel%20Filtragem/README.md)

Os 308 testes Node e o roteiro de Configurações passaram. No Edge, a verificação cobriu 18 documentos, incluindo o Relatório Final exportado. O teste isolado confirmou a edição de erros e a atualização do Ranking. Os roteiros completos do Relatório Final e do Ranking encontraram divergências que já existiam na revisão anterior, respectivamente no texto do cabeçalho exportado e na fixação do cabeçalho durante a rolagem.
