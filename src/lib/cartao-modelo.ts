/*
  E899 (Daniel, 13/11, uso real): o cartão de imóvel mostra só o essencial; o detalhe fica na página. PURO.
  modeloDoCartao é a ÚNICA origem do que o PropertyCard escreve de preço, total, aviso, especificações e disponibilidade:
    • precoMes     — "R$ X": o total do mês de hoje (calcularTudoIncluido(p).total), o mesmo da página e do pino do mapa;
    • totalEstadia — "R$ Y em N meses": a regra única do E756/E777 (estadiaNoCartao → estadiaDoImovel), também com 1 mês;
    • aviso        — um texto por situação das contas (E923, situacaoDasContas): AVISO_TUDO_INCLUIDO só com as contas no total,
                     AVISO_CONTAS_A_PARTE com o consumo medido, AVISO_CONTAS_NAO_INFORMADAS com contas fixas sem estimativa;
    • sintese      — quartos · banheiros · m² · mobiliado (itensSintese; o nível é selo da foto desde o E416);
    • disponivel   — E1306: "Livre a partir de …" ou "Livre agora" — o primeiro dia (desde available_from) a partir do qual
                     CABE uma estadia com o mínimo do anúncio, pela ocupação do E1298 (primeiroDiaQueCabe). A página do
                     anúncio diz "Disponível a partir de": rótulos distintos.
  A apresentação mudou; a fonte não (lei do E777). A composição do mês e a conta da estadia ficam na página do imóvel.
*/
import { avisoCurtoDoTotal, calcularTudoIncluido, estadiaDoImovelEmDias, formatBRLExato, periodoPorExtenso, precoDoImovel, ROTULO_PREPARACAO } from "./precos.ts";
import { formatBRL } from "./utils.ts";
import { mesesDoCartao, resumoEmMeses, rotuloPreco } from "./cartao-preco.ts";
import { estadiaNoCartao } from "./cartao-estadia.ts";
import { itensSintese } from "./cartao-sintese.ts";
import { disponivelAPartirDe } from "./busca/disponibilidade.ts";
import { passaBloqueios, somarDias } from "./busca/datas-flexiveis.ts";
import { estadiaConferida } from "./busca/ocupacao-busca.ts";

/** O que o rótulo lê do imóvel: a data cadastrada, o mínimo e a ocupação do E1298 (attachBloqueios → ocupacaoDaBusca). */
export interface LivreDoCartao {
  availableFrom?: string | null;
  minPeriodDays?: number | null;
  bloqueios?: readonly { inicio: string; fim: string }[] | null;
  ocupacaoConferida?: boolean;
}

