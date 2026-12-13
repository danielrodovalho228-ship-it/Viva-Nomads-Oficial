/*
  E1322 (W-3; especificação do coordenador de 04/12 e decisões da ORDEM-DUET-1865): no cadastro, nada nasce decidido em
  dinheiro, disponibilidade e declarações. Os cinco campos — preço, caução, disponibilidade, quem opera e consumo
  estimado — ou são respondidos pelo dono de forma explícita, ou ficam por responder e o anúncio não publica.
  • Preço e consumo nascem vazios; a sugestão aparece ao lado e só se grava pelo botão "Usar a sugestão".
  • A caução não é escolha: é a regra fixa (E1225), dita como informação. O servidor grava sempre `caucao_avista` em
    `garantias_aceitas` (o nome interno fica, para os filtros); o seguro-fiança é escolha real só com a flag do garantidor
    ligada (E1317), e a caução parcelada saiu (o fechamento regista a forma mas nenhuma cobrança a cumpre).
  • Disponibilidade: uma data ou "Já está livre" (grava a data do dia, sem migração — ORDEM-DUET-1863).
  • Quem opera: perguntado sem nada marcado; a resposta vive no rascunho (`operacaoRespondida`), sem migração.
  • Rascunho antigo: valor por defeito ou sugestão sem confirmação conta como não respondido (o valor volta como
    sugestão); anúncio já publicado: o valor da coluna conta como resposta.
  PURO (node --test).
*/
import { REGRA_CAUCAO, REGRA_CAUCAO_POR_BLOCO } from "../caucao-regra.ts";
import { GARANTIDOR_DIGITAL_ATIVO } from "../guarantees.ts";
import { GARANTIAS_PUBLICAS } from "../faixas.ts";
import { colunasDeOperacao, exigeAutorizacao, operacaoValida, subleaseParaGravar, type Operacao } from "./operacao.ts";

/** A caução no Passo 8: informação, não escolha. */
export const TEXTO_CAUCAO_CADASTRO = `Caução: ${REGRA_CAUCAO}; ${REGRA_CAUCAO_POR_BLOCO}.`;

/** O botão que grava a sugestão (preço e consumo). */
export const ROTULO_USAR_SUGESTAO = "Usar a sugestão";

/** "Sugestão para imóveis parecidos: R$ 3.200" — `valor` já formatado em reais. */
export const textoSugestaoPreco = (valor: string) => `Sugestão para imóveis parecidos: ${valor}`;
/** E1346 (ORDEM-DUET-1970): com a chave posta (cidade + quartos) e menos de 3 parecidos — sem botão e sem número. */
export const TEXTO_SEM_PARECIDOS = "Ainda não há imóveis parecidos suficientes na região para sugerir um valor.";

/**
 * A sugestão do consumo, ao lado do campo (texto do coordenador, ORDEM-DUET-1868): "Sugestão para imóveis com {n}
 * quartos: R$ {valor} por mês." — `valor` já formatado em reais; com 1 quarto, "1 quarto".
 */
export const textoSugestaoConsumo = (quartos: number, valor: string) =>
  `Sugestão para imóveis com ${quartos} ${quartos === 1 ? "quarto" : "quartos"}: ${valor} por mês.`;

export const PERGUNTA_DISPONIBILIDADE = "A partir de quando o imóvel está livre?";
export const OPCAO_JA_LIVRE = "Já está livre";

/** Os itens de "Falta para publicar" (aprovados pelo coordenador, ORDEM-DUET-1868). */
export const ROTULO_FALTA_DISPONIBILIDADE = "Quando o imóvel fica livre";
export const ROTULO_FALTA_OPERACAO = "Quem opera o imóvel";
export const ROTULO_FALTA_CONSUMO = "Estimativa de consumo";
/** O detalhe do item da disponibilidade em "Falta para publicar" (texto do coordenador, ORDEM-DUET-1868). */
export const DETALHE_FALTA_DISPONIBILIDADE = "Escolha uma data ou “Já está livre”.";
/** O aviso da seção "Quem opera" do Passo 10 quando ainda não foi respondida (texto do coordenador, ORDEM-DUET-1868). */
export const FALTA_RESPOSTA_OPERACAO = "Para publicar, diga quem opera este imóvel.";

// ── Caução e garantias ──

