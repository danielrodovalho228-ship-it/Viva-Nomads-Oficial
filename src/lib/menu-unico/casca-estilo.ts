/*
  Seguimento da casca da Conta (ordem do coordenador, via Gerente, 16/12/2026): a casca do menu único — a faixa de cima,
  o painel e a barra de baixo — fiel aos mockups aprovados menus-laterais-celular.html e menus-laterais-desktop.html
  (ramo `mockups`, 139ae1d3), medida pela Pista 4 na varredura 7734995504 (SEQ-1 a SEQ-11, MU-1/4/5).

  Mesmo regime da Conta (lib/conta/visual-mockup.ts) e das telas 5 e 6 do check-in: as exceções à regra da casa (raios,
  espaços e tamanhos do mockup, o peso 800 e o #0B5136 do MU-7, as tintas do MU-9 e os tons da casca) ficam TODAS neste
  arquivo; as peças (components/menu-unico/pecas.tsx) e o sino (components/painel/sino-avisos.tsx) só as leem.

  Decisões do Gerente na mesma ronda (16/12):
  - MU-7 alargado à casca: o #0B5136 e o peso 800 no ≡, na aba atual e na marca do item atual do menu.
  - Regra 75 mantida: os rótulos da barra e o contador do sino ficam a 11 px (o mockup tem 10,5 e 9,5).
  - Ícones do painel: as cores e os tamanhos do mockup; os ícones cheios (MU-1) ficam abertos, por desenhar.
  - Nas telas da Conta nenhuma aba fica atual (o mockup marca o Início; aria-current diria que o Início é a página).
  - SEQ-5: as ligações da faixa do computador a 13 px #5D7280; a busca fica.
  - O logótipo é o oficial (E1484), não o "N" desenhado no mockup.
*/

/** De onde vêm os valores (para a trava de fidelidade e para quem conferir). */
export const MOCKUP_DA_CASCA = {
  ramo: "mockups",
  commit: "139ae1d3",
  arquivos: ["docs/mockups/menus-laterais-celular.html", "docs/mockups/menus-laterais-desktop.html"],
  varredura: "7734995504",
} as const;

/**
 * Os valores do mockup que a trava de fidelidade (t2530) mede na tela real, a 390 e a 1280. Cores em rgb() como o
 * navegador as devolve; tamanhos em px. O que difere do mockup por decisão está anotado.
 */
export const VALORES_DO_MOCKUP = {
  sino: { lado: 34, borda: "1.5px solid rgb(216, 226, 222)", fundo: "rgb(255, 255, 255)", traco: "rgb(23, 50, 63)" },
  contagem: { fundo: "rgb(194, 65, 12)", cor: "rgb(255, 255, 255)", peso: "800", tamanho: 11 /* regra 75; mockup 9,5 */ },
  foto: { lado: 34, fundo: "rgb(14, 124, 134)", cor: "rgb(255, 255, 255)", peso: "800", tamanho: 12.5 },
  menu: { lado: 38, raio: "10px", fundo: "rgb(11, 81, 54)", traco: "rgb(255, 255, 255)" },
  abaDaFaixa: { tamanho: 13, cor: "rgb(93, 114, 128)" },
  painel: { celular: 308, computador: 330, sombraCelular: "rgba(10, 40, 50, 0.25) -8px 0px 24px 0px", sombraComputador: "rgba(10, 40, 50, 0.18) -8px 0px 24px 0px" },
  item: { tamanho: 16.5, peso: "600", cor: "rgb(23, 50, 63)" },
  folha: { tamanho: 15.5, peso: "500", cor: "rgb(23, 50, 63)" },
  seta: { cor: "rgb(93, 114, 128)" },
  fechar: { cor: "rgb(10, 92, 99)" },
  cartao: { fundo: "rgb(242, 245, 244)", borda: "rgb(220, 229, 226)", raio: "14px", foto: 52, nome: { tamanho: 16.5, cor: "rgb(10, 92, 99)" }, ver: { tamanho: 13.5, cor: "rgb(23, 50, 63)" } },
  aba: { tamanho: 11 /* regra 75; mockup 10,5 */, cor: "rgb(93, 114, 128)", corAtual: "rgb(11, 81, 54)", pesoAtual: "800", icone: 21 },
  marcaDoAtual: { cor: "rgb(11, 81, 54)", peso: "800" },
} as const;

