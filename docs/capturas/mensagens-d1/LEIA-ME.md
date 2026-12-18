# Mensagens, §29 fatia d1 (computador): a coluna da lista

`computador-8-1280.png` é a coluna da esquerda (`.side`) do mockup aprovado
`docs/mockups/mensagens-sequencia-completa-desktop-17-12.html` (Canal dos Muses, raiz, 17/12; sha256 e0980cef…), a 1280.
É a lista do proprietário, com os dados da tela 8 do celular e a Marina aberta. O recorte é a `.side` inteira: 360 de
largura, com a borda da direita, e a altura do `.body` (640).

O mockup do computador tem uma só tela. A coluna da direita mostra a pergunta que chega ao dono, que é a tela 3 do
celular. Essa tela está no rascunho da Code 7 (#4612) e, por ordem do Gerente, espera. Nesta fatia o lado direito fica
vazio e não é medido.

Diferenças em relação ao mockup tal como está:

- A letra é a Inter da casa (`src/app/fonts`), e não a letra do sistema do mockup.
- A barra de cima (logo, menu, sino) fica de fora: é a casca do menu único, que já tem a sua prova.

A captura saiu da imagem oficial do Playwright (`mcr.microsoft.com/playwright:v1.61.1-noble`), a mesma da prévia, pela
t9734. Na mesma imagem, a t9733 deu 0,058% (tolerância de 0,5%).

- `lado-a-lado-computador-8.png`: à esquerda a captura do mockup, à direita o componente real no protótipo do
  laboratório (`/laboratorio/prototipos/mensagens/computador-8`).
- `computador-1-real-1280.png` e `computador-2-real-1280.png`: a lista da moradora (tela 1) e o vazio (tela 2) na
  mesma coluna. Não há mockup do computador para estas duas, por isso não há conta de fidelidade. Usam o desenho da
  coluna do mockup do computador, e o vazio usa o desenho do vazio do celular.

Para gerar a captura outra vez: no GitHub, Actions → "Linhas de base visuais" → Run workflow no ramo, com a opção
"Refazer só as capturas da fatia d1 (computador) das Mensagens". A t9734 tira-a e a t9733 corre logo contra ela.
