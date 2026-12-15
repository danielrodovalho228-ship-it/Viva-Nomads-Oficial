# Check-in, tela 5 (Contestação): as capturas de referência

`tela5-390.png` e `tela5-1280.png` são a tela 5 do mockup `checkin-checkout-completo` (ramo `mockups`, commit
65c75e6b9, `docs/mockups/checkin-checkout-completo-{celular,desktop}.html`), recortada na área do conteúdo:

- 390: o `.main` do telefone (390 de largura), do topo até ao rodapé "Depois de confirmar…" mais os 20 px de margem.
- 1280: o `.wrap` da página de 1120, do topo até ao fim do cartão mais os 30 px de margem.

Diferenças em relação ao mockup tal como está no ramo:

- A letra é a Inter da casa (`src/app/fonts`), e não a letra do sistema do mockup.
- As fotos do Unsplash saem trocadas por um fundo liso. Na conta essas zonas ficam tapadas.

Para gerar as capturas outra vez:

```bash
node scripts/capturas-checkin-tela5.cjs <pasta com celular.html e desktop.html> src/app/fonts docs/capturas/checkin-tela5
```

A prova é a t2475: a rota do laboratório `/laboratorio/prototipos/checkin/5`, que usa o componente real, comparada com estas
capturas, com tolerância de 0,5%.
