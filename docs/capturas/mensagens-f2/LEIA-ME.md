# Mensagens, §29 fatia 2 (telas 7, 9 e 14): as capturas de referência

`tela7-390.png`, `tela9-390.png` e `tela14-390.png` são as telas 7 (a conversa da estadia), 9 (a conversa encerrada) e
14 (a pergunta sem resposta) do mockup aprovado `docs/mockups/mensagens-sequencia-completa-celular-17-12.html` (Canal
dos Muses, raiz, 17/12; sha256 ae02455f…). O recorte vai do topo do `.main` (o "← Voltar") até ao fim do telefone: o
campo de escrever e, na tela 9, a nota de baixo. A barra de estado e o cabeçalho da Viva ficam de fora, porque são a
casca do menu único, que já tem a sua prova.

Diferenças em relação ao mockup tal como está:

- A letra é a Inter da casa (`src/app/fonts`), e não a letra do sistema do mockup.
- O telefone fica sem cantos nem sombra.

Saíram da imagem oficial do Playwright (`mcr.microsoft.com/playwright:v1.61.1-noble`), a mesma da prévia, pela t9732.
Na mesma imagem, a t9731 deu 0,243% na tela 7, 0,217% na tela 9 e 0,282% na tela 14 (tolerância de 0,5%).

`lado-a-lado-tela<n>.png`: à esquerda a captura do mockup, à direita o componente real no protótipo do laboratório
(`/laboratorio/prototipos/mensagens/<n>`), na mesma imagem.

Para gerar as capturas outra vez: no GitHub, Actions → "Linhas de base visuais" → Run workflow no ramo, com a opção
"Refazer só as capturas da fatia 2 das Mensagens". A t9732 tira-as e a t9731 corre logo contra elas. As imagens saem
no artefato `linhas-de-base-<run>` e no ramo `linhas-de-base-evidencia`. Copiam-se para esta pasta num commit.
