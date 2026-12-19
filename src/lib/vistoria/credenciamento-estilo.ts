/*
  E1372 — as medidas e cores do mockup do credenciamento (credenciamento-avaliador-mockup.html, aprovado pelo Daniel;
  ordem: a tela IDÊNTICA ao mockup), regra a regra do <style> do mockup, em classes. PURO.
  Como lib/conta/visual-mockup.ts, é o único sítio das exceções ao padrão da casa (Prompt 45) desta tela: o mockup
  aprovado vale sobre a regra (pesos 700/800, raios 12/14/18 px, espaços e tamanhos do mockup). A página e os desenhos
  só usam estas classes.
  A fonte da página continua a da casa (Inter); o resto é o do mockup. Trava: e1372-credenciamento-como-o-mockup.test.ts.
*/
export const EST = {
  /* h1 30 px (34 no computador), 800, 1.15; subtítulo 17 px (18 e até 560 px no computador), 1.55, tinta. */
  titulo: "text-[30px] font-extrabold leading-[1.15] tracking-[-0.01em] text-[#17323f] lg:text-[34px]",
  subtitulo: "mt-2 text-[17px] leading-[1.55] text-[#17323f] lg:max-w-[560px] lg:text-[18px]",
  /* A grelha: os blocos a 18 px uns dos outros; duas colunas no computador. */
  grade: "mt-[18px] grid items-start gap-[18px] lg:grid-cols-2",
  /* "Seus dados de parceiro": o h2 com margin-top 22 px. */
  dadosParceiro: "mt-[22px] grid min-w-0",
  condutaTitulo: "font-bold",
  /* .back: "← Voltar" verde-azulado, 16 px, 700, 14 px abaixo. O alvo de toque de 44 px (min-h-11) fica; a margem
     negativa põe o texto onde o mockup o tem (E1372 D6). */
  voltar: "-mt-2.5 mb-1 inline-flex min-h-11 items-center gap-1 text-[16px] font-bold text-[#0f766e] hover:underline",
  /* .hero */
  topo: "flex items-center gap-4 rounded-[18px] border border-[#d9e2e0] bg-[#eef3f2] px-[18px] py-4",
  topoDesenho: "h-[86px] w-[86px] shrink-0 lg:h-[104px] lg:w-[104px]",
  topoTitulo: "text-[18px] font-extrabold leading-[1.3] text-[#17323f] lg:text-[20px]",
  topoTexto: "mt-[3px] text-[15.5px] leading-[1.5] text-[#5b7183] lg:text-[16.5px]",
  /* .card, .card h2, .card-sub */
  cartao: "min-w-0 rounded-[18px] border border-[#d9e2e0] bg-white p-5",
  cartaoTitulo: "mb-1.5 text-[21px] font-extrabold text-[#17323f]",
  cartaoSub: "mb-3.5 text-[15.5px] leading-[1.5] text-[#5b7183]",
  /* .step, .step .icon, .step h3, .step p, .stepnum, .chip */
  passo: "flex items-start gap-3.5 border-t border-[#eef3f2] py-[13px] first:border-t-0 first:pt-1",
  passoIcone: "flex h-[52px] w-[52px] shrink-0 items-center justify-center rounded-[14px]",
  passoTitulo: "text-[17.5px] font-bold leading-[1.35] text-[#17323f]",
  passoApoio: "mt-0.5 text-[15px] leading-[1.5] text-[#5b7183]",
  passoNumero: "mr-2 inline-flex h-6 w-6 items-center justify-center rounded-full bg-[#0f766e] align-[-6px] text-[14px] font-extrabold text-white",
  passoChip: "mt-1.5 inline-block rounded-full border border-[#f0d9a8] bg-[#fdf3e0] px-2.5 py-[3px] text-[13.5px] font-bold text-[#8a5a12]",
  /* .pendency, h3, p, .btn (cheio no telemóvel, em linha no computador) */
  pendencia: "flex items-start gap-3.5 rounded-[18px] border-[1.5px] border-[#f2a93b] bg-[#fdf6e3] px-5 py-[18px]",
  pendenciaTitulo: "text-[18px] font-extrabold text-[#17323f]",
  pendenciaTexto: "mt-[3px] text-[15.5px] leading-[1.55] text-[#17323f]",
  /* .btn do mockup, com o ÚNICO desvio decidido pelo Gerente (09/12/2026): secundário da casa (contorno), porque o
     primário da tela é o envio. Do mockup fica o lugar: cheio no telemóvel, em linha no computador. */
  botaoPendencia: "mt-3 w-full lg:w-auto",
  /* .req, .req .check, .req p, .note */
  requisito: "flex items-start gap-3 py-[9px]",
  requisitoMarca: "mt-[1px] flex h-[26px] w-[26px] shrink-0 items-center justify-center rounded-full bg-[#e5f4e9]",
  requisitoTexto: "text-[16.5px] leading-[1.5] text-[#17323f]",
  nota: "mt-3 rounded-[12px] bg-[#eef3f2] px-3.5 py-3 text-[15px] leading-[1.55] text-[#17323f]",
  /* .field-label, .field, .info-line */
  rotulo: "mb-2 mt-4 block text-[16px] font-bold text-[#17323f]",
  campo: "w-full rounded-[14px] border-[1.5px] border-[#d9e2e0] bg-white px-4 py-[15px] text-[17px] text-[#17323f]",
  linhaInfo: "mt-3.5 flex items-start gap-2.5",
  linhaInfoIcone: "mt-[1px] shrink-0",
  linhaInfoTexto: "text-[15px] leading-[1.55] text-[#5b7183]",
  /* E1486 peça 4: o medalhão dos passos da candidatura em análise (feito ou em curso: cheio; por vir: contorno). */
  medalhaoCandidatura: "inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#0f766e] text-[14px] font-extrabold text-white",
  medalhaoCandidaturaPorVir: "inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-2 border-[#d9e2e0] text-[14px] font-extrabold text-[#5b7183]",
} as const;
