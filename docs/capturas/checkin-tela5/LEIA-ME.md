# Check-in, tela 5 (Contestação): as capturas de referência

`tela5-390.png` e `tela5-1280.png` são a tela 5 do mockup `checkin-checkout-completo` (ramo `mockups`, commit
65c75e6b9, `docs/mockups/checkin-checkout-completo-{celular,desktop}.html`), recortada na área do conteúdo:

- 390: o `.main` do telefone (390 de largura), do topo até ao rodapé "Depois de confirmar…" mais os 20 px de margem.
- 1280: o `.wrap` da página de 1120, do topo até ao fim do cartão mais os 30 px de margem.

Diferenças em relação ao mockup tal como está no ramo:

- A letra é a Inter da casa (`src/app/fonts`), e não a letra do sistema do mockup.
- As fotos do Unsplash saem trocadas por um fundo liso. Na conta essas zonas ficam tapadas.

Para gerar as capturas outra vez: no GitHub, Actions → "Linhas de base visuais" → Run workflow no ramo, com a opção
"Refazer só as capturas da tela 5 do check-in". A t2486 tira-as na imagem oficial do Playwright, a mesma da prévia, e a
t2475 corre logo contra elas. As imagens saem no artefato `linhas-de-base-<run>` e no ramo `linhas-de-base-evidencia`.
Copiam-se para esta pasta num commit.

As capturas desta pasta saíram da corrida 49593893581 (cabeça e9f2ca4a); na mesma corrida a t2475 passou a 390 e a 1280.

Não se geram na máquina de quem constrói. A primeira versão destas capturas saiu de fora da imagem, e a prévia reprovou a
t2475: 7,9% a 390 e 18 px de altura a mais a 1280, porque o texto tem outra largura no navegador da imagem.

A prova é a t2475: a rota do laboratório `/laboratorio/prototipos/checkin/5`, que usa o componente real, comparada com estas
capturas, com tolerância de 0,5%.
