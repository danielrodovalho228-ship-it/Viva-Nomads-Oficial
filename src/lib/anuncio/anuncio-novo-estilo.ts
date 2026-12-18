/*
  Página nova do anúncio — as medidas do mockup pagina-anuncio-ube003-completa-*-17-12 (ramo mockups 61b432542), regra a
  regra do <style> do mockup. PURO. Como tela5-estilo.ts e tela6-estilo.ts, é o único sítio das exceções ao padrão da
  casa (Prompt 45) desta página. A fonte é a da casa (Inter). Prova: as capturas lado a lado no laboratório (fatia de
  fidelidade) e pagina-nova.test.ts.
*/
export const EA = {
  /* Fatia 4, o quadro do protótipo de laboratório (/laboratorio/prototipos/anuncio/[largura]) na moldura do mockup:
     a 390, o .scr do telefone (#f4f7f8) alargado para 390 pelo script da referência; a 1280, o .page de 1120 (branco,
     raio 18) sobre o fundo do body do mockup do computador. */
  prototipoFundo390: "min-h-screen bg-[#f4f7f8]",
  /* Grupo 6: por baixo do conteúdo, a altura da barra fixa (medida pela própria barra) e 18 px, para a barra ficar a 28 px
     do último cartão, como no .scr do mockup, onde a .bb vem depois do conteúdo. O ecrã da t9612 é o quadro + 40 px e a
     barra fica acima das abas (61 px): 28 = 30 (moldura) + 1 + 18 + 40 − 61. Só o quadro do lab; a página não muda. */
  prototipo390: "mx-auto w-[390px] bg-[#f4f7f8] pb-[calc(var(--altura-barra-fixa,9.5rem)+18px)]",
  prototipoFundo1280: "min-h-screen bg-[#e8edef] pt-[26px]",
  prototipo1280: "mx-auto w-[1120px] overflow-hidden rounded-[18px] bg-white",
  /* .wrap */
  /* .wrap; a 390, o recuo dos cartões do celular (margin 0 14px) */
  moldura: "mx-auto max-w-[1120px] px-[14px] pb-[30px] pt-[22px] text-[#173a3d] md:px-[26px]",
  /* Grupo 1 da fidelidade (topo da 390). A 390 a ordem do mockup é faixa, galeria, cabeça (título, nota, factos, pílulas,
     custos e resposta); a 1280 fica faixa, cabeça, galeria. A ordem no HTML é a da 1280 (o título antes das fotos);
     a 390 a galeria e a faixa sobem por `order`. */
  topo: "flex flex-col",
  /* .banner do celular (margin 12px 14px 0) e do computador (margin-bottom 16px) */
  faixa:
    "order-[-2] rounded-[12px] border border-[#f0ddae] bg-[#fdf3e0] px-[14px] py-[10px] text-[12.5px] font-[600] leading-[1.45] text-[#7a5b12] md:order-none md:mb-[16px] md:rounded-[10px] md:border-[#ecd9a8] md:py-[9px] md:text-[13px] md:font-[400] md:leading-[normal]",
  /* .ttl do celular (padding 14px 14px 0, de ponta a ponta); a 1280, o título e as linhas sem caixa */
  cabeca: "-mx-[14px] px-[14px] pt-[14px] leading-[normal] md:mx-0 md:px-0 md:pt-0",
  /* h2 do celular (20px) e .ttl do computador (25px) */
  titulo: "text-[20px] font-[800] leading-[1.25] md:text-[25px]",
  /* .pline do celular (a primeira com margin-top 7px); .meta do computador */
  meta: "mt-[7px] text-[13.5px] text-[#3d5563] md:mt-[6px] md:text-[14.5px] md:text-[#33545a]",
  fatos: "mt-[3px] text-[13.5px] text-[#3d5563] md:mt-0 md:text-[14.5px] md:text-[#33545a]",
  /* .pill do celular (margin 8px 6px 0); .pills e .pill do computador */
  pilulas: "md:mt-[10px] md:flex md:gap-[8px]",
  pilula: "mr-[6px] mt-[8px] inline-block rounded-full bg-[#e2f2f4] px-[10px] py-[4px] text-[11.5px] font-[800] text-[#0a5c63] md:m-0 md:px-[12px] md:py-[6px] md:text-[12.5px]",
  pilulaVerde: "mr-[6px] mt-[8px] inline-block rounded-full bg-[#e7f4ec] px-[10px] py-[4px] text-[11.5px] font-[800] text-[#14532d] md:m-0 md:px-[12px] md:py-[6px] md:text-[12.5px]",
  /* Os custos na cabeça, só no celular (a 1280 estão na caixa do preço): .rule, .price, .pline, .no e .resp */
  custos: "md:hidden",
  custoLinha: "flex justify-between gap-[12px] border-b border-[#eef3f4] py-[7px] text-[14px]",
  custoRotulo: "text-[#5d7280]",
  custoValor: "text-right font-[700]",
  custoPreco: "mt-[6px] text-[23px] font-[800]",
  custoPrecoRotulo: "text-[14px] font-[600] text-[#5d7280]",
  custoTotal: "mt-[3px] text-[13.5px] text-[#3d5563]",
  custoTotalValor: "font-[700] text-[#17323f]",
  custoNota: "pt-[9px] text-[13px] text-[#5d7280]",
  custoNotaFinal: "pt-[6px] text-[13px] text-[#5d7280]",
  resposta: "mt-[10px] flex items-center gap-[8px] text-[13.5px] font-[700] text-[#0a5c63]",
  respostaIcone: "h-[19px] w-[19px] shrink-0 text-[#0e7c86]",
  /* .gal do celular: de ponta a ponta, 230 de altura, 12 abaixo da faixa; o indicador .cnt. A galeria é peça
     partilhada com a página de hoje (e as suas travas): ajusta-se por fora, sem lhe mexer. A 1280, margin-top 16px. */
  galeria:
    "order-[-1] -mx-[14px] mt-[12px] md:order-none md:mx-0 md:mt-[16px] [&_[data-testid=galeria-celular]]:mx-0 [&_[data-testid=galeria-celular]]:mt-0 [&_[data-testid=galeria-celular]>div:first-child>div]:aspect-auto [&_[data-testid=galeria-celular]>div:first-child>div]:h-[230px] [&_[data-testid=galeria-indicador]]:bottom-[12px] [&_[data-testid=galeria-indicador]]:right-[12px] [&_[data-testid=galeria-indicador]]:bg-[rgba(11,15,18,.72)] [&_[data-testid=galeria-indicador]]:px-[10px] [&_[data-testid=galeria-indicador]]:py-[3px] [&_[data-testid=galeria-indicador]]:text-[11.5px] [&_[data-testid=galeria-indicador]]:font-[700] [&_[data-testid=galeria-indicador]]:leading-[normal]",
  /* A caixa do preço: a 390 os custos estão na cabeça, como no mockup, e o pedido na barra de baixo. */
  precoColuna: "hidden md:block",
  /* .cols */
  colunas: "mt-[12px] md:mt-[24px] grid gap-[34px] md:grid-cols-[1fr_360px]",
  /* .card */
  /* Grupo 2: a 390 é o .card do celular (branco, canto 18, margem interna 15, sombra, 12 entre cartões, linha normal);
     a partir de md, o .card do computador, como antes. */
  cartao:
    "mb-[12px] rounded-[18px] border border-[#e0e9ec] bg-white p-[15px] leading-[normal] shadow-[0_2px_8px_rgba(23,50,63,.05)] md:mb-[16px] md:rounded-[14px] md:p-[18px] md:leading-[inherit] md:shadow-none",
  /* .sec */
  /* Grupo 2: a 390, o .sec do celular é linha normal, sem o respiro nem o aperto de letras da base dos h2 (globals.css). */
  secao: "mb-[8px] text-[16.5px] font-[800] max-md:pb-0 max-md:leading-[normal] max-md:tracking-normal",
  /* .txt */
  texto: "text-[14px] leading-[1.55] text-[#3d5563] md:text-[14.5px] md:text-[#33545a]",
  textoSeguinte: "mt-[6px] text-[14px] leading-[1.55] text-[#3d5563] md:text-[14.5px] md:text-[#33545a]",
  /* .no */
  /* .no: a 390 o do celular (13 px, 9 px por cima, linha normal); a partir de md, o do computador */
  nota: "pt-[9px] text-[13px] leading-[normal] text-[#5d7280] md:mt-[6px] md:pt-0 md:text-[12.5px] md:leading-[1.5]",
  /* Grupo 2: as linhas .inc dos Destaques a 390 (a lista é partilhada com a página de hoje: ajusta-se por fora). */
  destaquesLista:
    "max-md:[&_[data-testid=destaques-imovel]]:gap-0 max-md:[&_[data-testid=destaques-imovel]>li]:items-center max-md:[&_[data-testid=destaques-imovel]>li]:gap-[11px] max-md:[&_[data-testid=destaques-imovel]>li]:border-b max-md:[&_[data-testid=destaques-imovel]>li]:border-[#eef3f4] max-md:[&_[data-testid=destaques-imovel]>li]:py-[8px] max-md:[&_[data-testid=destaques-imovel]>li:last-child]:border-b-0",
  /* Grupo 3: «Ver o caminho para morar» a 390 como o cartão do mockup: o resumo é o .sec (sem marcador nem sublinhado) e
     os passos o .txt, 6 px entre eles; o <details> partilhado ajusta-se por fora. A partir de md, como antes. */
  caminho:
    "max-md:[&_[data-testid=caminho-reserva]]:mb-0 max-md:[&_[data-testid=caminho-reserva]]:rounded-none max-md:[&_[data-testid=caminho-reserva]]:border-0 max-md:[&_[data-testid=caminho-reserva]]:bg-transparent max-md:[&_[data-testid=caminho-reserva]]:px-0 max-md:[&_[data-testid=caminho-reserva]]:text-[14px] max-md:[&_summary]:list-none max-md:[&_summary::-webkit-details-marker]:hidden max-md:[&_summary]:mb-[8px] max-md:[&_summary]:min-h-0 max-md:[&_summary]:py-0 max-md:[&_summary]:text-[16.5px] max-md:[&_summary]:font-[800] max-md:[&_summary]:leading-[normal] max-md:[&_summary]:text-[#17323f] max-md:[&_summary]:no-underline max-md:[&_ol]:space-y-[6px] max-md:[&_li]:text-[14px] max-md:[&_li]:leading-[1.55] max-md:[&_li]:text-[#3d5563] max-md:[&_li]:marker:font-[700]",
  /* Grupo 4, os três cartões partilhados com a página de hoje, ajustados por fora e só no celular: o título é o .sec, o
     «Tem», o «Não tem» e o «Espaços de trabalho na região» o .sub2, as linhas o .inc (8 px, traço #eef3f4) e as regras o
     .rule (rótulo à esquerda, valor a negrito à direita, sem ícone). A partir de md, como antes. */
  incluso:
    "max-md:[&_h2]:mb-[8px] max-md:[&_h2]:pb-0 max-md:[&_h2]:text-[16.5px] max-md:[&_h2]:font-[800] max-md:[&_h2]:leading-[normal] max-md:[&_h2]:tracking-normal max-md:[&_h2]:text-[#17323f] max-md:[&_h3]:pb-0 max-md:[&_h3]:text-[14px] max-md:[&_h3]:font-[800] max-md:[&_h3]:leading-[normal] max-md:[&_h3]:tracking-normal max-md:[&_h3]:text-[#0a5c63] max-md:[&_[data-testid=comodidades]>div]:mt-[12px] max-md:[&_[data-testid=comodidades]>div]:gap-0 max-md:[&_[data-testid=comodidades-principais]]:mt-0 max-md:[&_[data-testid=comodidades-principais]]:grid-cols-1 max-md:[&_[data-testid=comodidades-principais]]:gap-0 max-md:[&_[data-testid=comodidades-principais]>li]:gap-[11px] max-md:[&_[data-testid=comodidades-principais]>li]:border-b max-md:[&_[data-testid=comodidades-principais]>li]:border-[#eef3f4] max-md:[&_[data-testid=comodidades-principais]>li]:py-[8px] max-md:[&_[data-testid=comodidades-principais]>li]:text-[14px] max-md:[&_[data-testid=comodidades-principais]>li]:font-[600] max-md:[&_[data-testid=comodidades-principais]>li]:text-[#17323f] max-md:[&_[data-testid=comodidades-principais]]:mt-[4px] max-md:[&_[data-testid=comodidades-nao-tem]]:rounded-none max-md:[&_[data-testid=comodidades-nao-tem]]:bg-transparent max-md:[&_[data-testid=comodidades-nao-tem]]:p-0 max-md:[&_[data-testid=comodidades-nao-tem]>h3]:mt-[12px] max-md:[&_[data-testid=comodidades-nao-tem-itens]]:mt-[4px] max-md:[&_[data-testid=comodidades-nao-tem-itens]]:text-[14px] max-md:[&_[data-testid=comodidades-nao-tem-itens]]:text-[#3d5563] max-md:[&_[data-testid=comodidades-nao-tem]>p]:mt-0 max-md:[&_[data-testid=comodidades-nao-tem]>p]:pt-[9px] max-md:[&_[data-testid=comodidades-nao-tem]>p]:text-[13px] max-md:[&_[data-testid=comodidades-nao-tem]>p]:leading-[normal] max-md:[&_[data-testid=comodidades-nao-tem]>p]:text-[#5d7280]",
  trabalho:
    "max-md:[&_h2]:mb-[8px] max-md:[&_h2]:pb-0 max-md:[&_h2]:text-[16.5px] max-md:[&_h2]:font-[800] max-md:[&_h2]:leading-[normal] max-md:[&_h2]:tracking-normal max-md:[&_h2]:text-[#17323f] max-md:[&_h3]:pb-0 max-md:[&_h3]:text-[14px] max-md:[&_h3]:font-[800] max-md:[&_h3]:leading-[normal] max-md:[&_h3]:tracking-normal max-md:[&_h3]:text-[#0a5c63] max-md:[&_[data-testid=internet-imovel]]:mt-0 max-md:[&_[data-testid=internet-imovel]]:items-center max-md:[&_[data-testid=internet-imovel]]:gap-[11px] max-md:[&_[data-testid=internet-imovel]]:rounded-none max-md:[&_[data-testid=internet-imovel]]:border-0 max-md:[&_[data-testid=internet-imovel]]:border-b max-md:[&_[data-testid=internet-imovel]]:border-[#eef3f4] max-md:[&_[data-testid=internet-imovel]]:bg-transparent max-md:[&_[data-testid=internet-imovel]]:px-0 max-md:[&_[data-testid=internet-imovel]]:py-[8px] max-md:[&_[data-testid=internet-imovel]]:text-[14px] max-md:[&_[data-testid=internet-imovel]]:font-[600] max-md:[&_[data-testid=trabalho-itens]]:mt-0 max-md:[&_[data-testid=trabalho-itens]]:grid-cols-1 max-md:[&_[data-testid=trabalho-itens]]:gap-0 max-md:[&_[data-testid=trabalho-itens]>li]:gap-[11px] max-md:[&_[data-testid=trabalho-itens]>li]:border-b max-md:[&_[data-testid=trabalho-itens]>li]:border-[#eef3f4] max-md:[&_[data-testid=trabalho-itens]>li]:py-[8px] max-md:[&_[data-testid=trabalho-itens]>li]:text-[14px] max-md:[&_[data-testid=trabalho-itens]>li]:font-[600] max-md:[&_[data-testid=trabalho-itens]>li]:text-[#17323f] max-md:[&_[data-testid=trabalho-regiao]]:mt-[12px]",
  regras:
    "max-md:[&_h2]:mb-[8px] max-md:[&_h2]:pb-0 max-md:[&_h2]:text-[16.5px] max-md:[&_h2]:font-[800] max-md:[&_h2]:leading-[normal] max-md:[&_h2]:tracking-normal max-md:[&_h2]:text-[#17323f] max-md:[&_[data-testid=regras-casa-lista]]:mt-0 max-md:[&_[data-testid=regras-casa-lista]]:gap-0 max-md:[&_[data-testid=regras-casa-lista]_svg]:hidden max-md:[&_[data-testid=regras-casa-lista]>li]:border-b max-md:[&_[data-testid=regras-casa-lista]>li]:border-[#eef3f4] max-md:[&_[data-testid=regras-casa-lista]>li]:py-[7px] max-md:[&_[data-testid=regras-casa-lista]>li>span]:flex max-md:[&_[data-testid=regras-casa-lista]>li>span]:w-full max-md:[&_[data-testid=regras-casa-lista]>li>span]:justify-between max-md:[&_[data-testid=regras-casa-lista]>li>span]:gap-[12px] max-md:[&_[data-testid=regras-casa-lista]>li>span>span]:text-[14px] max-md:[&_[data-testid=regras-casa-lista]>li>span>span:first-child]:text-[#5d7280] max-md:[&_[data-testid=regras-casa-lista]>li>span>span:last-child]:font-[700] max-md:[&_[data-testid=regras-casa-lista]>li>span>span:last-child]:text-[#17323f]",
  /* Grupo 5: o Bom saber a 390 é o .acc do mockup (título 14,5/700, a frase-resumo 12,5/500 por baixo, 11 px por cima e
     por baixo, traço #eef3f4); a Privacidade, o título .sec sem ícone e as linhas .inc. A partir de md, como antes. */
  bomSaber:
    "max-md:[&_h2]:mb-[8px] max-md:[&_h2]:pb-0 max-md:[&_h2]:text-[16.5px] max-md:[&_h2]:font-[800] max-md:[&_h2]:leading-[normal] max-md:[&_h2]:tracking-normal max-md:[&_h2]:text-[#17323f] max-md:[&_section>ul]:divide-[#eef3f4] max-md:[&_section>ul]:border-b max-md:[&_section>ul]:border-[#eef3f4] max-md:[&_button]:min-h-0 max-md:[&_button]:gap-[10px] max-md:[&_button]:py-[11px] max-md:[&_button>span>span:first-child]:text-[14.5px] max-md:[&_button>span>span:first-child]:font-[700] max-md:[&_button>span>span:first-child]:leading-[normal] max-md:[&_button>span>span:first-child]:text-[#17323f] max-md:[&_button_small]:mt-[1px] max-md:[&_button_small]:text-[12.5px] max-md:[&_button_small]:font-[500] max-md:[&_button_small]:leading-[normal] max-md:[&_button_small]:text-[#5d7280] max-md:[&_button>span>span+span]:mt-[1px] max-md:[&_button>span>span+span]:text-[12.5px] max-md:[&_button>span>span+span]:font-[500] max-md:[&_button>span>span+span]:leading-[normal] max-md:[&_button>span>span+span]:text-[#5d7280]",
  privacidade:
    "max-md:[&_h2]:mb-[8px] max-md:[&_h2]:pb-0 max-md:[&_h2]:text-[16.5px] max-md:[&_h2]:font-[800] max-md:[&_h2]:leading-[normal] max-md:[&_h2]:tracking-normal max-md:[&_h2]:text-[#17323f] max-md:[&_h2_svg]:hidden max-md:[&_ul]:mt-0 max-md:[&_ul]:space-y-0 max-md:[&_li]:items-center max-md:[&_li]:gap-[11px] max-md:[&_li]:border-b max-md:[&_li]:border-[#eef3f4] max-md:[&_li]:py-[8px] max-md:[&_li]:text-[14px] max-md:[&_li]:font-[600] max-md:[&_li]:text-[#17323f] max-md:[&_li>svg]:mt-0 max-md:[&_li>svg]:h-[21px] max-md:[&_li>svg]:w-[21px]",
  /* Grupo 2: o MapaZona (E1454) na Localização, só no celular: o svg a 8 px, canto 10, em linha como o do mockup (o espaço
     da linha fica por baixo); a legenda é o .no com 6 px. */
  mapa: "md:hidden [&_[data-testid=mapa-zona]]:mt-[8px] [&_[data-testid=mapa-zona]_svg]:inline [&_[data-testid=mapa-zona]_svg]:align-baseline [&_[data-testid=mapa-zona]_svg]:rounded-[10px] [&_[data-testid=mapa-zona-legenda]]:mt-[6px] [&_[data-testid=mapa-zona-legenda]]:pt-[9px] [&_[data-testid=mapa-zona-legenda]]:text-[13px] [&_[data-testid=mapa-zona-legenda]]:leading-[normal] [&_[data-testid=mapa-zona-legenda]]:text-[#5d7280]",
  /* Grupo 6, as quatro peças partilhadas com a página de hoje, ajustadas por fora e só no celular. Avaliações: o título é
     o .sec (com a média), cada avaliação uma linha (sem caixa nem iniciais, traço #eef3f4), o texto o .txt e a resposta
     logo por baixo, sem fundo. Proprietário: o título é o .sec, a frase o .txt e «Ver perfil completo» o link .no (9 px
     por cima, 13,5/800, #0a5c63), com a altura de toque do botão. Outros imóveis: a secção é o .card, com o .sec. A barra:
     o .bb (traço #e0e9ec, 12/14/18) com o preço a 16/800. A partir de md, como antes. */
  avaliacoes:
    "max-md:[&_h2]:mb-[8px] max-md:[&_h2]:pb-0 max-md:[&_h2]:text-[16.5px] max-md:[&_h2]:font-[800] max-md:[&_h2]:leading-[normal] max-md:[&_h2]:tracking-normal max-md:[&_h2]:text-[#17323f] max-md:[&_h2>span]:text-[16.5px] max-md:[&_h2>span]:font-[800] max-md:[&_[data-testid=avaliacao-exemplo]]:rounded-none max-md:[&_[data-testid=avaliacao-exemplo]]:border-0 max-md:[&_[data-testid=avaliacao-exemplo]]:border-b max-md:[&_[data-testid=avaliacao-exemplo]]:border-[#eef3f4] max-md:[&_[data-testid=avaliacao-exemplo]]:px-0 max-md:[&_[data-testid=avaliacao-exemplo]]:py-[10px] max-md:[&_[data-testid=avaliacao-exemplo]>div:first-child>span:first-child]:hidden max-md:[&_[data-testid=avaliacao-texto]]:leading-[1.55] max-md:[&_[data-testid=avaliacao-texto]]:text-[#3d5563] max-md:[&_[data-testid=avaliacao-resposta]]:mt-[6px] max-md:[&_[data-testid=avaliacao-resposta]]:rounded-none max-md:[&_[data-testid=avaliacao-resposta]]:bg-transparent max-md:[&_[data-testid=avaliacao-resposta]]:p-0",
  proprietario:
    "max-md:[&_h2]:mb-[8px] max-md:[&_h2]:pb-0 max-md:[&_h2]:text-[16.5px] max-md:[&_h2]:font-[800] max-md:[&_h2]:leading-[normal] max-md:[&_h2]:tracking-normal max-md:[&_h2]:text-[#17323f] max-md:[&_[data-testid=proprietario-bio]]:leading-[1.55] max-md:[&_[data-testid=proprietario-bio]]:text-[#3d5563] max-md:[&_[data-testid=proprietario-botoes]]:mt-[9px] max-md:[&_[data-testid=proprietario-perfil]]:justify-start max-md:[&_[data-testid=proprietario-perfil]]:border-0 max-md:[&_[data-testid=proprietario-perfil]]:bg-transparent max-md:[&_[data-testid=proprietario-perfil]]:px-0 max-md:[&_[data-testid=proprietario-perfil]]:text-[13.5px] max-md:[&_[data-testid=proprietario-perfil]]:font-[800] max-md:[&_[data-testid=proprietario-perfil]]:text-[#0a5c63]",
  outros:
    "max-md:[&>section]:mt-0 max-md:[&>section]:rounded-[18px] max-md:[&>section]:border max-md:[&>section]:border-[#e0e9ec] max-md:[&>section]:bg-white max-md:[&>section]:p-[15px] max-md:[&>section]:shadow-[0_2px_8px_rgba(23,50,63,.05)] max-md:[&>section>h2]:mb-[8px] max-md:[&>section>h2]:pb-0 max-md:[&>section>h2]:text-[16.5px] max-md:[&>section>h2]:font-[800] max-md:[&>section>h2]:leading-[normal] max-md:[&>section>h2]:tracking-normal max-md:[&>section>h2]:text-[#17323f] max-md:[&>section>h2+div]:mt-0",
  barraCelular:
    "max-md:[&_[data-testid=barra-fixa-imovel]]:border-[#e0e9ec] max-md:[&_[data-testid=barra-fixa-imovel]]:px-[14px] max-md:[&_[data-testid=barra-fixa-imovel]]:pb-[18px] max-md:[&_[data-testid=barra-fixa-imovel]]:pt-[12px] max-md:[&_[data-testid=barra-preco-mes]]:text-[16px] max-md:[&_[data-testid=barra-preco-mes]]:font-[800]",
  /* .price + .sticky */
  preco: "rounded-[14px] border-[1.5px] border-[#0e7c86] p-[20px] shadow-[0_8px_24px_rgba(10,50,60,.10)] md:sticky md:top-[18px]",
  /* .cta: margin-top 16px */
  cta: "mt-[16px] w-full",
  /* Fatia 3: as medidas das peças que ficam para a fatia de fidelidade (4), regra a regra do mockup. */
  /* .sub2 (computador) */
  subtitulo: "mb-[2px] mt-[12px] text-[12px] font-[800] uppercase tracking-[.06em] text-[#0e7c86]",
  /* .rule */
  linha: "flex justify-between gap-[14px] border-b border-[#eef3f5] py-[9px] text-[14.5px] last:border-b-0",
  /* .acc */
  acordeao: "border-b border-[#eef3f5] py-[11px] text-[14.5px] font-[700] last:border-b-0",
  /* .chip */
  chip: "rounded-full border border-[#d7e4e7] bg-[#eef4f2] px-[11px] py-[5px] text-[12.5px] text-[#33545a]",
  /* .stars */
  estrelas: "text-[14px] text-[#b8860b]",
  /* .qbtn */
  pergunta: "mt-[14px] block rounded-[12px] border-[1.5px] border-[#0e7c86] p-[12px] text-center text-[14.5px] font-[800] text-[#0a5c63]",
  /* .simc */
  outro: "overflow-hidden rounded-[12px] border border-[#e0e9ec]",
  /* .bb (celular) */
  barra: "sticky bottom-0 z-30 flex items-center gap-[12px] border-t border-[#e0e9ec] bg-white px-[14px] pb-[18px] pt-[12px] md:hidden",
  /* .bp */
  barraPreco: "text-[16px] font-[800] leading-[1.2]",
  /* .go */
  barraBotao: "ml-auto whitespace-nowrap rounded-full bg-[#0e7c86] px-[18px] py-[13px] text-[14.5px] font-[800] text-white",
} as const;
