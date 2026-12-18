/*
  Página nova do anúncio — as medidas do mockup pagina-anuncio-ube003-completa-*-17-12 (ramo mockups 61b432542), regra a
  regra do <style> do mockup. PURO. Como tela5-estilo.ts e tela6-estilo.ts, é o único sítio das exceções ao padrão da
  casa (Prompt 45) desta página. A fonte é a da casa (Inter). Prova: as capturas lado a lado no laboratório (fatia de
  fidelidade) e pagina-nova.test.ts.
*/
export const EA = {
  /* Fatia 4, o quadro do protótipo de laboratório (/laboratorio/prototipos/anuncio/[largura]) na moldura do mockup:
     a 390, o .scr do telefone (#f4f7f8) alargado para 390 pelo script da referência; a 1280, o .page de 1120 (branco,
     raio 18) sobre o fundo do body do mockup do computador. */
  prototipoFundo390: "min-h-screen bg-[#f4f7f8]",
  prototipo390: "mx-auto w-[390px] bg-[#f4f7f8]",
  prototipoFundo1280: "min-h-screen bg-[#e8edef] pt-[26px]",
  prototipo1280: "mx-auto w-[1120px] overflow-hidden rounded-[18px] bg-white",
  /* .wrap */
  moldura: "mx-auto max-w-[1120px] px-[16px] pb-[30px] pt-[22px] text-[#173a3d] md:px-[26px]",
  /* .ttl */
  titulo: "text-[22px] font-[800] leading-[1.25] md:text-[25px]",
  /* .meta */
  meta: "mt-[6px] text-[14.5px] text-[#33545a]",
  fatos: "text-[14.5px] text-[#33545a]",
  /* .gal: margin-top 16px */
  galeria: "mt-[16px]",
  /* .cols */
  colunas: "mt-[24px] grid gap-[34px] md:grid-cols-[1fr_360px]",
  /* .card */
  cartao: "mb-[16px] rounded-[14px] border border-[#e0e9ec] p-[18px]",
  /* .sec */
  secao: "mb-[8px] text-[16.5px] font-[800]",
  /* .txt */
  texto: "text-[14.5px] leading-[1.55] text-[#33545a]",
  textoSeguinte: "mt-[6px] text-[14.5px] leading-[1.55] text-[#33545a]",
  /* .no */
  nota: "mt-[6px] text-[12.5px] leading-[1.5] text-[#5d7280]",
  /* .price + .sticky */
  preco: "rounded-[14px] border-[1.5px] border-[#0e7c86] p-[20px] shadow-[0_8px_24px_rgba(10,50,60,.10)] md:sticky md:top-[18px]",
  /* .cta: margin-top 16px */
  cta: "mt-[16px] w-full",
  /* Fatia 3: as medidas das peças que ficam para a fatia de fidelidade (4), regra a regra do mockup. */
  /* .sub2 (computador) */
  subtitulo: "mb-[2px] mt-[12px] text-[12px] font-[800] uppercase tracking-[.06em] text-[#0e7c86]",
  /* .rule */
  linha: "flex justify-between gap-[14px] border-b border-[#eef3f5] py-[9px] text-[14.5px] last:border-b-0",
  /* .acc */
  acordeao: "border-b border-[#eef3f5] py-[11px] text-[14.5px] font-[700] last:border-b-0",
  /* .chip */
  chip: "rounded-full border border-[#d7e4e7] bg-[#eef4f2] px-[11px] py-[5px] text-[12.5px] text-[#33545a]",
  /* .stars */
  estrelas: "text-[14px] text-[#b8860b]",
  /* .qbtn */
  pergunta: "mt-[14px] block rounded-[12px] border-[1.5px] border-[#0e7c86] p-[12px] text-center text-[14.5px] font-[800] text-[#0a5c63]",
  /* .simc */
  outro: "overflow-hidden rounded-[12px] border border-[#e0e9ec]",
  /* .bb (celular) */
  barra: "sticky bottom-0 z-30 flex items-center gap-[12px] border-t border-[#e0e9ec] bg-white px-[14px] pb-[18px] pt-[12px] md:hidden",
  /* .bp */
  barraPreco: "text-[16px] font-[800] leading-[1.2]",
  /* .go */
  barraBotao: "ml-auto whitespace-nowrap rounded-full bg-[#0e7c86] px-[18px] py-[13px] text-[14.5px] font-[800] text-white",
} as const;