/** As garantias que o dono escolhe no Passo 8: só o seguro-fiança, e só com a flag ligada. A caução nunca. */
export function escolhasDeGarantiaNoCadastro(fiancaAtiva: boolean = GARANTIDOR_DIGITAL_ATIVO): { key: "seguro_fianca"; label: string }[] {
  return fiancaAtiva ? [{ key: "seguro_fianca", label: "Seguro-fiança" }] : [];
}

/** O que o servidor grava em `garantias_aceitas`: a caução sempre (a regra) e o seguro-fiança só escolhido com a flag. */
export function garantiasAceitasParaGravar(pedidas: readonly string[] | null | undefined, fiancaAtiva: boolean = GARANTIDOR_DIGITAL_ATIVO): string[] {
  return ["caucao_avista", ...(fiancaAtiva && (pedidas ?? []).includes("seguro_fianca") ? ["seguro_fianca"] : [])];
}

/** `accepts_insurance` a gravar: só com o seguro escolhido e a flag ligada. */
export function aceitaSeguroParaGravar(pedido: boolean | null | undefined, fiancaAtiva: boolean = GARANTIDOR_DIGITAL_ATIVO): boolean {
  return fiancaAtiva && pedido === true;
}

/** O selo público do seguro: só com o seguro marcado e a flag ligada. */
export function seloSeguroVisivel(aceitaSeguro: boolean | null | undefined, fiancaAtiva: boolean = GARANTIDOR_DIGITAL_ATIVO): boolean {
  return fiancaAtiva && aceitaSeguro === true;
}

/**
 * ORDEM-DUET-1866 (delta 1, a regra do E1317): o filtro de garantia da busca pública só oferece o seguro-fiança com a
 * flag ligada — com ela desligada, um filtro que devolve sempre zero é uma promessa vazia.
 */
export function garantiasDoFiltroPublico(fiancaAtiva: boolean = GARANTIDOR_DIGITAL_ATIVO): { key: string; label: string }[] {
  return GARANTIAS_PUBLICAS.filter((g) => g.key !== "seguro_fianca" || fiancaAtiva);
}

// ── Disponibilidade ──

export type ModoDisponibilidade = "" | "livre" | "data";

/** Como o assistente lê a data gravada: vazia = por responder; hoje ou antes = "Já está livre"; depois = a data. */
export function modoDisponibilidade(availableFrom: string | null | undefined, hoje: string): ModoDisponibilidade {
  const de = (availableFrom ?? "").slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(de)) return "";
  return de <= hoje ? "livre" : "data";
}

// ── Rascunho que abre (regra 3 da ORDEM-DUET-1865) ──

/*
  E1435 (classe B; regra do coordenador): o tipo do imóvel só nasce da escolha do dono no Passo 1, ou da correcção dele.
  A análise das fotos nunca escreve o tipo — a regra W-3 antiga, que preenchia o tipo vazio pela foto
  (tipoSugeridoParaAplicar), saiu. O rascunho gravado por ela (o tipo com a marca "sugerido") abre sem tipo:
  respostasAoAbrirRascunho devolve limparTipo, e a prontidão mostra o Passo 1 pendente (fatos-do-rascunho.ts).
*/
export interface RespostasAoAbrir {
  /** O preço volta vazio e o valor que lá estava aparece como sugestão. */
  limparPreco: boolean;
  sugestaoPreco: number | null;
  limparConsumo: boolean;
  sugestaoConsumo: number | null;
  /** null = por responder (a posse "own" que nunca foi perguntada). */
  operacao: Operacao | null;
  /** O modo do consumo (ORDEM-DUET-1866, delta 2): null = por responder. */
  modoConsumo: "fixed" | "real" | null;
  /** As marcas de "sugerido" sem as do preço, do consumo e do tipo (passaram a sugestão, ou a vazio). */
  sugeridos: string[];
  /** E1435: o tipo gravado só como sugestão da análise volta vazio, para o dono escolher no Passo 1. */
  limparTipo: boolean;
}

