/*
  E1362, perna do compartilhamento (ordem do Gerente, 10/12). PURO (node --test).
  A simulação pode ser compartilhada: um link SÓ DE LEITURA com o retrato dela (os números e o resultado), o PDF e o
  botão de WhatsApp com esse link. O retrato é a MESMA folha do PDF (folhaDaSimulacao), e é o SERVIDOR que a calcula a
  partir dos números digitados: o navegador manda só a entrada, nunca a folha pronta — ninguém põe um número inventado
  debaixo da marca da Viva. A folha não leva nada da conta de quem simulou (nem nome, nem e-mail, nem anúncio).
*/
import { calcularImovel, premissasDoCenario, type EntradaImovel, type ResultadoImovel } from "./calculo-imovel.ts";
import { FAIXAS_COMISSAO_PADRAO, faixaPorImoveisAtivos, rotuloTaxaServico, taxaPublicaTexto } from "./cobranca/regra.ts";
import { MAX_ALUGUEL_MENSAL, MAX_INVESTIMENTO } from "./campos-valor.ts";
import { formatBRL, numBR } from "./utils.ts";
import type { FolhaSimulacao, LinhaSimulacao } from "./print-simulacao.ts";
import type { Indice } from "./indices/bcb.ts";

/** Os dois títulos possíveis da folha (o do exemplo e o do imóvel). */
export const TITULO_EXEMPLO = "Simulação de exemplo";
export const TITULO_IMOVEL = "Simulação do imóvel";

export const PRAZOS_SIMULADOR = [2, 3, 4, 6] as const;
export const MAX_IMOVEIS_ATIVOS = FAIXAS_COMISSAO_PADRAO[FAIXAS_COMISSAO_PADRAO.length - 1].minImoveis;

export function textoPayback(cmp: ResultadoImovel["comparacao"]): string {
  return !cmp || cmp.paybackMeses === null ? "—" : cmp.paybackMeses === 0 ? "Imediato" : `${cmp.paybackMeses} meses`;
}

export function textoRoi(cmp: ResultadoImovel["comparacao"]): string {
  return !cmp || cmp.roiAnual === null ? "—" : `${Math.round(cmp.roiAnual * 100)}%`;
}

/** O CDI que o dono usou na conta (a data da série e o valor como o Banco Central publica). */
export type CdiDaConta = { data: string; valorTexto: string };

/**
 * Decisão do Gerente (10/12, ponto 5): o retrato mostra a linha da comparação com a aplicação quando a simulação a usou,
 * com o MESMO texto da tela — "Contra o CDI de <data> (<valor>% ao ano, Banco Central)" ou "Contra a aplicação a X% ao
 * ano" — e o PDF acompanha. Sem comparação com o tradicional ou sem rendimento, não há linha.
 */
export function linhaDaAplicacao(e: EntradaImovel, cmp: ResultadoImovel["comparacao"], cdi: CdiDaConta | null): LinhaSimulacao | null {
  if (!cmp || cmp.versusAplicacaoAnual === null) return null;
  const v = cmp.versusAplicacaoAnual;
  return {
    label: cdi ? `Contra o CDI de ${cdi.data} (${cdi.valorTexto}% ao ano, Banco Central)` : `Contra a aplicação a ${numBR(e.rendimentoPct, 1)}% ao ano`,
    valor: `${v >= 0 ? "+ " : "− "}${formatBRL(Math.abs(v))}/ano ${v >= 0 ? "a favor do mobiliado" : "a favor da aplicação"}`,
  };
}

/**
 * O CDI que o navegador diz ter usado só vale se bater com o CDI que o SERVIDOR leu do Banco Central (data e valor) e com
 * o rendimento da conta. Senão, a linha diz "aplicação a X%" — o mesmo número, sem pôr o nome do Banco Central nele.
 */
export function cdiConfirmado(pedido: unknown, doServidor: Indice | undefined, rendimentoPct: number): CdiDaConta | null {
  const p = pedido as Partial<CdiDaConta> | null;
  if (!p || typeof p.data !== "string" || typeof p.valorTexto !== "string" || !doServidor || doServidor.chave !== "cdi") return null;
  return p.data === doServidor.data && p.valorTexto === doServidor.valorTexto && doServidor.valor === rendimentoPct ? { data: doServidor.data, valorTexto: doServidor.valorTexto } : null;
}

/**
 * A folha da simulação (a do PDF e a do link): só números e textos da conta, nada da pessoa. Sem conta pronta (sem valor
 * mensal ou meses ocupados), não há folha.
 */
