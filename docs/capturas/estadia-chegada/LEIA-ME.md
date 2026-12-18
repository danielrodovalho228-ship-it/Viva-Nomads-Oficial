# §29, fatia 1 (A sua chegada): as capturas de referência

`chegada-390.png` e `chegada-1280.png` são a tela 1 do mockup `checkin-checkout-completo` (ramo `mockups`, commit
65c75e6b9, `docs/mockups/checkin-checkout-completo-{celular,desktop}.html`), recortada na área do conteúdo:

- 390: o `.main` do telefone (390 de largura), do topo até ao botão "Ir para a vistoria de entrada" mais os 20 px de margem.
- 1280: o `.wrap` da página de 1120, do topo até ao botão mais os 30 px de margem.

O passo 9 do `fluxo-estadia-completo-celular.html` é a mesma tela (só celular); a referência é a do check-in, que tem as
duas larguras.

Diferenças em relação ao mockup tal como está no ramo:

- A letra é a Inter da casa (`src/app/fonts`), e não a letra do sistema do mockup.
- Dados (na t2540 essas zonas ficam tapadas): o contexto leva o do ensaio ("… · Entrada em 10/12, a partir das 14:00", a
  hora como no resto da estadia) e o "Como entrar" leva o texto que o proprietário escreveria. O mockup promete "O código
  chega aqui no dia da entrada e muda a cada estadia", que a casa não garante (as instruções saem 7 dias antes).
- Regras decididas, que ganham ao mockup (o texto da casa entra na referência):
  - a nota do endereço é a 1.ª frase da A21 ("… depois que o contrato é assinado pelas duas partes"), não "depois do aceite";
  - o "Ao chegar" diz "registra" (português do Brasil), não "regista".
- No celular, o cartão do imóvel (foto, bairro, datas e "R$ 4.100/mês, tudo incluído") sai, como na tela 6. Fica para
  depois (ver a PR, Dúvidas).

Para gerar as capturas: no GitHub, Actions → "Linhas de base visuais" → Run workflow no ramo, com a opção "Refazer só as
capturas da chegada da estadia". A t2541 tira-as na imagem oficial do Playwright, a mesma da prévia, e a t2540 corre logo
contra elas. As imagens saem no artefato `linhas-de-base-<run>` e no ramo `linhas-de-base-evidencia`, e copiam-se para
esta pasta num commit. Não se geram na máquina de quem constrói.

A prova é a t2540: a rota do laboratório `/laboratorio/prototipos/checkin/1`, que usa o componente real com os dados de
`src/lib/estadia/tela1-ensaio.ts`, comparada com estas capturas, com tolerância de 0,5%.

As capturas desta pasta saíram da corrida 50204329066 do laboratório (commit 6f82bd3b, ramo
`claude/brave-hypatia-m5bcwo`): 390 × 667 e 1120 × 415. Na mesma corrida a t2540 passou a 390 e a 1280.

`lado-a-lado-390.png` e `lado-a-lado-1280.png` são só para quem revê: à esquerda (ou em cima) a captura do mockup, à
direita (ou em baixo) o protótipo. O protótipo foi tirado fora da imagem oficial, por isso a letra pode render um pouco
diferente; a prova é a t2540 na imagem oficial.