const diaDeBrasilia = (d: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit", day: "2-digit" }).format(d);

/**
 * E1306 (condição do coordenador): o primeiro dia, desde available_from (ou hoje), a partir do qual cabe uma estadia com o
 * mínimo do próprio anúncio. Sem conta nova: a regra da busca (passaBloqueios, sem flexibilidade) com a estadia que a busca
 * confere (estadiaConferida), sobre os bloqueios que a leitura do E1298 já trouxe. Depois do último bloqueio, tudo cabe.
 */
export function primeiroDiaQueCabe(p: LivreDoCartao, hoje: Date = new Date()): string | null {
  if (!p.availableFrom || !/^\d{4}-\d{2}-\d{2}/.test(p.availableFrom)) return null;
  const hojeIso = diaDeBrasilia(hoje);
  const desde = p.availableFrom.slice(0, 10) > hojeIso ? p.availableFrom.slice(0, 10) : hojeIso;
  const blocos = p.bloqueios ?? [];
  if (blocos.length === 0) return desde;
  const ultimo = blocos.reduce((m, b) => (b.fim > m ? b.fim : m), desde);
  for (let d = desde; d <= ultimo; d = somarDias(d, 1)) {
    if (passaBloqueios(p.bloqueios, d, false, estadiaConferida(p, undefined))) return d;
  }
  return somarDias(ultimo, 1);
}

/** E1306: o rótulo do cartão (busca, pino do mapa, mini-cartão). Leitura da ocupação falhou → nenhuma data afirmada. */
export function rotuloLivreNoCartao(p: LivreDoCartao, hoje: Date = new Date()): string | null {
  if (p.ocupacaoConferida === false) return null;
  const dia = primeiroDiaQueCabe(p, hoje);
  if (!dia) return null;
  const quando = disponivelAPartirDe(dia, hoje);
  return quando ? `Livre a partir de ${quando}` : "Livre agora";
}

type CamposDoCartao = Parameters<typeof estadiaNoCartao>[0] &
  Parameters<typeof itensSintese>[0] & LivreDoCartao;

export interface ModeloDoCartao {
  /** "R$ 3.960" — o cartão escreve "/mês" ao lado. */
  precoMes: string;
  /** O total da estadia: o valor (reais), os meses (N) e o texto "R$ 4.660 em 1 mês". */
  totalEstadia: { valor: number; meses: number; texto: string };
  /** O aviso curto que fecha a linha do total (precos.ts). */
  aviso: string;
  sintese: ReturnType<typeof itensSintese>;
  disponivel: string | null;
  /** I3: "Total por 3 meses: R$ 11.880 aprox." — total por mês × duração (sem caução nem limpezas únicas). */
  totalCartao: TotalDoCartao;
  /** I3 (regra final): "+ limpezas de entrada e saída" (sem valor) quando o anúncio tem limpezas únicas; senão null. */
  avisoLimpezas: string | null;
}

export interface TotalDoCartao {
  valor: number;
  meses: number;
  /** true quando a duração é a estadia mínima do anúncio (a busca não escolheu duração). */
  minimo: boolean;
  /** true quando o total leva encargos estimados (contas fixas por estimativa). */
  aprox: boolean;
  /** I3 (delta 2): com datas escolhidas, os dias exatos (o rótulo diz "Total por N dias"); sem datas, null. */
  dias: number | null;
  texto: string;
  /** A conta do total, sem as limpezas únicas: "3 × R$ 4.260" ou "R$ 4.260 × 43 dias ÷ 30 (1 mês + 13 dias) + …". */
  conta: string;
}

/**
 * I3 (delta da Charlie, validado pelo coordenador em 05/12): o total do cartão é o "Total por mês" do anúncio
 * (calcularTudoIncluido: aluguel + condomínio + contas + pacote de limpeza — a mesma função da caixa de preço) × a duração.
 * Com a duração da busca: "Total por 3 meses: R$ X"; sem ela, o mínimo do anúncio: "Total por 3 meses (estadia mínima): R$ X".
 * Encargos estimados: " aprox." ao lado do valor. Pagamentos únicos e a garantia devolvida ficam só na página do anúncio.
 * PROPOSTA DE TEXTO: "(estadia mínima)" e o "aprox." no fim.
 */
export function totalDoCartao(p: CamposDoCartao, meses?: number, dias?: number | null): TotalDoCartao {
  const mes = calcularTudoIncluido(p);
  const aprox = mes.consumoFixo > 0;
  // I3 (delta 2, condição da dúvida 7): com datas escolhidas, a MESMA função, em dias exatos (a regra da proposta,
  // estadiaDoImovelEmDias) sem as limpezas únicas, que ficam na linha à parte como sem datas.
  const est = dias && dias > 0 ? estadiaDoImovelEmDias(p, dias) : null;
  if (est) {
    const valor = Math.round((est.total - est.unicos) * 100) / 100;
    const dur = est.dias === 1 ? "1 dia" : `${est.dias} dias`;
    const texto = `Total por ${dur}: ${formatBRLExato(valor)}${aprox ? " aprox." : ""}`;
    return { valor, meses: mesesDoCartao(undefined, est.dias), minimo: false, aprox, dias: est.dias, texto, conta: est.contaSemUnicos };
  }
  const minimo = !(meses && meses > 0);
  const n = mesesDoCartao(meses, p.minPeriodDays ?? undefined);
  const valor = Math.round(mes.total * n * 100) / 100;
  const dur = n === 1 ? "1 mês" : `${n} meses`;
  const texto = `Total por ${dur}${minimo ? " (estadia mínima)" : ""}: ${formatBRL(valor)}${aprox ? " aprox." : ""}`;
  return { valor, meses: n, minimo, aprox, dias: null, texto, conta: `${n} × ${formatBRL(mes.total)}` };
}

/**
 * I3 (regra final, ORDEM-DUET-2004): o total da caixa de preço da página e da barra do celular é o MESMO do cartão
 * ("Total por N meses" = mensal × N). Sem datas, a página abre na estadia mínima e di-lo como o cartão sem duração.
 * Delta 2: com datas escolhidas, o mesmo totalDoCartao em dias ("Total por 43 dias").
 */
export function totalDaPagina(p: CamposDoCartao, meses: number, dias?: number | null): TotalDoCartao {
  if (dias && dias > 0) return totalDoCartao(p, undefined, dias);
  return totalDoCartao(p, meses === mesesDoCartao(undefined, p.minPeriodDays ?? undefined) ? undefined : meses);
}

export interface LimpezasUnicas {
  valor: number;
  /** A linha da página, à parte e fora do total: "Limpezas de entrada e saída (uma vez): R$ 700". */
  linha: string;
  /** O aviso do cartão, sem valor: "+ limpezas de entrada e saída". */
  aviso: string;
}

/**
 * I3 (regra final): as limpezas únicas do anúncio (preparação = entrada; saída). São obrigatórias para o morador: o
 * proprietário define-as no anúncio e elas entram sozinhas nos termos da proposta (termosDaEstadiaDoImovel).
 * A mesma fonte da proposta (precoDoImovel().unicos). null quando o anúncio não tem nenhuma.
 * Textos de uma limpeza só aprovados pelo coordenador (ORDEM-DUET-2006, dúvida 8): "Limpeza de entrada (uma vez): R$ X" /
 * "+ limpeza de entrada" (e "saída").
 */
export function limpezasUnicasDoAnuncio(p: CamposDoCartao): LimpezasUnicas | null {
  const unicos = precoDoImovel(p).unicos;
  if (unicos.length === 0) return null;
  const valor = Math.round(unicos.reduce((s, u) => s + u.valor, 0) * 100) / 100;
  const entrada = unicos.some((u) => u.rotulo === ROTULO_PREPARACAO);
  const saida = unicos.some((u) => u.rotulo !== ROTULO_PREPARACAO);
  const [linha, aviso] = entrada && saida
    ? ["Limpezas de entrada e saída", "+ limpezas de entrada e saída"]
    : entrada ? ["Limpeza de entrada", "+ limpeza de entrada"] : ["Limpeza de saída", "+ limpeza de saída"];
  return { valor, linha: `${linha} (uma vez): ${formatBRL(valor)}`, aviso };
}

/**
 * A20 (auditoria pública 03, 16/12; textos fechados pelo coordenador): o que o ANÚNCIO mostra do preço da estadia.
 * (a) "Valor por 1 mês: R$ 3.960 aprox." — o total da página (totalDaPagina, sem as limpezas únicas), que deixa de se
 *     chamar "Total"; com datas, "Valor por 43 dias: R$ X".
 * (b) logo por baixo, "Total da estadia, com as limpezas: R$ 4.660 aprox." — (a) + as limpezas únicas, o mesmo valor da
 *     regra única da estadia (estadiaDoImovel / estadiaDoImovelEmDias). Sem limpezas: "Total da estadia: R$ X".
 * Trava: no anúncio, "Total" só num valor que inclui todos os custos obrigatórios da estadia. As limpezas seguem na linha
 * delas (limpezasUnicasDoAnuncio). A caução fica fora: é garantia devolvida, não custo.
 */
export function valorETotalDoAnuncio(
  p: CamposDoCartao,
  meses: number,
  dias?: number | null
): { valor: LinhaDoTotal & { texto: string }; total: LinhaDoTotal & { texto: string }; conta: string } {
  const base = totalDaPagina(p, meses, dias);
  const emDias = base.dias != null;
  const dur = emDias ? (base.dias === 1 ? "1 dia" : `${base.dias} dias`) : base.meses === 1 ? "1 mês" : `${base.meses} meses`;
  const fmt = emDias ? formatBRLExato : formatBRL;
  const aprox = base.aprox ? " aprox." : "";
  const limp = limpezasUnicasDoAnuncio(p);
  const numero = Math.round((base.valor + (limp?.valor ?? 0)) * 100) / 100;
  const vRot = `Valor por ${dur}`;
  const vVal = `${fmt(base.valor)}${aprox}`;
  const tRot = limp ? "Total da estadia, com as limpezas" : "Total da estadia";
  const tVal = `${fmt(numero)}${aprox}`;
  return {
    valor: { rotulo: vRot, valor: vVal, numero: base.valor, texto: `${vRot}: ${vVal}` },
    total: { rotulo: tRot, valor: tVal, numero, texto: `${tRot}: ${tVal}` },
    conta: base.conta,
  };
}

/** Uma linha "rótulo: valor" do resumo, com o número por trás (para provar somas e igualdades). */
export interface LinhaDoTotal {
  rotulo: string;
  valor: string;
  numero: number;
}

/**
 * 4420 delta 3 (Dúvida 10, ORDEM-DUET-2014): as linhas do total do "Pedir para morar" com datas, pelas MESMAS funções da
 * página. Por ordem: (a) o total da página ("Total por N dias: R$ X", totalDaPagina = o do cartão com datas); (b) as
 * limpezas de entrada e saída, cobrança única (limpezasUnicasDoAnuncio, a linha da página); (c) o total da estadia COM as
 * limpezas = (a) + (b) — o valor que a proposta grava (calcularTotais dos termos do anúncio). O rótulo de (c) nunca é
 * "Total por N meses/dias". A caução fica fora: linha própria no resumo. Rótulo de (c): PROPOSTA DE TEXTO.
 */
export function linhasDoTotalDaProposta(p: CamposDoCartao, dias: number): { pagina: LinhaDoTotal; limpezas: LinhaDoTotal | null; total: LinhaDoTotal } {
  const pag = totalDaPagina(p, 1, dias);
  // A20 (16/12): a linha (a) diz "Valor por N dias" (valorETotalDoAnuncio): "Total" só no total com as limpezas.
  const v = valorETotalDoAnuncio(p, 1, dias).valor;
  const pagina = { rotulo: v.rotulo, valor: v.valor, numero: v.numero };
  const limp = limpezasUnicasDoAnuncio(p);
  const limpezas = limp ? { rotulo: limp.linha.slice(0, limp.linha.indexOf(": ")), valor: limp.linha.slice(limp.linha.indexOf(": ") + 2), numero: limp.valor } : null;
  const numero = Math.round((pagina.numero + (limpezas?.numero ?? 0)) * 100) / 100;
  const n = pag.dias ?? Math.round(dias);
  return {
    pagina,
    limpezas,
    total: {
      rotulo: limpezas ? `Total da estadia, com as limpezas (${n} dias)` : `Total da estadia (${n} dias)`,
      // O período por extenso fica no valor, como no "Total da estadia (N dias)" de antes (E562: "1 mês + 13 dias").
      valor: `${formatBRLExato(numero)}${pag.aprox ? " aprox." : ""} (${periodoPorExtenso(n)})`,
      numero,
    },
  };
}

/**
 * I3 (delta 2, ORDEM-DUET-2006): o cartão de "Meus anúncios" — o MESMO total do cartão da busca e da página (estadia
 * mínima, sem as limpezas únicas) e as limpezas numa linha à parte. Sem estadia mínima gravada, sem total (o cartão
 * não inventa número).
 */
export function totalDoCartaoDoDono(p: CamposDoCartao): { estadia: string | null; limpezas: string | null } {
  return {
    estadia: p.minPeriodDays && p.minPeriodDays > 0 ? totalDoCartao(p).texto : null,
    limpezas: limpezasUnicasDoAnuncio(p)?.linha ?? null,
  };
}

/** `meses`: a duração da busca; sem ela, a estadia mínima do anúncio (mesesDoCartao). */
export function modeloDoCartao(p: CamposDoCartao, meses?: number, hoje?: Date): ModeloDoCartao {
  const preco = rotuloPreco({ mensal: calcularTudoIncluido(p).total, meses: mesesDoCartao(meses, p.minPeriodDays ?? undefined), disponivelEm: p.availableFrom, hoje });
  const estadia = estadiaNoCartao(p, preco.meses);
  return {
    precoMes: preco.valor,
    totalEstadia: estadia
      ? { valor: estadia.total, meses: estadia.meses, texto: estadia.texto }
      : { valor: preco.total, meses: preco.meses, texto: resumoEmMeses(preco.total, preco.meses) },
    aviso: avisoCurtoDoTotal(p),
    sintese: itensSintese(p).filter((i) => i.chave !== "nivel"),
    disponivel: rotuloLivreNoCartao(p, hoje),
    totalCartao: totalDoCartao(p, meses),
    avisoLimpezas: limpezasUnicasDoAnuncio(p)?.aviso ?? null,
  };
}