/** O que um RASCUNHO (nunca publicado) traz como resposta. */
export function respostasAoAbrirRascunho(d: Record<string, unknown>): RespostasAoAbrir {
  const sugeridos = Array.isArray(d.sugeridos) ? (d.sugeridos as unknown[]).filter((x): x is string => typeof x === "string") : [];
  const preco = Number(d.monthlyPrice) || 0;
  const consumo = Number(d.utilitiesEstimate) || 0;
  const limparPreco = sugeridos.includes("preco");
  const limparConsumo = sugeridos.includes("consumo");
  return {
    limparPreco,
    sugestaoPreco: limparPreco && preco > 0 ? preco : null,
    limparConsumo,
    sugestaoConsumo: limparConsumo && consumo > 0 ? consumo : null,
    operacao: d.operacaoRespondida === true && operacaoValida(d.ownershipType) ? d.ownershipType : null,
    modoConsumo: modoConsumoDoRascunho(d, limparConsumo, consumo),
    sugeridos: sugeridos.filter((s) => s !== "preco" && s !== "consumo" && s !== "tipo"),
    limparTipo: sugeridos.includes("tipo"),
  };
}

/**
 * O modo do consumo de um rascunho. Com a marca `modoConsumoRespondido` (rascunhos depois do delta 2), vale o modo
 * gravado. Sem ela (rascunhos antigos, em que o "fixo" era o valor por defeito): "real" foi escolha; "fixo" só conta
 * como resposta com a estimativa digitada pelo dono (não sugerida).
 */
function modoConsumoDoRascunho(d: Record<string, unknown>, limparConsumo: boolean, consumo: number): "fixed" | "real" | null {
  const modo = d.utilitiesMode === "fixed" || d.utilitiesMode === "real" ? d.utilitiesMode : null;
  if (d.modoConsumoRespondido === true) return modo;
  if (modo === "real") return "real";
  return modo === "fixed" && !limparConsumo && consumo > 0 ? "fixed" : null;
}

/** Os três fatos de resposta de um rascunho, para a prontidão (mesma leitura no assistente e no servidor). */
export function respostasDoRascunho(d: Record<string, unknown>): { precoRespondido: boolean; consumoOk: boolean; disponibilidadeOk: boolean; operacaoRespondida: boolean } {
  const r = respostasAoAbrirRascunho(d);
  const consumo = Number(d.utilitiesEstimate) || 0;
  return {
    precoRespondido: !r.limparPreco && (Number(d.monthlyPrice) || 0) > 0,
    consumoOk: r.modoConsumo === "real" || (r.modoConsumo === "fixed" && !r.limparConsumo && consumo > 0),
    disponibilidadeOk: modoDisponibilidade(typeof d.availableFrom === "string" ? d.availableFrom : "", "9999-12-31") !== "",
    operacaoRespondida: r.operacao !== null,
  };
}

// ── O portão do servidor ──

/** O anúncio já saiu do rascunho alguma vez (ativo ou pausado)? Sem linha anterior, é anúncio novo. */
export function jaFoiPublicado(antes: { status: string | null } | null | undefined): boolean {
  return !!antes && antes.status !== "draft";
}

/**
 * ORDEM-DUET-1894 / 1907 (C4): a CARGA do rascunho que vai ao navegador do editor — só as chaves de resposta de que a
 * prontidão precisa (as que julgarRespostas lê), cada uma só no seu tipo (texto, número, booleano; um objeto
 * nunca viaja), e de `sugeridos` só a marca do consumo. A rua exata e o resto do draft_data ficam no servidor.
 * null sem rascunho.
 */
export function chavesDeRespostaDoRascunho(d: Record<string, unknown> | null): Record<string, unknown> | null {
  if (!d) return null;
  const carga: Record<string, unknown> = {};
  if (operacaoValida(d.ownershipType)) carga.ownershipType = d.ownershipType;
  if (typeof d.operacaoRespondida === "boolean") carga.operacaoRespondida = d.operacaoRespondida;
  if (typeof d.availableFrom === "string" && /^\d{4}-\d{2}-\d{2}/.test(d.availableFrom)) carga.availableFrom = d.availableFrom.slice(0, 10);
  if (d.utilitiesMode === "fixed" || d.utilitiesMode === "real") carga.utilitiesMode = d.utilitiesMode;
  const estimativa = Number(d.utilitiesEstimate);
  if ((typeof d.utilitiesEstimate === "number" || typeof d.utilitiesEstimate === "string") && Number.isFinite(estimativa)) carga.utilitiesEstimate = estimativa;
  if (typeof d.modoConsumoRespondido === "boolean") carga.modoConsumoRespondido = d.modoConsumoRespondido;
  if (Array.isArray(d.sugeridos)) carga.sugeridos = d.sugeridos.includes("consumo") ? ["consumo"] : [];
  return carga;
}

