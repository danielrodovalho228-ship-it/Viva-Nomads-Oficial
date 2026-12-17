/*
  E1418 F1 — os passos do formulário do pedido de moradia (regras PURAS).
  O começo → 1 Onde e quando → 2 Quanto e quem vai → 3 Os motivos (opcional) → Rever e publicar.
  Cidade, período e orçamento são obrigatórios, como já em produção; a revisão confere tudo outra vez.
*/

/** Os passos de preencher (o começo e a revisão não contam). */
export const TOTAL_PASSOS = 3;
export const PASSO_COMECO = 0;
export const PASSO_REVER = 4;

/** E1418 conformidade (mockup …-desktop.html, d1): a nota do cartão «É isto que os proprietários veem». */
export const NOTA_O_QUE_VEEM = "Sem telefone, sem e-mail. Quem combina é avisado no sino e no e-mail das 9h.";

const MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];

function partes(iso: string): [number, number, number] | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso ?? "");
  return m ? [Number(m[1]), Number(m[2]), Number(m[3])] : null;
}

/** A saída: a entrada mais os meses. No fim do mês, fica no último dia do mês de chegada. */
export function saidaDoPedido(inicioISO: string, meses: number): string {
  const p = partes(inicioISO);
  if (!p || !(meses >= 1)) return "";
  const [a, m, d] = p;
  const alvo = new Date(Date.UTC(a, m - 1 + Math.round(meses), 1));
  const ultimo = new Date(Date.UTC(alvo.getUTCFullYear(), alvo.getUTCMonth() + 1, 0)).getUTCDate();
  alvo.setUTCDate(Math.min(d, ultimo));
  return alvo.toISOString().slice(0, 10);
}

export function dataPorExtenso(iso: string): string {
  const p = partes(iso);
  return p ? `${p[2]} de ${MESES[p[1] - 1]} de ${p[0]}` : "";
}

/** E1418 conformidade (mockup, tela 2): a Saída diz a data por extenso e os meses; sem a entrada, só os meses. */
export function rotuloSaida(inicioISO: string, meses: number): string {
  const n = `${meses} ${meses === 1 ? "mês" : "meses"}`;
  const saida = saidaDoPedido(inicioISO, meses);
  return saida ? `${dataPorExtenso(saida)} · ${n}` : n;
}

function ddmm(iso: string): string {
  const p = partes(iso);
  return p ? `${String(p[2]).padStart(2, "0")}/${String(p[1]).padStart(2, "0")}` : "";
}

/** "10/12 a 10/04 · 4 meses". */
export function periodoCurto(inicioISO: string, meses: number): string {
  const saida = saidaDoPedido(inicioISO, meses);
  if (!saida) return "";
  return `${ddmm(inicioISO)} a ${ddmm(saida)} · ${meses} ${meses === 1 ? "mês" : "meses"}`;
}

/** A cidade sempre com o estado; sem estado, nada (nunca se adivinha entre homónimas). */
export function cidadeComEstado(cidade: string, uf: string): string {
  return cidade && uf ? `${cidade} · ${uf}` : "";
}

export function quemVaiTexto(q: { ocupantes: number; criancas: boolean; pets: boolean; portePet: string }): string {
  const partesTexto = [`${q.ocupantes} ${q.ocupantes === 1 ? "pessoa" : "pessoas"}`];
  if (q.criancas) partesTexto.push("com crianças");
  if (q.pets) partesTexto.push(q.portePet ? `1 pet ${q.portePet === "medio" ? "médio" : q.portePet}` : "com pet");
  return partesTexto.join(" · ");
}

export type CamposObrigatorios = { cidadeEscolhida: boolean; dataInicio: string; orcamento: number };

/** O que trava o "Continuar" de cada passo (null = pode seguir). Os motivos (passo 3) nunca travam. */
export function erroDoPasso(passo: number, c: CamposObrigatorios): string | null {
  const ondeQuando = !c.cidadeEscolhida
    ? "Escolha a cidade na lista de sugestões."
    : !c.dataInicio
      ? "Escolha a data de entrada."
      : null;
  const quanto = c.orcamento > 0 ? null : "Diga até quanto pode pagar por mês.";
  if (passo === 1) return ondeQuando;
  if (passo === 2) return quanto;
  if (passo === PASSO_REVER) return ondeQuando ?? quanto;
  return null;
}

/** O aviso da revisão: avisa, nunca trava. Só quando a contagem de hoje diz que nenhuma casa combina. */
export function avisoSemTravar(combinam: number | null, cidade: string): string | null {
  if (combinam == null || combinam > 0) return null;
  return `Um aviso, sem travar: hoje nenhuma casa em ${cidade} combina com tudo o que pediu. O pedido publica na mesma. Se ninguém responder, subir o orçamento ou alargar as datas costuma ajudar.`;
}

/**
 * Fence 4 do E1418: as cidades do formulário vêm da configuração de cidades activas (cidades_liberadas). As activas
 * entram primeiro e marcadas. As outras continuam na lista, porque o pedido numa cidade nova é aceite (o convite já
 * existe). A comparação é por nome E estado.
 */
export function ativasPrimeiro<T extends { cidade: string; uf: string }>(
  sugestoes: readonly T[],
  ativas: readonly { cidade: string; uf: string }[],
  limite: number,
): (T & { ativa: boolean })[] {
  const chave = (c: { cidade: string; uf: string }) => `${c.uf}|${c.cidade.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase()}`;
  const set = new Set(ativas.map(chave));
  const marcadas = sugestoes.map((s) => ({ ...s, ativa: set.has(chave(s)) }));
  return [...marcadas.filter((s) => s.ativa), ...marcadas.filter((s) => !s.ativa)].slice(0, Math.max(0, limite));
}
