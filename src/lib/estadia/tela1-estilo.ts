/*
  §29, fatia 1 — "A sua chegada": as medidas da tela 1 do mockup checkin-checkout-completo que as telas 5 e 6 não
  tinham (as duas colunas do computador, os botões de contorno Waze e Google Maps lado a lado), regra a regra do <style>
  do mockup. O resto (a moldura, o voltar, o título, o contexto, a secção, o texto, a nota e o botão) é o EST da tela 5
  e o E6 da tela 6, que têm as mesmas regras no mockup. PURO. Único sítio das exceções ao padrão da casa (Prompt 45)
  desta tela; a fonte é a da casa (Inter). Prova: t2495 (fidelidade) e chegada-tela.test.ts.
*/
export const E1 = {
  /* .two: no computador, os dois cartões lado a lado (gap 22). */
  duas: "lg:grid lg:grid-cols-2 lg:gap-[22px]",
  /* .card: no celular, fundo branco com a sombra (14 px de margem); no computador, a borda (16 px). */
  cartao:
    "mt-[14px] rounded-[16px] bg-white p-[16px] shadow-[0_2px_10px_rgba(20,50,40,.06)] lg:mt-[16px] lg:border lg:border-[#e4eae6] lg:p-[20px] lg:shadow-none",
  /* .sec com o margin-top de 14 px do "Ao chegar". */
  secaoSeguinte: "mt-[14px]",
  /* .btns: os dois botões lado a lado (9 px no celular, 10 px no computador). */
  botoes: "mt-[12px] flex gap-[9px] lg:gap-[10px]",
  /* .btns .cta.o: contorno verde; 15 px, 13 px de folga no celular; 16 px, 15/30 no computador. */
  botao:
    "block flex-1 rounded-[14px] border-[1.6px] border-[#0b5136] bg-white p-[13px] text-center text-[15px] font-[800] leading-[normal] text-[#0b5136] lg:px-[30px] lg:py-[15px] lg:text-[16px]",
  /* O símbolo do botão: 19 px de altura, -4 px na linha, 7 px até ao texto. */
  simbolo: "mr-[7px] inline-block h-[19px] w-[19px] align-[-4px]",
  /* O <b> do mockup (bolder sobre 400 = 700); o globals.css da casa põe o <b> a 600. */
  forte: "font-[700]",
  /* O texto do proprietário pode ter quebras de linha. */
  textoLivre: "whitespace-pre-line",
} as const;
