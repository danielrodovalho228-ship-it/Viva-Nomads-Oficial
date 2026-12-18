/*
  §29, fatia 1 — as medidas e cores das telas 1, 2 e 8 do mockup mensagens-sequencia-completa-celular-17-12.html
  (aprovado; fidelidade de 0,5% a 390), regra a regra do <style> do mockup, em classes. PURO.
  Como lib/estadia/tela5-estilo.ts, é o único sítio das exceções ao padrão da casa desta tela: o mockup aprovado vale
  sobre a regra (pesos 700/800, raios de 12/14/16 px, a sombra do cartão, os espaços e tamanhos do mockup). A fonte
  continua a da casa (Inter).
  Regras da casa por cima do mockup:
  - o alvo de toque de 44 px dos filtros (a pílula desenha-se do tamanho do mockup; a área de toque cresce por fora, num
    ::before invisível);
  - "line-height: normal" do mockup escreve-se leading-[normal], porque o preflight põe 1.5.
  Prova: t9729 (fidelidade) e lista-v29.test.ts.
*/
const APOIO = "text-[#6b7d74]";

export const EST_LISTA = {
  /* .main do celular: fundo #f6f7f6, 16/16/20. */
  moldura: "bg-[#f6f7f6] px-[16px] pb-[20px] pt-[16px] text-[#1c2b26]",
  /* .ttl */
  titulo: "pb-0 tracking-[normal] text-[22px] font-[800] leading-[1.2] text-[#1c2b26]",
  /* .chips e .chips span (.on) */
  filtros: "mt-[12px] flex gap-[8px]",
  filtro:
    "relative rounded-full border-[1.6px] border-solid border-[#cfd9d3] bg-white px-[13px] py-[7px] text-[13px] font-[700] leading-[normal] text-[#33523f] before:absolute before:inset-x-0 before:-inset-y-[6px] before:content-['']",
  filtroAtivo: "border-[#1c2b26] bg-[#1c2b26] text-white",
  /* .conv */
  conversa:
    "mt-[12px] flex w-full items-start gap-[12px] rounded-[16px] bg-white px-[14px] py-[13px] text-left shadow-[0_2px_10px_rgba(20,50,40,.06)]",
  /* .thumb */
  capa: "flex h-[52px] w-[52px] flex-none items-center justify-center overflow-hidden rounded-[12px]",
  capaFoto: "h-full w-full object-cover",
  /* .who2 e .nm */
  corpo: "min-w-0 flex-1 leading-[normal]",
  /* o <p> da linha do nome tem a letra do body do mockup (16 px, normal): é ela que dá a altura da linha */
  linhaNome: "flex items-baseline gap-[8px] text-[16px] leading-[normal]",
  nome: "text-[15px] font-[700]",
  /* .tag (q, pd, es) — o margin-left de 6 px soma-se ao gap de 8 */
  etiqueta: "ml-[6px] inline-block rounded-full px-[8px] py-[2px] text-[10.5px] font-[800]",
  etiquetaTom: {
    pergunta: "bg-[#fdf3e0] text-[#8a6410]",
    pedido: "bg-[#e8eef7] text-[#1b5fc1]",
    estadia: "bg-[#e2f2e6] text-[#177245]",
    suporte: "bg-[#e2f2e6] text-[#177245]",
  },
  /* .tm */
  hora: `ml-auto whitespace-nowrap text-[11.5px] ${APOIO}`,
  /* .hs */
  imovel: `mt-[1px] text-[12.5px] ${APOIO}`,
  /* .lm (.un) */
  ultima: "mt-[3px] text-[13.5px] leading-[1.4] text-[#33523f]",
  ultimaNaoLida: "font-[700] text-[#122019]",
  /* .bdg */
  naoLidas:
    "mt-[2px] flex h-[20px] min-w-[20px] flex-none items-center justify-center rounded-full bg-[#c0392b] px-[6px] text-[11px] font-[800] leading-[normal] text-white",
  /* .note */
  nota: `mt-[10px] text-center text-[12.5px] leading-[1.5] ${APOIO}`,
  /* .empty, .il, b e p */
  vazio: "px-[16px] pb-[8px] pt-[26px] text-center",
  vazioDesenho: "mx-auto flex h-[140px] w-[190px] items-center justify-center rounded-[16px] bg-[linear-gradient(150deg,#dcefe2,#bcd9e8)]",
  vazioTitulo: "mt-[16px] block pb-0 tracking-[normal] text-[17px] font-[700] leading-[normal]",
  vazioTexto: "mt-[6px] text-[14px] leading-[1.55] text-[#40534b]",
  /* .cta */
  botao: "mt-[14px] block rounded-[14px] bg-[#0b5136] p-[15px] text-center text-[16.5px] font-[800] leading-[normal] text-white",
} as const;