export function folhaDaSimulacao(e: EntradaImovel, imoveisAtivos: number, exemplo: boolean, cdi: CdiDaConta | null = null): FolhaSimulacao | null {
  const faixa = faixaPorImoveisAtivos(imoveisAtivos);
  const calc = calcularImovel(e, faixa.taxa);
  if (!calc.pronto) return null;
  const res = calc.rentabilidade;
  const cmp = calc.comparacao;
  const taxaTexto = taxaPublicaTexto(faixa);
  return {
    titulo: exemplo ? TITULO_EXEMPLO : TITULO_IMOVEL,
    subtitulo: rotuloTaxaServico(faixa.taxa, e.valorMensal, Math.min(12, e.mesesOcupados), res.comissaoAnual),
    entradas: [
      { label: "Valor mensal pretendido", valor: formatBRL(e.valorMensal) },
      { label: "Condomínio + IPTU (mês)", valor: `${formatBRL(e.condoIptu)} · ${e.condoCobranca === "aparte" ? "cobrado à parte" : "incluído"}` },
      { label: "Contas de consumo (mês)", valor: `${formatBRL(e.contas)} · ${e.contasCobranca === "aparte" ? "cobradas à parte" : "incluídas"}` },
      { label: "Meses ocupados no ano", valor: String(e.mesesOcupados) },
      { label: "Reposição e desgaste da mobília", valor: `${numBR(e.reposicaoPct, 1)}% de ${formatBRL(e.investimentoMobilia)} por ano` },
      ...(cmp
        ? [
            {
              label: "Tradicional: valor mensal · meses vazios · administração · taxa de contrato",
              valor: `${formatBRL(e.tradicional.valorMensal)} · ${e.tradicional.mesesVazios} · ${numBR(e.tradicional.taxaAdmPct, 1)}% · ${e.tradicional.intermediacaoACadaMeses > 0 ? `1 a cada ${e.tradicional.intermediacaoACadaMeses} meses` : "não cobra"}`,
            },
          ]
        : []),
    ],
    resultados: [
      { label: "Receita bruta / ano", valor: formatBRL(res.receitaBrutaAnual) },
      { label: "Custos / ano", valor: `− ${formatBRL(res.custosAnuais)}` },
      { label: `Taxa de serviço (${taxaTexto} por contrato)`, valor: `− ${formatBRL(res.comissaoAnual)}` },
      { label: "Reposição e desgaste da mobília / ano", valor: `− ${formatBRL(res.reposicaoAnual)}` },
      { label: "Receita líquida / ano", valor: formatBRL(res.receitaLiquidaAnual) },
      { label: "Média mensal no bolso", valor: `${formatBRL(res.mediaMensal)}/mês` },
      ...(cmp
        ? [
            { label: "Ganho líquido adicional / ano (× tradicional)", valor: formatBRL(cmp.ganhoAdicionalAnual) },
            { label: "Payback do investimento", valor: textoPayback(cmp) },
            { label: "ROI anual", valor: textoRoi(cmp) },
          ]
        : []),
      ...[linhaDaAplicacao(e, cmp, cdi)].filter((l): l is LinhaSimulacao => l !== null),
    ],
    cenarios: calc.cenarios.map((c) => ({ label: `${c.nome} — ${premissasDoCenario(c, calc.cenarios[1]).join(" · ")}`, valor: `${formatBRL(c.liquidaAnual)}/ano` })),
    acumulado: calc.tabelaAcumulada.length
      ? {
          cabecalho: ["Ano", "Mobiliado", "Tradicional", "Diferença"],
          linhas: calc.tabelaAcumulada.map((l) => [`Ano ${l.ano}`, formatBRL(l.mobiliado), formatBRL(l.tradicional), `${l.diferenca >= 0 ? "+ " : "− "}${formatBRL(Math.abs(l.diferenca))}`]),
        }
      : undefined,
  };
}

// ── O pedido do navegador: só a entrada (cada número no seu limite), o nº de imóveis e se é o exemplo ─────────────
const num = (x: unknown, max: number): number | null => (typeof x === "number" && Number.isFinite(x) && x >= 0 && x <= max ? x : null);
const cobranca = (x: unknown): "aparte" | "incluido" | null => (x === "aparte" || x === "incluido" ? x : null);

/** A entrada do simulador, campo a campo, nos limites da tela; qualquer outra chave fica de fora. Inválida → null. */
export function entradaDoPedido(x: unknown): EntradaImovel | null {
  if (!x || typeof x !== "object") return null;
  const o = x as Record<string, unknown>;
  const t = (o.tradicional && typeof o.tradicional === "object" ? o.tradicional : {}) as Record<string, unknown>;
  const prazo = num(o.prazoMedioMeses, 6);
  const e = {
    valorMensal: num(o.valorMensal, MAX_ALUGUEL_MENSAL),
    condoIptu: num(o.condoIptu, MAX_ALUGUEL_MENSAL),
    condoCobranca: cobranca(o.condoCobranca),
    contas: num(o.contas, MAX_ALUGUEL_MENSAL),
    contasCobranca: cobranca(o.contasCobranca),
    mesesOcupados: num(o.mesesOcupados, 12),
    prazoMedioMeses: prazo === 0 || (PRAZOS_SIMULADOR as readonly number[]).includes(prazo ?? -1) ? prazo : null,
    valorImovel: num(o.valorImovel, MAX_INVESTIMENTO * 10),
    investimentoMobilia: num(o.investimentoMobilia, MAX_INVESTIMENTO),
    reposicaoPct: num(o.reposicaoPct, 100),
    tradicional: {
      valorMensal: num(t.valorMensal, MAX_ALUGUEL_MENSAL),
      mesesVazios: num(t.mesesVazios, 12),
      taxaAdmPct: num(t.taxaAdmPct, 100),
      intermediacaoACadaMeses: num(t.intermediacaoACadaMeses, 120),
    },
    rendimentoPct: num(o.rendimentoPct, 100),
    variacaoValorPct: num(o.variacaoValorPct, 100),
  };
  const valores = [...Object.values(e).filter((v) => typeof v !== "object" || v === null), ...Object.values(e.tradicional)];
  return valores.some((v) => v === null) ? null : (e as EntradaImovel);
}