/** ORDEM-DUET-1907 (texto aprovado pelo Gerente, ORDEM-DUET-1915): a recusa quando o rascunho não se deixou ler — não se publica às cegas. */
export const RECUSA_RASCUNHO_ILEGIVEL = "Não conseguimos ler as respostas do rascunho agora. Tente publicar de novo em instantes.";
/** ORDEM-DUET-1907 (texto aprovado pelo Gerente, ORDEM-DUET-1915): o aviso do editor quando a leitura do rascunho falhou. */
export const AVISO_RASCUNHO_ILEGIVEL = "Não conseguimos ler as respostas do rascunho agora. Recarregue a página para ver o que falta para publicar.";

/** O aviso do editor: só no rascunho cuja leitura falhou (publicado, a coluna conta e não há aviso). */
export function avisoDoRascunho(i: { rascunhoIlegivel: boolean; publicado: boolean }): string | null {
  return i.rascunhoIlegivel && !i.publicado ? AVISO_RASCUNHO_ILEGIVEL : null;
}

/** As respostas que a barreira julga, na ordem em que a recusa as lista. */
export type RespostaJulgada = "operacao" | "disponibilidade" | "consumo";
const ROTULO_DA_RESPOSTA: Record<RespostaJulgada, string> = {
  operacao: ROTULO_FALTA_OPERACAO,
  disponibilidade: ROTULO_FALTA_DISPONIBILIDADE,
  consumo: ROTULO_FALTA_CONSUMO,
};

/** O que o pedido (o formulário que publica) manda nas quatro colunas das respostas. */
export interface PedidoDasRespostas {
  ownershipType?: unknown;
  availableFrom?: string | null;
  utilitiesMode?: string | null;
  utilitiesEstimate?: number | null;
  /** A autorização de sublocação que o pedido manda (o editor manda a da coluna). */
  subleaseAuthorized?: boolean | null;
}

/** As respostas que o PEDIDO dá (as colunas que vai gravar). */
function respostasDoPedido(p: PedidoDasRespostas): Record<RespostaJulgada, boolean> {
  return {
    operacao: operacaoValida(p.ownershipType),
    disponibilidade: modoDisponibilidade(p.availableFrom, "9999-12-31") !== "",
    consumo: p.utilitiesMode === "real" || (p.utilitiesMode === "fixed" && (Number(p.utilitiesEstimate) || 0) > 0),
  };
}

/** As respostas que o RASCUNHO dá (respostasDoRascunho — a mesma leitura do assistente e do Início). */
function respostasDoRascunhoJulgadas(d: Record<string, unknown>): Record<RespostaJulgada, boolean> {
  const r = respostasDoRascunho(d);
  return { operacao: r.operacaoRespondida, disponibilidade: r.disponibilidadeOk, consumo: r.consumoOk };
}

/** A entrada do julgamento das respostas: o pedido que publica, o rascunho e se a leitura dele falhou. */
export interface EntradaDasRespostas {
  jaPublicado: boolean;
  pedido: PedidoDasRespostas;
  rascunho?: Record<string, unknown> | null;
  rascunhoIlegivel?: boolean;
}

/**
 * ORDEM-DUET-1894 / 1933 — o julgamento das respostas por dar, o PASSO INTERNO de pendenciasParaPublicar (a função única,
 * em pendencias-para-publicar.ts): o editor e o assistente leem-no por ela; a barreira do servidor (recusaDasRespostas),
 * que não tem os outros fatos do anúncio, julga por aqui com o mesmo pedido e o mesmo rascunho (lerRascunhoDoDono).
 * União decidida pelo Gerente (ORDEM-DUET-1881), resposta a resposta: conta se o PEDIDO a dá OU se o RASCUNHO a dá — o
 * pedido do assistente pode chegar antes do autosave (2 s), e o editor manda as colunas. Já publicado: nada falta.
 */
export function julgarRespostas(i: EntradaDasRespostas): RespostaJulgada[] {
  if (i.jaPublicado) return [];
  // ORDEM-DUET-1907: a leitura do rascunho falhou — não se sabe o que ele diz, nada se dá por respondido.
  if (i.rascunhoIlegivel) return ["operacao", "disponibilidade", "consumo"];
  const doPedido = respostasDoPedido(i.pedido);
  const doRascunho = i.rascunho ? respostasDoRascunhoJulgadas(i.rascunho) : null;
  return (["operacao", "disponibilidade", "consumo"] as const).filter((r) => !doPedido[r] && !doRascunho?.[r]);
}

