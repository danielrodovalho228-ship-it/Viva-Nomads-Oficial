/*
  §30 (18/12) — as classes da lista nova dos Pedidos, copiadas do mockup e1422-meus-pedidos.html de 17/12 (lei a 0,5%,
  a 390 e a 1280). Mesmo regime das telas 5 e 6 e da página nova do anúncio: as exceções à guarda de estilo da casa ficam
  todas neste arquivo (estilo-padrao.test.ts isenta só este).
*/
export const E = {
  // .main / .sec2 / .count / .cta / .note
  tela: "mx-auto w-full max-w-[390px]",
  titulo: "mb-1.5 mt-0.5 text-[21px] font-extrabold text-[#122019]",
  contagem: "mb-3.5 text-[13.5px] leading-normal text-[#5c6f66]",
  novo: "mb-4 block rounded-[14px] bg-[#0b5136] px-3.5 py-[15px] text-center text-base font-extrabold text-white",
  limite: "mb-4 rounded-[14px] bg-[#eef4f0] px-3.5 py-3 text-center text-[13.5px] text-[#23424e]",
  nota: "mt-3.5 text-center text-[12.5px] leading-[1.55] text-[#6b7d74]",
  // .pcard / .pimg / .pbody
  cartao: "mb-3.5 overflow-hidden rounded-2xl bg-white shadow-[0_4px_16px_rgba(20,50,40,.12)]",
  foto: "h-[118px] bg-cover bg-center",
  fotoFechado: "opacity-85 grayscale-[.45]",
  corpo: "px-4 pb-4 pt-3.5",
  renovarAviso: "mb-3 flex flex-wrap items-center justify-between gap-2 rounded-[10px] bg-amber-50 px-3 py-2 text-[13px] text-amber-900",
  // .prow / .ptitle / .pill
  linhaTitulo: "flex items-start gap-2.5",
  tituloCartao: "flex-1 text-[17px] font-extrabold leading-[1.3] text-[#122019]",
  pilula: "flex-none whitespace-nowrap rounded-full px-2.5 py-1 text-[11px] font-extrabold",
  pilulaAberto: "bg-[#e2f2e6] text-[#177245]",
  pilulaRespostas: "bg-[#e3ecfb] text-[#1b5fc1]",
  pilulaPausado: "bg-amber-50 text-amber-800",
  pilulaFechado: "bg-[#e9edeb] text-[#5d7280]",
  // .pmeta / .psum
  meta: "mt-2 text-[13.5px] leading-[1.6] text-[#33525f]",
  metaForte: "text-[#1c2b26]",
  resumo: "mt-[11px] rounded-[10px] bg-[#eef4f0] px-[11px] py-[9px] text-[13px] leading-[1.55] text-[#23424e]",
  resumoForte: "text-[#0b5136]",
  // .pacts / .btn / .btn.ghost / .btn.ghost.wide
  acoes: "mt-[13px] flex gap-2",
  botao: "flex-1 rounded-[12px] bg-[#0b5136] px-1.5 py-[11px] text-center text-[13.5px] font-bold text-white disabled:opacity-60",
  botaoFantasmaLargo: "flex-1 rounded-[12px] border border-[#cfdcd4] bg-white px-1.5 py-[11px] text-center text-[13.5px] font-bold text-[#33523f] disabled:opacity-60",
  botaoFantasma: "flex-none rounded-[12px] border border-[#cfdcd4] bg-white px-3.5 py-[11px] text-center text-[13.5px] font-bold text-[#33523f] disabled:opacity-60",
  // Confirmação de encerrar e respostas (regras da casa que o mockup não desenha).
  encerrarCaixa: "mt-3 rounded-xl border border-line bg-white p-3 text-sm",
  encerrarBotao: "rounded-[12px] bg-red-700 px-3.5 py-2 text-[13.5px] font-bold text-white disabled:opacity-60",
  respostas: "mt-3 space-y-3",
  resposta: "rounded-xl border border-line p-3 text-sm",
  respostaEstado: "rounded-full bg-surface-2 px-2 py-0.5 text-xs font-semibold text-muted",
  respostaAcoes: "mt-2 flex flex-wrap items-center gap-2",
} as const;
