# 2026-12-07 · Remoção dos atributos `title`

Removidos os atributos `title` do HTML, dos componentes renderizados por JavaScript, dos controles gerados pelo Select2 e das prévias de teste. Os iframes das planilhas e os botões mantêm nomes acessíveis em `aria-label`. As orientações de validação de links, os detalhes da importação de LHs e as pendências do Relatório Final usam `aria-description`.

A documentação técnica registra os rótulos, as descrições e a verificação dos seletores. [Arquitetura](../arquitetura.md#rótulos-e-descrições-dos-controles) · [Menu Principal](../Menu%20Principal/README.md) · [Planilhas](../Painel%20Planilhas/README.md) · [Configurações](../P%C3%A1gina%20de%20Configura%C3%A7%C3%B5es/README.md) · [Relatórios](../Painel%20Relat%C3%B3rios/README.md) · [Análises](../Painel%20An%C3%A1lises/README.md) · [Filtragem](../Painel%20Filtragem/README.md)

Os 308 testes Node e o roteiro de Configurações no Edge passaram. A verificação no navegador encontrou zero atributos `title` em 18 documentos, incluindo o Relatório Final exportado. Também foram conferidos os estados dos seletores, a validação de links e o botão de cópia de coluna após importar um CSV.
