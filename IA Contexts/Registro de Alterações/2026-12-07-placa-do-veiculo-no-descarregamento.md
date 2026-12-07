# 2026-12-07 · Placa do veículo no Descarregamento de LHs

O campo e a coluna **Motorista** foram substituídos por **Placa do Veículo**. A importação do SPX reconhece **Placa do Veículo** e **Vehicle Plate Number**, reúne as placas do mesmo LH e usa o código do LH para complementar dados copiados em HTML e texto. A edição atualiza a linha correspondente e a sessão de Processamento. A imagem usa a prévia com a nova coluna, e o botão de adicionar LH posiciona o foco no campo **Código**.

Os guias registram a leitura dos cabeçalhos, a estrutura da prévia e o campo `vehiclePlate` salvo na sessão. [Processamento](../Painel%20Relat%C3%B3rios/README.md#processamento) · [Cópia de imagem](../Painel%20Relat%C3%B3rios/copia-de-imagem.md) · [Sessão](../Menu%20Principal/salvamento-de-sessao.md#salvamento-automático-na-aba)

Os 310 testes Node e o roteiro de Configurações passaram. No Edge, foram verificadas a importação de HTML em inglês e de texto tabulado em português, duas placas no mesmo LH, a edição sem recálculo do resumo de volume e a restauração da prévia ao recarregar. [Testes do importador](../../tests/linehaul-import-alignment.test.mjs) · [Roteiro de navegador](../../tests/dashboard-settings.browser.mjs)
