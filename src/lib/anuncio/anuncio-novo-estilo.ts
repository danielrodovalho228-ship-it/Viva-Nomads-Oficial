/*
  Página nova do anúncio — as medidas do mockup pagina-anuncio-ube003-completa-*-17-12 (ramo mockups 61b432542), regra a
  regra do <style> do mockup. PURO. Como tela5-estilo.ts e tela6-estilo.ts, é o único sítio das exceções ao padrão da
  casa (Prompt 45) desta página. A fonte é a da casa (Inter). Prova: as capturas lado a lado no laboratório (fatia de
  fidelidade) e pagina-nova.test.ts.
*/
export const EA = {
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
} as const;
