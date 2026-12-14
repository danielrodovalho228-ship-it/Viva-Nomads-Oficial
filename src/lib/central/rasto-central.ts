/*
  Central da equipe, fatia 4e — "Investigações e rasto" (mockup central-equipe-sequencia-completa, tela 15, aprovado pelo
  Daniel em 12/12/2026). PURO (node --test). O caso de um contrato, por ordem, numa linha só: o contrato, as assinaturas,
  os pagamentos declarados e confirmados, as vistorias seladas, a devolução da caução, o encerramento e o que a equipe fez
  e viu (registo de acções, 0396/0405). Nunca as conversas privadas entre morador e proprietário (cerca 2).
  Ver também é um acto: abrir o caso e exportá-lo ficam no registo; sem o registo, o caso não abre.
*/

export const TEXTO_RASTO_CONTEXTO = "Procurar por um contrato e ver o caso inteiro, por ordem, numa linha só.";
export const TEXTO_RASTO_REGRAS =
  "Entram o contrato e as assinaturas, os pagamentos declarados e confirmados, as vistorias, a devolução da caução e o que a equipe fez e viu. Entra também quem da equipe abriu o caso, porque ver também é um acto. Nada se edita nem se apaga. As conversas privadas entre morador e proprietário nunca entram.";
export const TEXTO_RASTO_EXPORTAR =
  "Exportar junta a linha inteira num ficheiro, com as datas e os nomes como estão no registo. Ver esta tela e exportar também ficam registados.";
export const TEXTO_RASTO_RESTRITO = "As investigações abrem dados de pessoas. O seu acesso é de observador: vê as filas e a saúde, sem abrir casos.";
export const TEXTO_RASTO_SEM_REGISTO = "Não foi possível registar a consulta, e por isso o caso não abre. Tente de novo daqui a pouco.";

const RE_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const RE_REF = /^VN-CT-([0-9A-F]{8})$/;

/** O que se procura: o id do contrato ou o número público ("VN-CT-11281A61"); o resto, nada. */
export function lerBuscaDoCaso(v: string | string[] | undefined): { id: string } | { ref: string } | null {
  if (typeof v !== "string") return null;
  const t = v.trim();
  if (RE_UUID.test(t.toLowerCase())) return { id: t.toLowerCase() };
  const u = t.toUpperCase().replace(/\s+/g, "");
  if (RE_REF.test(u)) return { ref: u };
  if (/^[0-9A-F]{8}$/.test(u)) return { ref: `VN-CT-${u}` };
  return null;
}

export type ContratoDoCaso = {
  id: string;
  created_at: string;
  assinado_proprietario_em: string | null;
  assinado_inquilino_em: string | null;
  encerrado_em: string | null;
};
export type PagamentoDoCaso = {
  tipo: string;
  valor: number | string;
  forma: string;
  created_at: string;
  confirmado_em: string | null;
  anulado_em: string | null;
};
export type VistoriaDoCaso = { tipo: string; selada_em: string | null };
export type AcertoDoCaso = { valor_devolvido: number | string | null; created_at: string; confirmado_em: string | null; status: string };
export type AcaoDoCaso = { acao: string; autor_nome: string; motivo: string | null; criado_em: string };

export type EventoDoCaso = { quando: string; titulo: string; detalhe: string; da_equipe: boolean };

/** Quantas entradas de cada parte do caso se lêem, no máximo (as mais recentes). */
export const LIMITE_DO_CASO = 500;
/** Uma parte do caso (o registo, os pagamentos…) com o total que há e as entradas que entraram na linha. */
export type CorteDoCaso = { o_que: string; total: number; mostrados: number };

/** O aviso de que o caso não cabe inteiro (Pista 3, #4658: o rasto nunca sai incompleto em silêncio). null: cabe. */
export function avisoDeCorte(cortes: readonly CorteDoCaso[]): string | null {
  const c = cortes.filter((x) => x.total > x.mostrados);
  if (!c.length) return null;
  return `O caso não cabe inteiro nesta linha: ${c.map((x) => `do ${x.o_que}, mostram-se as ${x.mostrados} entradas mais recentes de ${x.total}`).join("; ")}. As mais antigas ficam de fora.`;
}

const FORMAS: Record<string, string> = { pix: "Pix", boleto: "Boleto", transferencia: "Transferência", dinheiro: "Dinheiro", outro: "Outra forma" };
const ROTULO_ACAO: Record<string, string> = { caso_consultado: "Caso aberto pela equipe", caso_exportado: "Caso exportado pela equipe" };

