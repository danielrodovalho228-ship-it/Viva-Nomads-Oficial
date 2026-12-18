# Mensagens, §29 fatia 1 (telas 1, 2 e 8): as capturas de referência

`tela1-390.png`, `tela2-390.png` e `tela8-390.png` são as telas 1 (a lista da moradora), 2 (sem conversas) e 8 (a lista
do proprietário) do mockup aprovado `docs/mockups/mensagens-sequencia-completa-celular-17-12.html` (Canal dos Muses,
raiz, 17/12; sha256 ae02455f…), recortadas no `.main` do telefone (390 de largura), do topo até à nota do fim mais os
20 px de margem.

Diferenças em relação ao mockup tal como está:

- A letra é a Inter da casa (`src/app/fonts`), e não a letra do sistema do mockup.
- O telefone fica sem cantos nem sombra (só o `.main` entra no recorte).

Saíram da imagem oficial do Playwright (`mcr.microsoft.com/playwright:v1.61.1-noble`), a mesma da prévia, pela t9730.
Na mesma imagem, a t9729 deu 0,200% na tela 1, 0,000% na tela 2 e 0,207% na tela 8 (tolerância de 0,5%).

`lado-a-lado-tela<n>.png`: à esquerda a captura do mockup, à direita o componente real no protótipo do laboratório
(`/laboratorio/prototipos/mensagens/<n>`), na mesma imagem.

Para gerar as capturas outra vez: no GitHub, Actions → "Linhas de base visuais" → Run workflow no ramo, com a opção
"Refazer só as capturas da fatia 1 das Mensagens". A t9730 tira-as e a t9729 corre logo contra elas. As imagens saem
no artefato `linhas-de-base-<run>` e no ramo `linhas-de-base-evidencia`. Copiam-se para esta pasta num commit.
