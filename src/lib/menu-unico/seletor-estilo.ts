/*
  E1487, emenda variante A (decisão do Daniel de 15/12; ordem do Gerente: "o mockup A como lei"): os estilos do seletor de
  modo, tirados do bloco `.modo` de docs/mockups/troca-modo-morador-proprietario.html. O mockup aprovado vale sobre a
  regra da casa (o mesmo regime das telas da Conta, lib/conta/visual-mockup.ts, e do credenciamento,
  lib/vistoria/credenciamento-estilo.ts): as exceções à guarda de estilo (estilo-padrao.test.ts) ficam TODAS neste
  ficheiro, e a trava de píxeis t2512 confere o desenho (0,5% a 390 e a 1280).
*/
export const EST_SELETOR = {
  // .modo: margem 14px 0 4px, raio 16, enchimento 10/10/11; borda de 1,5 px transparente (o tracejado é marca do mockup).
  bloco: "relative mx-4 mb-1 mt-[14px] shrink-0 rounded-2xl border-[1.5px] border-transparent px-[10px] pb-[11px] pt-[10px]",
  // .lbl: 11 px, peso 600 (a trava da casa, globals.css, só tem 400 e 600: o font-extrabold desenha a 600 —
  // SM-1, coordenador 15/12), espaçamento 0,8 px, caixa alta, margem 0 2px 8px.
  rotulo: "mx-[2px] mb-2 text-[11px] font-extrabold uppercase leading-[normal] tracking-[0.8px] text-[#5d7280]",
  // .seg: a pílula de 46 px.
  pilula: "relative flex h-[46px] rounded-full border border-[#dce5e2] bg-[#eef4f2] p-1",
  // .thumb: 36 px, verde-escuro, sombra 0 3px 8px; desliza só com o movimento permitido.
  polegar: "absolute left-1 top-1 h-9 rounded-full bg-[#0b5136] shadow-[0_3px_8px_rgba(11,81,54,0.35)] motion-safe:transition-transform",
  // .seg button: 13,5 px, peso 600 (o font-extrabold desenha a 600 pela trava da casa, como o rótulo), intervalo 6 px.
  opcao: "relative z-[2] flex flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-full text-[13.5px] font-extrabold",
  // O convite da conta sem imóvel (o mockup não o desenha): duas linhas de 11,8 px (o tamanho da .hint), centradas na
  // metade livre. Sem enchimento lateral: com ele a célula fica 8 px mais larga que a do "Morador" e o texto descentra.
  anunciar: "relative z-[2] flex min-w-0 flex-1 flex-col items-center justify-center whitespace-nowrap rounded-full text-center text-[11.8px] font-extrabold leading-[1.15]",
  // .hint: 11,8 px, linha 1,45, margem 8px 2px 0; quebra equilibrada (text-wrap: pretty — SM-5, coordenador 15/12).
  dica: "mx-[2px] mt-2 text-[11.8px] leading-[1.45] text-[#5d7280] [text-wrap:pretty]",
  // E1487-A (o trio, ponto 3): o ponto do papel inativo — o verde do ponto de não lido do sino, no canto do botão (como
  // um distintivo), para o nome do papel ficar centrado.
  ponto: "absolute right-2.5 top-[2px] h-2 w-2 rounded-full bg-forest",
  // A nota do que aguarda: a letra da linha de apoio, na cor da tinta, com o mesmo ponto à frente da primeira linha.
  nota: "mx-[2px] mt-1 flex items-start gap-1.5 text-[11.8px] font-semibold leading-[1.45] text-ink",
  pontoDaNota: "mt-[5px] h-2 w-2 shrink-0 rounded-full bg-forest",
  // §44 regra 4: conta com um papel só, sem pílula — a porta do cadastro sozinha, na mesma moldura de 46 px da pílula.
  anunciarSozinho: "flex h-[46px] items-center justify-center rounded-full border border-[#dce5e2] bg-[#eef4f2] px-4 text-[13.5px] font-extrabold text-[#0b5136]",
  // Item 31 (prova ao vivo de 18/12): com TRÊS células (a conta parceira), a pílula compacta — uma grelha com as colunas
  // pela largura de cada nome (lib/menu-unico/pilula-do-seletor.ts), o polegar posto pela mesma conta (desliza em left e
  // width), os nomes sem ícone e o ponto no canto de cima, fora do nome.
  pilulaCompacta: "relative grid h-[46px] rounded-full border border-[#dce5e2] bg-[#eef4f2] p-1",
  polegarCompacto: "absolute top-1 h-9 rounded-full bg-[#0b5136] shadow-[0_3px_8px_rgba(11,81,54,0.35)] motion-safe:transition-[left,width]",
  opcaoCompacta: "relative z-[2] flex min-w-0 items-center justify-center whitespace-nowrap rounded-full text-[13.5px] font-extrabold",
  pontoCompacto: "absolute right-1 top-px h-2 w-2 rounded-full bg-forest",
  ativa: "text-white",
  outra: "text-[#5d7280]",
} as const;