export const ESTILO_CASCA = {
  // SEQ-2: o sino é um círculo de 34 px, borda 1,5 #D8E2DE, fundo branco, o traço a tinta (17 px); a área de toque
  // continua a de 44 px do botão. O contador: #C2410C, branco, 800, a 11 px (regra 75).
  sinoCirculo: "relative grid size-[34px] place-items-center rounded-full border-[1.5px] border-sino-casca bg-white text-ink-fim",
  sinoIcone: "size-[17px]",
  sinoContagem: "absolute -right-[5px] -top-1 grid min-w-4 place-items-center rounded-full bg-aviso-casca px-[5px] text-[11px] font-botao-fim leading-4 text-white",
  // SEQ-3: a foto de 34 px (52 no cartão), #0E7C86, iniciais brancas a 800 (12,5 e 16 px).
  bolinha: "relative grid shrink-0 place-items-center rounded-full bg-teal-casca font-botao-fim text-white",
  bolinhaFaixa: "size-[34px] text-[12.5px]",
  bolinhaCartao: "size-[52px] text-base",
  // SEQ-4: o ≡ num quadrado de 38 px, raio 10, #0B5136, o traço branco (19 px).
  menuQuadrado: "grid size-[38px] place-items-center rounded-[10px] bg-forest-800 text-white",
  menuIcone: "size-[19px]",
  // SEQ-5: as ligações da faixa no computador, a 13 px #5D7280.
  abaDaFaixa: "text-[13px]",
  abaDaFaixaInativa: "border-transparent text-muted-fim hover:text-forest",
  // SEQ-7: o painel com 308 px (celular) e 330 px (computador), com a sombra do mockup e, no computador, a linha à esquerda.
  painel: "w-[308px] max-w-full shadow-[-8px_0_24px_rgba(10,40,50,0.25)] lg:w-[330px] lg:border-l lg:border-linha-casca lg:shadow-[-8px_0_24px_rgba(10,40,50,0.18)]",
  // SEQ-8: itens 16,5/600 e folhas 15,5/500 a tinta, os espaços do mockup (18 px de lado, 14 entre o ícone e o texto,
  // as folhas alinhadas com o texto a 56 px); setas e marcas de saída #5D7280.
  linha: "flex min-h-12 w-full items-center gap-[14px] px-[18px] py-[13px] text-left text-[16.5px] text-ink-fim",
  pesoLinha: "font-semibold",
  filho: "flex min-h-11 w-full items-center gap-[14px] px-[18px] py-[11px] text-left text-[15.5px] text-ink-fim",
  pesoFilho: "font-medium",
  iconeDaLinha: "h-6 w-6 shrink-0 text-ink-fim",
  seta: "h-5 w-5 shrink-0 text-muted-fim",
  descricao: "block text-sm font-normal text-muted-fim",
  versao: "text-ink-fim",
  // O peso mora à parte (pesoLinha, pesoFilho): o 800 do atual troca-o em vez de se somar, porque o tailwind-merge não
  // sabe que font-botao-fim é um peso e a ordem do CSS daria o 500 da folha.
  // O .on do mockup (#0B5136, 800) na linha ou folha da tela atual (MU-7 alargado à casca).
  marcaDoAtual: "font-botao-fim text-forest-800",
  // SEQ-9: o × de fechar a #0A5C63.
  fechar: "text-voltar-fim",
  // SEQ-10: o cartão do perfil, #F2F5F4 com borda #DCE5E2, raio 14; o nome a 16,5 #0A5C63; "Ver perfil" a 13,5.
  cartao: "mx-[14px] mb-2 flex min-h-11 shrink-0 items-center gap-3 rounded-[14px] border border-linha-casca bg-cartao-casca px-[14px] py-3 text-left",
  // §45/§46 (b): o nome não se corta (no mockup, o <b> parte em linhas, sem reticências).
  cartaoNome: "block break-words text-[16.5px] font-semibold text-voltar-fim",
  cartaoVer: "block text-[13.5px] text-ink-fim",
  cartaoSeta: "h-5 w-5 text-muted-fim",
  // SEQ-11: os rótulos da barra a #5D7280; a aba atual #0B5136 a 800; 11 px (regra 75) em todas as larguras; ícone de 21.
  aba: "text-muted-fim",
  abaAtual: "font-botao-fim text-forest-800",
  abaIcone: "size-[21px]",
  abaRotulo: "text-[11px]",
} as const;
