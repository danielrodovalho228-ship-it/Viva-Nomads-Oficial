/*
  Check-in, tela 6 (Acerto de saída) — as medidas da tela 6 do mockup checkin-checkout-completo que a tela 5 não tinha
  (o selo, as duas colunas do computador, o cartão com a margem, as linhas da conta), regra a regra do <style> do mockup.
  O resto (a moldura, o voltar, o título, o contexto, a secção, o texto, o botão e o rodapé) é o EST da tela 5, que tem as
  mesmas regras no mockup. PURO. Como tela5-estilo.ts, é o único sítio das exceções ao padrão da casa (Prompt 45) desta
  tela. A fonte é a da casa (Inter). Prova: t2487 (fidelidade) e acerto-de-saida.test.ts.
*/
const PILULA = "mt-[10px] inline-block rounded-full border-[1.6px] border-dashed px-[12px] py-[5px] text-[12.5px] font-[700] leading-[normal]";

export const E6 = {
  /* .pill, com as cores do estado: a vistoria aceita usa o verde do mockup; os outros estados, as cores da .pill. */
  seloAceito: `${PILULA} border-[#177245] text-[#177245]`,
  selo: `${PILULA} border-[#9db3a8] text-[#33523f]`,
  /* .two: duas colunas só no computador. */
  duas: "lg:grid lg:grid-cols-2 lg:gap-[22px]",
  /* .card: no celular, fundo branco com a sombra (14 px de margem); no computador, a borda (16 px). */
  cartao:
    "mt-[14px] rounded-[16px] bg-white p-[16px] shadow-[0_2px_10px_rgba(20,50,40,.06)] lg:mt-[16px] lg:border lg:border-[#e4eae6] lg:p-[20px] lg:shadow-none",
  /* .rule (a última do cartão sem a linha de baixo) e o <b> dela. */
  linha: "flex justify-between gap-[12px] border-b border-[#edf1ee] py-[9px] text-[14.5px] leading-[normal]",
  linhaFinal: "flex justify-between gap-[12px] py-[9px] text-[14.5px] leading-[normal]",
  forte: "font-[700]",
  /* .no */
  nota: "mt-[6px] text-[12.5px] leading-[1.5] text-[#6b7d74]",
  /* .sec com o margin-top de 14 px do "Termo de devolução" */
  secaoSeguinte: "mt-[14px]",
  /* O "Ver o termo (PDF) ›": .txt em verde e negrito, 6 px no computador e 8 px no celular. */
  verTermo: "mt-[8px] block text-[14px] font-[700] leading-[1.55] text-[#177245] lg:mt-[6px] lg:text-[14.5px]",
} as const;