/*
  §29, computador (fatia d1) — a coluna da esquerda (.side) do mockup mensagens-sequencia-completa-desktop-17-12.html
  (aprovado; fidelidade de 0,5% a 1280), regra a regra do <style> dele. As mesmas chaves do celular, para o componente
  escolher um ou outro; mais conversaAberta (.conv.sel). O vazio (tela 2) não tem desenho no computador: usa o do
  celular dentro desta coluna. Prova: t9733 e lista-conversas-v29.render.test.ts.
*/
export const EST_LISTA_COMPUTADOR = {
  ...EST_LISTA,
  /* .side: 360, branca, borda à direita, 18/16 */
  moldura: "w-[360px] flex-none border-r border-solid border-r-[#e4eae6] bg-white px-[16px] py-[18px] text-[#1c2b26]",
  /* .ttl (sem line-height no computador: normal) */
  titulo: "pb-0 tracking-[normal] text-[22px] font-[800] leading-[normal] text-[#1c2b26]",
  /* .chips e .chips span (sem fundo próprio) */
  filtros: "mt-[12px] flex flex-wrap gap-[8px]",
  filtro:
    "relative rounded-full border-[1.6px] border-solid border-[#cfd9d3] px-[12px] py-[6px] text-[12.5px] font-[700] leading-[normal] text-[#33523f] before:absolute before:inset-x-0 before:-inset-y-[6px] before:content-['']",
  /* .conv e .conv.sel */
  conversa: "mt-[10px] flex w-full cursor-pointer items-start gap-[11px] rounded-[14px] p-[12px] text-left",
  conversaAberta: "border-[1.6px] border-solid border-[#0b5136] bg-[#eef6f1]",
  /* .thumb */
  capa: "flex h-[48px] w-[48px] flex-none items-center justify-center overflow-hidden rounded-[11px]",
  /* .nm e .nm b */
  linhaNome: "flex items-baseline gap-[7px] text-[16px] leading-[normal]",
  nome: "text-[14.5px] font-[700]",
  /* .tag (sem margem nem alinhamento próprios no computador) */
  etiqueta: "inline-block rounded-full px-[8px] py-[2px] text-[10px] font-[800]",
  /* .tm, .hs, .lm */
  hora: `ml-auto whitespace-nowrap text-[11px] ${APOIO}`,
  imovel: `mt-[1px] text-[12px] ${APOIO}`,
  ultima: "mt-[3px] text-[13px] leading-[1.4] text-[#33523f]",
  /* .bdg (sem a margem de cima do celular) */
  naoLidas:
    "flex h-[20px] min-w-[20px] flex-none items-center justify-center rounded-full bg-[#c0392b] px-[6px] text-[11px] font-[800] leading-[normal] text-white",
} as const;

/** O tamanho do ícone das capas sem foto: 26 no celular, 24 no computador (o svg de cada mockup). */
export const ICONE_DA_CAPA = { celular: 26, computador: 24 } as const;

/** Os fundos das capas sem foto (o .thumb do mockup), pela ordem da lista. */
export const FUNDOS_DA_CAPA = [
  "linear-gradient(140deg,#7ba05b,#4a6741)",
  "linear-gradient(140deg,#5b84a0,#3d5a74)",
  "linear-gradient(140deg,#a08d5b,#74643d)",
] as const;