export function imoveisAtivosDoPedido(x: unknown): number | null {
  return typeof x === "number" && Number.isInteger(x) && x >= 1 && x <= MAX_IMOVEIS_ATIVOS ? x : null;
}

// ── O link ─────────────────────────────────────────────────────────────────────────────────────────────────────────
/** 128 bits aleatórios em base64url (22 caracteres): o link não se adivinha nem se percorre. */
export const TOKEN_RE = /^[A-Za-z0-9_-]{22}$/;

export function novoToken(aleatorio: (n: number) => Uint8Array): string {
  return Buffer.from(aleatorio(16)).toString("base64url");
}

export const hrefDaSimulacao = (token: string): string => `/simulacoes/${token}`;

/** PROPOSTA DE TEXTO (E1362): a mensagem do WhatsApp, só com o link (nenhum número de telefone). */
export function linkWhatsappDaSimulacao(urlAbsoluta: string): string {
  return `https://wa.me/?text=${encodeURIComponent(`Veja a simulação do meu imóvel na Viva Nomads: ${urlAbsoluta}`)}`;
}

/**
 * E1392: o botão do WhatsApp da página PÚBLICA (/simulacoes/[token]), para qualquer visitante, com ou sem sessão. Quem
 * reencaminha não é o dono, por isso a frase não diz "meu imóvel". Texto final, aprovado pelo Gerente (ORDEM-DUET-2292,
 * 10/12/2026). Só o link, sem telefone.
 */
export function linkWhatsappDaPaginaPublica(urlAbsoluta: string): string {
  return `https://wa.me/?text=${encodeURIComponent(`Veja esta simulação de imóvel na Viva Nomads: ${urlAbsoluta}`)}`;
}

// ── A folha guardada: lida de volta do banco com a mesma forma, nada além ──────────────────────────────────────────
const texto = (x: unknown, max: number): string | null => (typeof x === "string" && x.length > 0 && x.length <= max ? x : null);
function linhas(x: unknown, maxLinhas: number): LinhaSimulacao[] | null {
  if (!Array.isArray(x) || x.length > maxLinhas) return null;
  const out: LinhaSimulacao[] = [];
  for (const l of x) {
    const label = texto((l as LinhaSimulacao | null)?.label, 200);
    const valor = texto((l as LinhaSimulacao | null)?.valor, 200);
    if (label === null || valor === null) return null;
    out.push({ label, valor });
  }
  return out;
}

export function folhaGuardada(x: unknown): FolhaSimulacao | null {
  if (!x || typeof x !== "object") return null;
  const o = x as Record<string, unknown>;
  if (o.titulo !== TITULO_EXEMPLO && o.titulo !== TITULO_IMOVEL) return null;
  const subtitulo = o.subtitulo === undefined ? undefined : texto(o.subtitulo, 300);
  const entradas = linhas(o.entradas, 20);
  const resultados = linhas(o.resultados, 20);
  const cenarios = o.cenarios === undefined ? undefined : linhas(o.cenarios, 5);
  if (subtitulo === null || !entradas || !resultados || cenarios === null) return null;
  let acumulado: FolhaSimulacao["acumulado"];
  if (o.acumulado !== undefined) {
    const a = o.acumulado as { cabecalho?: unknown; linhas?: unknown } | null;
    const cab = Array.isArray(a?.cabecalho) && a.cabecalho.length === 4 && a.cabecalho.every((c) => texto(c, 40) !== null) ? (a.cabecalho as string[]) : null;
    const lin =
      Array.isArray(a?.linhas) && a.linhas.length <= 30 && a.linhas.every((l) => Array.isArray(l) && l.length === 4 && l.every((c) => texto(c, 60) !== null))
        ? (a.linhas as string[][])
        : null;
    if (!cab || !lin) return null;
    acumulado = { cabecalho: [...cab], linhas: lin.map((l) => [...l]) };
  }
  return {
    titulo: o.titulo,
    ...(subtitulo !== undefined ? { subtitulo } : {}),
    entradas,
    resultados,
    ...(cenarios !== undefined ? { cenarios } : {}),
    ...(acumulado !== undefined ? { acumulado } : {}),
  };
}
