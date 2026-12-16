/*
  Check-in, tela 5 (Contestação) — as medidas e cores da tela 5 do mockup checkin-checkout-completo (aprovado; ordem do
  Gerente de 15/12/2026: fiel ao mockup, fidelidade de 0,5% a 390 e 1280), regra a regra do <style> do mockup, em
  classes. PURO.
  Como lib/conta/visual-mockup.ts e lib/vistoria/credenciamento-estilo.ts, é o único sítio das exceções ao padrão da
  casa (Prompt 45) desta tela: o mockup aprovado vale sobre a regra (pesos 700/800, raios 10/12/14/16 px, a sombra do
  cartão, os espaços e tamanhos do mockup). O componente da contestação, a lista para conferir e a moldura do protótipo
  só usam estas classes. A fonte continua a da casa (Inter).
  Duas regras da casa ficam por cima do mockup:
  - o campo do motivo a 16 px no celular (globals.css, contra o zoom do iPhone);
  - "line-height: normal" do mockup escreve-se leading-[normal], porque o preflight põe 1.5.
  Prova: t2475 (fidelidade) e conferencia-item-a-item-tela5.test.ts.
*/
const APOIO = "text-[#6b7d74]";

export const EST = {
  /* .main do celular (fundo #f6f7f6, 16/16/20) e .wrap do computador (página branca de 1120, 22/26/30). */
  moldura: "bg-[#f6f7f6] px-[16px] pb-[20px] pt-[16px] lg:mx-auto lg:max-w-[1120px] lg:bg-white lg:px-[26px] lg:pb-[30px] lg:pt-[22px]",
  /* O fundo à volta da página do mockup do computador (body: #dfe5e1, 26/14). */
  fundo: "min-h-screen bg-[#f6f7f6] lg:bg-[#dfe5e1] lg:px-[14px] lg:pt-[26px]",
  raiz: "text-[#1c2b26]",
  /* .back */
  voltar: "mb-[10px] block text-[14.5px] font-[700] leading-[18px] text-[#177245]",
  /* .ttl (23 px, 1.2; 24 px no computador). O h1 da casa tem respiro e tracking: aqui não. */
  titulo: "pb-0 tracking-[normal] text-[23px] font-[800] leading-[1.2] lg:text-[24px] lg:leading-[29px]",
  /* .ctx */
  contexto: "mt-[5px] text-[14px] leading-[1.45] text-[#40534b] lg:text-[14.5px] lg:leading-[normal]",
  /* No computador o .card envolve também o botão e o rodapé; no celular fecha antes do botão. */
  cartaoComputador: "lg:mt-[16px] lg:rounded-[16px] lg:border lg:border-[#e4eae6] lg:p-[20px]",
  cartaoCelular: "mt-[14px] rounded-[16px] bg-white p-[16px] shadow-[0_2px_10px_rgba(20,50,40,.06)] lg:mt-0 lg:rounded-none lg:bg-transparent lg:p-0 lg:shadow-none",
  /* .card (o mesmo nos dois tamanhos), para a lista para conferir. */
  cartao: "rounded-[16px] bg-white p-[16px] shadow-[0_2px_10px_rgba(20,50,40,.06)] lg:border lg:border-[#e4eae6] lg:p-[20px] lg:shadow-none",
  /* .sec */
  secao: "mb-[8px] pb-0 tracking-[normal] text-[16.5px] font-[800] leading-[20px]",
  secaoMotivo: "mb-[8px] mt-[14px] block text-[16.5px] font-[800] leading-[20px] lg:mt-[16px]",
  /* .txt */
  texto: "text-[14px] leading-[1.55] text-[#33523f] lg:text-[14.5px]",
  /* .fotos, .foto .im, .foto p */
  fotos: "mt-[10px] flex gap-[9px] lg:mt-[12px] lg:gap-[12px]",
  foto: "block h-[96px] w-full rounded-[10px] object-cover lg:h-[170px]",
  semFoto: `grid h-[96px] place-items-center rounded-[10px] bg-[#eef2ef] px-2 text-center text-[12px] leading-[normal] ${APOIO} lg:h-[170px]`,
  rotuloFoto: `mt-[4px] text-center text-[12px] leading-[normal] ${APOIO} lg:mt-[5px] lg:text-[12.5px]`,
  /* .field */
  campo:
    "block h-[62px] min-h-[62px] w-full resize-none rounded-[12px] border border-[#cfd9d3] bg-white px-[13px] py-[12px] text-[14px] leading-[normal] text-[#1c2b26] outline-none placeholder:text-[#8aa094] focus:border-[#0b5136] lg:h-[64px] lg:min-h-[64px] lg:text-[14.5px]",
  /* A câmara da foto opcional de quem contesta (não está no mockup; fica no canto do campo). */
  anexar: "absolute bottom-2 right-2 grid h-[30px] w-[30px] place-items-center rounded-full text-[#0b5136] hover:bg-[#eef2ef]",
  fotoEscolhida: `mt-[6px] text-[12.5px] leading-[1.5] ${APOIO}`,
  /* .no (com o margin-top de 10 px do mockup) */
  notaViva: `mt-[10px] text-[12.5px] leading-[1.5] ${APOIO}`,
  erro: "mt-[10px] text-[14px] font-semibold text-red-700",
  /* .cta (bloco de 17 px no celular; inline-block de 16 px, 15/30, no computador) */
  enviar:
    "mt-[14px] block w-full rounded-[14px] bg-[#0b5136] p-[16px] text-center text-[17px] font-[800] leading-[normal] text-white disabled:opacity-60 lg:mt-[16px] lg:inline-block lg:w-auto lg:px-[30px] lg:py-[15px] lg:text-[16px]",
  /* .note */
  rodape: `mt-[10px] text-center text-[12.5px] leading-[1.5] ${APOIO} lg:text-left lg:leading-[normal]`,
  /* A lista para conferir (o resto da tela 5, na mesma linguagem do mockup). */
  lista: "grid gap-[14px] text-[#1c2b26]",
  miniatura: "h-16 w-16 shrink-0 rounded-[10px] object-cover",
  miniaturaResposta: "mt-2 h-16 w-16 rounded-[10px] object-cover",
  selo: "rounded-full border px-2 py-[2px] font-semibold",
} as const;
