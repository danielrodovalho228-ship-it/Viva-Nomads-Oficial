/*
  §29, fatia 2 — as medidas e cores da conversa das telas 7, 9 e 14 do mockup mensagens-sequencia-completa-celular-17-12
  (aprovado; fidelidade de 0,5% a 390), regra a regra do <style> do mockup, em classes. PURO.
  Mesmo regime de lista-v29-estilo.ts: é o único sítio das exceções ao padrão da casa destas telas (pesos 700/800, raios
  de 6/14/16 px, a sombra do cartão, os espaços e tamanhos do mockup). A fonte continua a da casa (Inter).
  Regras da casa por cima do mockup:
  - o alvo de toque de 44 px do "Voltar" e do botão de enviar (desenham-se do tamanho do mockup; a área de toque cresce por
    fora, num ::before invisível);
  - "line-height: normal" do mockup escreve-se leading-[normal], porque o preflight põe 1.5.
  Prova: t9731 (fidelidade) e conversa-v29.test.ts.
*/

export const EST_CONVERSA = {
  /* .ph: o fundo do telefone; a cor do texto do body. */
  moldura: "flex flex-col bg-[#f6f7f6] text-[#1c2b26] leading-[normal]",
  /* .main com padding-bottom:8px (inline nas telas 7, 9 e 14) */
  topo: "px-[16px] pb-[8px] pt-[16px]",
  /* .back */
  voltar:
    "relative block w-fit text-[14.5px] font-[700] leading-[18px] text-[#177245] before:absolute before:-inset-x-[8px] before:-inset-y-[14px] before:content-['']",
  /* A linha do "← Voltar" fica com 18 px fixos: a seta não está na Inter e a fonte de recurso mudava a altura normal da
     linha de um ambiente para outro (o mockup na imagem do laboratório mede 18). */
  voltarCaixa: "mb-[10px] leading-[18px]",
  /* .ttl com font-size:19px (inline) */
  titulo: "pb-0 text-[19px] font-[800] leading-[1.2] tracking-[normal]",
  /* .ctx */
  contexto: "mt-[5px] text-[14px] leading-[1.45] text-[#40534b]",
  /* .pill */
  pilula:
    "mt-[10px] inline-block rounded-full border-[1.6px] border-dashed border-[#9db3a8] px-[12px] py-[5px] text-[12.5px] font-[700] text-[#33523f]",
  /* .pin, .pin .lab (com o margin-top e a altura de linha de .pin p), .pin b, .pin p */
  pino: "mt-[14px] rounded-[16px] border-[1.6px] border-solid border-[#0b5136] bg-white px-[16px] py-[14px]",
  pinoRotulo: "mt-[3px] text-[12px] font-[800] uppercase leading-[1.5] tracking-[.5px] text-[#0b5136]",
  pinoLinha: "mt-[4px] block text-[15.5px] font-[700]",
  pinoTexto: "mt-[3px] text-[13.5px] leading-[1.5] text-[#40534b]",
  /* .cta.o com o style inline da tela 7 */
  pinoAcao: "mt-[12px] block rounded-[14px] border-[1.6px] border-solid border-[#0b5136] bg-white p-[12px] text-center text-[15px] font-[800] text-[#0b5136]",
  /* .thread */
  fio: "flex-1 px-[16px] pb-[4px] pt-[6px]",
  /* .bub, .bub.them, .bub.me, .bub .bt */
  bolha: "mt-[10px] max-w-[78%] rounded-[16px] px-[13px] py-[10px] text-[14px] leading-[1.5]",
  bolhaDele: "border border-solid border-[#e4eae6] bg-white rounded-bl-[6px]",
  bolhaMinha: "ml-auto bg-[#0b5136] text-white rounded-br-[6px]",
  bolhaHora: "mt-[5px] block text-right text-[10.5px] opacity-[.65]",
  /* .sys e .sys span */
  linha: "mb-[4px] mt-[14px] text-center",
  linhaTexto: "inline-block rounded-full bg-[#e8edea] px-[12px] py-[5px] text-[11.5px] font-[700] leading-[1.45] text-[#5c6f66]",
  /* .card com margin:14px 0 4px (inline), .sec, .txt */
  cartao: "mb-[4px] mt-[14px] rounded-[16px] bg-white p-[16px] shadow-[0_2px_10px_rgba(20,50,40,.06)]",
  cartaoTitulo: "mb-[8px] text-[16.5px] font-[800]",
  cartaoTexto: "text-[14px] leading-[1.55] text-[#33523f]",
  /* .cta e .cta.o */
  acao: "mt-[14px] block rounded-[14px] bg-[#0b5136] p-[15px] text-center text-[16.5px] font-[800] text-white",
  acaoSecundaria: "mt-[14px] block rounded-[14px] border-[1.6px] border-solid border-[#0b5136] bg-white p-[15px] text-center text-[16.5px] font-[800] text-[#0b5136]",
  /* .composer, .box, .snd, .snd.off */
  compositor: "flex items-center gap-[9px] border-t border-solid border-[#e4eae6] bg-white px-[12px] pb-[14px] pt-[10px]",
  /* A caixa desenha-se com os 41 px do mockup. O campo dentro segue a regra da casa (16 px nos campos do celular, contra o
     zoom do iOS, globals.css) e é desenhado a 87,5%: 16 × 0,875 = os 14 px do mockup, sem baixar o tamanho real. */
  caixa:
    "flex h-[41px] min-w-0 flex-1 items-center overflow-hidden rounded-full border border-solid border-[#cfd9d3] bg-[#f6f7f6] px-[15px]",
  campo:
    "block w-[114.2857%] min-w-[114.2857%] origin-left scale-[.875] bg-transparent p-0 text-[16px] leading-[normal] text-[#122019] outline-none placeholder:text-[#8aa094] disabled:opacity-100",
  enviar: "relative flex h-[42px] w-[42px] flex-none items-center justify-center rounded-full bg-[#0b5136] before:absolute before:-inset-[1px] before:content-[''] disabled:bg-[#b9c6bf]",
  /* .note com padding:0 16px 14px (inline) */
  nota: "mt-[10px] px-[16px] pb-[14px] text-center text-[12.5px] leading-[1.5] text-[#6b7d74]",
} as const;
