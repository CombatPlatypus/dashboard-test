# 2026-12-07 · Remoção dos atributos `alt`

Removidos os atributos `alt` do HTML e das imagens renderizadas por JavaScript. O perfil e as imagens de prévia com descrição usam `aria-label`. Os ícones que usavam `alt` vazio passam a usar `aria-hidden="true"`. A limpeza inclui os HTMLs de teste e os exemplos de funções futuras. [Arquitetura](../arquitetura.md#imagens-na-interface) · [Menu Principal](../Menu%20Principal/README.md) · [Configurações](../P%C3%A1gina%20de%20Configura%C3%A7%C3%B5es/README.md) · [Análises](../Painel%20An%C3%A1lises/README.md#visualização-de-planilhas) · [Relatórios](../Painel%20Relat%C3%B3rios/README.md#fluxo-compartilhado)

Os 308 testes Node passaram. No Edge, a verificação cobriu 18 documentos, incluindo o HTML exportado do Relatório Final. A checagem também confirmou o nome acessível do perfil e o rótulo do botão de cópia de coluna após importar um CSV.