/**
 * ORDEM-DUET-1894 (defeito 2): as colunas que a PUBLICAÇÃO escreve com as respostas que a barreira aceitou do rascunho
 * e que o pedido não deu — sem isto, o anúncio ia ao ar com a data vazia e o consumo fixo a 0. O que o pedido deu já
 * foi gravado pelo update principal e vence; resposta por dar no rascunho (sugerida, por responder) nunca vai à coluna.
 */
export function colunasDasRespostasDoRascunho(i: { jaPublicado: boolean; pedido: PedidoDasRespostas; rascunho?: Record<string, unknown> | null }): {
  ownership_type?: Operacao;
  sublease_authorized?: boolean;
  available_from?: string;
  utilities_mode?: "fixed" | "real";
  utilities_estimate?: number;
} {
  if (i.jaPublicado || !i.rascunho) return {};
  const d = i.rascunho;
  const doPedido = respostasDoPedido(i.pedido);
  const doRascunho = respostasDoRascunhoJulgadas(d);
  const r = respostasAoAbrirRascunho(d);
  const opDoRascunho = doRascunho.operacao ? r.operacao : null;
  // ORDEM-DUET-1907: o pedido deu a MESMA operação do rascunho (o editor manda a da coluna) — a autorização de
  // sublocação que vale é a do rascunho, a que a prontidão aceitou; a coluna (que o editor reenvia) pode estar velha.
  const autorizacaoDoRascunho =
    doPedido.operacao && opDoRascunho && i.pedido.ownershipType === opDoRascunho && exigeAutorizacao(opDoRascunho)
      ? { sublease_authorized: subleaseParaGravar(opDoRascunho, d.subleaseAuthorized === true) }
      : {};
  return {
    ...(!doPedido.operacao && opDoRascunho ? colunasDeOperacao(opDoRascunho, d.subleaseAuthorized) : {}),
    ...autorizacaoDoRascunho,
    ...(!doPedido.disponibilidade && doRascunho.disponibilidade ? { available_from: String(d.availableFrom).slice(0, 10) } : {}),
    ...(!doPedido.consumo && doRascunho.consumo
      ? r.modoConsumo === "real"
        ? { utilities_mode: "real" as const }
        : { utilities_mode: "fixed" as const, utilities_estimate: Number(d.utilitiesEstimate) || 0 }
      : {}),
  };
}

/**
 * Publicar um anúncio que ainda não foi publicado exige as respostas explícitas: quem opera, a disponibilidade, o modo
 * do consumo e (no consumo fixo) a estimativa. O anúncio já publicado não as pede (a coluna conta como resposta). null = pode.
 */
export function recusaDasRespostas(i: {
  jaPublicado: boolean;
  ownershipType: unknown;
  availableFrom?: string | null;
  utilitiesMode?: string | null;
  utilitiesEstimate?: number | null;
  /** ORDEM-DUET-1881: o draft_data da linha quando ela é rascunho (null no anúncio novo), lido por lerRascunhoDoDono. */
  rascunho?: Record<string, unknown> | null;
  /** ORDEM-DUET-1907: a leitura do rascunho falhou (lerRascunhoDoDonoComErro devolveu erro). */
  rascunhoIlegivel?: boolean;
  /**
   * E1328 (etapa D, Passo 1, W-3): o tipo do imóvel. O cadastro novo nasce sem tipo e o "Continuar" do Passo 1 pede-o;
   * quem salta o passo (importar, matrícula) sem tipo detectado não publica sem ele. Ausente = não julgado.
   */
  propertyType?: string | null;
}): string | null {
  if (!i.jaPublicado && i.rascunhoIlegivel) return RECUSA_RASCUNHO_ILEGIVEL;
  const faltas = julgarRespostas({ jaPublicado: i.jaPublicado, pedido: i, rascunho: i.rascunho });
  const semTipo = !i.jaPublicado && i.propertyType !== undefined && !(i.propertyType ?? "").trim();
  const rotulos = [...(semTipo ? [ROTULO_FALTA_TIPO] : []), ...faltas.map((f) => ROTULO_DA_RESPOSTA[f])];
  return rotulos.length ? `Ainda falta para publicar: ${rotulos.join("; ")}.` : null;
}

/** E1328 (etapa D, Passo 1): o tipo que falta, dito na recusa da publicação. PROPOSTA DE TEXTO. */
export const ROTULO_FALTA_TIPO = "o tipo do imóvel (Passo 1)";