export function reaisDoCaso(v: number | string | null): string {
  const n = Number(v ?? 0);
  return "R$ " + n.toLocaleString("pt-BR", { minimumFractionDigits: Number.isInteger(n) ? 0 : 2, maximumFractionDigits: 2 });
}

/** A linha do tempo do caso, da mais antiga para a mais nova (no mesmo instante, a ordem de entrada). */
export function eventosDoCaso(i: {
  contrato: ContratoDoCaso;
  pagamentos: readonly PagamentoDoCaso[];
  vistorias: readonly VistoriaDoCaso[];
  acertos: readonly AcertoDoCaso[];
  acoes: readonly AcaoDoCaso[];
}): EventoDoCaso[] {
  const ev: EventoDoCaso[] = [];
  const poe = (quando: string | null | undefined, titulo: string, detalhe: string, da_equipe = false) => {
    if (quando) ev.push({ quando, titulo, detalhe, da_equipe });
  };
  const c = i.contrato;
  poe(c.created_at, "Contrato criado", "Na plataforma");
  poe(c.assinado_proprietario_em, "Contrato assinado", "Pelo proprietário");
  poe(c.assinado_inquilino_em, "Contrato assinado", "Pelo morador");
  for (const p of i.pagamentos) {
    const o_que = `${p.tipo === "caucao" ? "Caução" : "Aluguel"} · ${reaisDoCaso(p.valor)} · ${FORMAS[p.forma] ?? p.forma}`;
    poe(p.created_at, "Pagamento declarado", `${o_que} · pelo proprietário`);
    poe(p.confirmado_em, "Pagamento confirmado", `${o_que} · pelo morador`);
    poe(p.anulado_em, "Pagamento anulado", o_que);
  }
  for (const v of i.vistorias) poe(v.selada_em, `Vistoria de ${v.tipo === "saida" ? "saída" : "entrada"} assinada`, "Pelos dois lados");
  for (const a of i.acertos) {
    poe(a.created_at, "Devolução da caução registada", `${reaisDoCaso(a.valor_devolvido)} · pelo proprietário`);
    poe(a.confirmado_em, "Devolução da caução confirmada", `${reaisDoCaso(a.valor_devolvido)} · pelo morador`);
  }
  poe(c.encerrado_em, "Contrato encerrado", "Na plataforma");
  for (const a of i.acoes) {
    const base = `por ${a.autor_nome}`;
    poe(a.criado_em, ROTULO_ACAO[a.acao] ?? a.acao, a.motivo ? `${base} · motivo: ${a.motivo}` : base, true);
  }
  return ev.map((e, k) => ({ e, k })).sort((a, b) => (a.e.quando < b.e.quando ? -1 : a.e.quando > b.e.quando ? 1 : a.k - b.k)).map((x) => x.e);
}

const fmt = new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });

/** "06/11/2026 14:03" (Brasília). */
export function quandoNoCaso(iso: string): string {
  return fmt.format(new Date(iso)).replace(",", "");
}

/** Uma célula do CSV: entre aspas quando precisa; o que começa por = + - @ ganha um apóstrofo (nunca vira fórmula). */
export function celula(v: string): string {
  const s = /^[=+\-@\t\r]/.test(v) ? `'${v}` : v;
  return /[";\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

/** O ficheiro do caso: CSV com ";" (abre no Excel em português), uma linha por evento, as datas em Brasília. */
export function csvDoCaso(ref: string, eventos: readonly EventoDoCaso[], exportadoEm: string, exportadoPor: string, aviso: string | null = null): string {
  const linhas = [
    `Caso;${celula(ref)}`,
    `Exportado em;${quandoNoCaso(exportadoEm)} (Brasília)`,
    `Exportado por;${celula(exportadoPor)}`,
    ...(aviso ? [`Aviso;${celula(aviso)}`] : []),
    "",
    "Quando (Brasília);O quê;Detalhe;Da equipe",
    ...eventos.map((e) => [quandoNoCaso(e.quando), celula(e.titulo), celula(e.detalhe), e.da_equipe ? "sim" : "não"].join(";")),
  ];
  return "\uFEFF" + linhas.join("\r\n") + "\r\n";
}

export function nomeDoFicheiroDoCaso(ref: string, dia: string): string {
  return `caso-${ref.toLowerCase()}-${dia}.csv`;
}
