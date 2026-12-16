# Check-in, tela 6 (Acerto de saída): as capturas de referência

`tela6-390.png` e `tela6-1280.png` são a tela 6 do mockup `checkin-checkout-completo` (ramo `mockups`, commit
65c75e6b9, `docs/mockups/checkin-checkout-completo-{celular,desktop}.html`), recortada na área do conteúdo:

- 390: o `.main` do telefone (390 de largura), do topo até ao rodapé "Estadia encerrada · …" mais os 20 px de margem.
- 1280: o `.wrap` da página de 1120, do topo até ao rodapé mais os 30 px de margem.

Diferenças em relação ao mockup tal como está no ramo. São dados e não forma, e na t2487 essas zonas ficam tapadas:

- A letra é a Inter da casa (`src/app/fonts`), e não a letra do sistema do mockup.
- A linha do contrato leva o número real do contrato do ensaio (`VN-CT-…`). O mockup usa `VN-2611-0087`, um formato que não
  existe na casa.
- A frase da devolução leva o que fica gravado no ensaio: quem confirma a devolução é o morador, e o dono devolve direto ao
  morador. O mockup diz "Confirmada pelo Paulo. O valor volta ao meio de pagamento da caução.", e nenhuma das duas coisas
  acontece na casa.
- No celular, o cartão do imóvel (foto, bairro, datas e "R$ 4.100/mês, tudo incluído") sai. Fica para depois (ver a PR,
  Dúvidas).

Para gerar as capturas: no GitHub, Actions → "Linhas de base visuais" → Run workflow no ramo, com a opção "Refazer só as
capturas da tela 6 do check-in". A t2488 tira-as na imagem oficial do Playwright, a mesma da prévia, e a t2487 corre logo
contra elas. As imagens saem no artefato `linhas-de-base-<run>` e no ramo `linhas-de-base-evidencia`, e copiam-se para esta
pasta num commit. Não se geram na máquina de quem constrói.

A prova é a t2487: a rota do laboratório `/laboratorio/prototipos/checkin/6`, que usa o componente real com os dados de
`src/lib/estadia/tela6-ensaio.ts`, comparada com estas capturas, com tolerância de 0,5%.

As capturas desta pasta saíram da corrida 49642680924 do laboratório (commit 46af5ba0, ramo
`claude/checkin-tela6-acerto`): 390 × 770 e 1120 × 506. Na mesma corrida a t2487 passou a 390 e a 1280.
