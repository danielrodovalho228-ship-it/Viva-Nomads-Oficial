import "server-only";
/*
  ORDEM-2403, adendo (classe B; decisão do coordenador de 11/12/2026) — os valores fixam-se na ACEITAÇÃO, não na primeira
  assinatura. Servidor (cliente de serviço). As regras puras estão em valores-do-aceite.ts.
   - guardarCopiaDoAceite: no aceite da candidatura sem proposta, a cópia do anúncio (valores_do_aceite, 0390), uma vez.
   - lerValoresDoAceite: os extras aceites do contrato — da versão aceite da proposta, ou da cópia da candidatura.
   - extrasParaCongelar: o que a 1.ª assinatura congela (e o resumo mostra antes dela): os aceites; sem eles (contrato
     anterior à regra: candidatura aceite antes da 0390), os do anúncio, como antes.
   - aluguelSemProposta: o aluguel do contrato sem proposta — o da cópia do aceite; sem cópia, o do anúncio, SÓ se o aceite
     for anterior à marca da 0390 (#4563, ponto 8). Posterior sem cópia lança AceiteSemCopia; tratarAceiteSemCopia
     desfaz o aceite (condicional), cria o alerta no admin e devolve a frase que pede o aceite outra vez.
   - contarAceitesPorAssinar: as aceites do imóvel ainda sem nenhuma assinatura (o aviso do editor).
   - lerPreparacaoDosAceites: a limpeza de preparo guardada no aceite (ponto 7c, 0394), para o contrato sem proposta.
  Leitura que falha lança ValoresDoAceiteIlegiveis: nada se congela nem se grava de outra fonte.
*/
import { copiaDoAnuncio, valoresDaCopia, valoresDaVersao, type ExtrasDoAceite } from "@/lib/contrato/valores-do-aceite";
import { ASSUNTO_ALERTA_ACEITE_SEM_COPIA, MSG_ACEITE_SEM_COPIA, aceiteDepoisDaMarca, corpoDoAlertaAceiteSemCopia } from "@/lib/contrato/aceite-sem-copia";

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- o cliente do banco, real ou o falso das travas
type Db = any;

export class ValoresDoAceiteIlegiveis extends Error {}

/**
 * #4563, ponto 8: candidatura aceite DEPOIS da marca da 0390 (ou em momento ausente ou ilegível) sem a cópia do aceite.
 * `aceitoEm`: o momento lido (string, ou null quando a coluna está vazia); undefined = não se conseguiu ler.
 */
export class AceiteSemCopia extends Error {
  readonly aceitoEm: string | null | undefined;
  constructor(aceitoEm: string | null | undefined, motivo: string) {
    super(motivo);
    this.aceitoEm = aceitoEm;
  }
}

/** A tabela ainda não existe (banco antes da 0390): o Postgres (42P01) ou o PostgREST (PGRST205). */
const tabelaAusente = (e: { code?: string } | null | undefined) => e?.code === "42P01" || e?.code === "PGRST205";
/** A coluna ainda não existe (banco antes da 0394): o Postgres (42703) ou o PostgREST (PGRST204). */
const colunaAusente = (e: { code?: string } | null | undefined) => e?.code === "42703" || e?.code === "PGRST204";

/** A limpeza de preparo do anúncio, como se guarda na cópia: o valor, ou 0 quando o anúncio não a tem. */
const preparoDoAnuncio = (v: unknown) => (Number.isFinite(Number(v)) && Number(v) > 0 ? Math.round(Number(v) * 100) / 100 : 0);

export type FonteDosExtras = "proposta" | "aceite" | "anuncio";

/** A cópia do anúncio no aceite da candidatura. true = guardada (ou já guardada antes: a primeira fica). */
export async function guardarCopiaDoAceite(db: Db, leadId: string, propertyId: string): Promise<boolean> {
  const { data: p, error } = await db
    .from("properties")
    .select("monthly_price, condo_fee, utilities_mode, utilities_estimate, limpeza_estadia, prep_fee")
    .eq("id", propertyId)
    .maybeSingle();
  if (error || !p) return false;
  const copia = copiaDoAnuncio(p);
  if (!copia) return false;
  // Só insere: a tabela não dá UPDATE a ninguém (0390). Repetir o aceite não troca a cópia.
  const gravar = (linha: Record<string, unknown>) => db.from("valores_do_aceite").upsert(linha, { onConflict: "lead_id", ignoreDuplicates: true });
  const { error: erroGrava } = await gravar({ lead_id: leadId, ...copia, limpeza_preparo: preparoDoAnuncio(p.prep_fee) });
  if (!erroGrava) return true;
  // Código novo num banco ainda sem a 0394: a cópia grava-se como antes, sem a limpeza de preparo (vale a do anúncio).
  if (!colunaAusente(erroGrava)) return false;
  const { error: erroSem } = await gravar({ lead_id: leadId, ...copia });
  return !erroSem;
}

/** A cópia do aceite da candidatura (null = sem cópia: candidatura aceite antes da 0390, ou banco sem a 0390). */
async function lerCopia(db: Db, leadId: string) {
  const { data, error } = await db.from("valores_do_aceite").select("aluguel_mensal, condominio, contas_fixas, limpeza_estadia").eq("lead_id", leadId).maybeSingle();
  if (error) {
    if (tabelaAusente(error)) return null;
    throw new ValoresDoAceiteIlegiveis(`valores_do_aceite: ${error.message}`);
  }
  return data ? valoresDaCopia(data) : null;
}

/** Os extras aceites do contrato. null = contrato sem proposta e sem cópia (anterior à regra). */
export async function lerValoresDoAceite(db: Db, c: { lead_id?: string | null; proposta_id?: string | null }): Promise<(ExtrasDoAceite & { fonte: "proposta" | "aceite" }) | null> {
  if (c.proposta_id) {
    const { data: p, error } = await db.from("propostas").select("versao_atual").eq("id", c.proposta_id).maybeSingle();
    if (error || !p) throw new ValoresDoAceiteIlegiveis(`propostas: ${error?.message ?? "não encontrada"}`);
    // A versão ATUAL é a aceita: o aceite só passa com a versão atual e a proposta em aberto, e a contraproposta só avança
    // a versão com a proposta ainda em aberto (o mesmo update condicional) — depois do aceite, a versão atual não muda.
    const { data: v, error: erroV } = await db
      .from("proposta_versoes")
      .select("condominio, consumo, limpezas_mes, valor_limpeza")
      .eq("proposta_id", c.proposta_id)
      .eq("versao", p.versao_atual)
      .maybeSingle();
    if (erroV || !v) throw new ValoresDoAceiteIlegiveis(`proposta_versoes: ${erroV?.message ?? "não encontrada"}`);
    return { fonte: "proposta", ...valoresDaVersao(v) };
  }
  if (!c.lead_id) return null;
  const copia = await lerCopia(db, c.lead_id);
  return copia ? { fonte: "aceite", outrosCustosMes: copia.outrosCustosMes, limpezaEstadia: copia.limpezaEstadia } : null;
}

/**
 * O que a 1.ª assinatura congela e o resumo mostra antes dela: os extras aceites. `doAnuncio` é o caminho de antes (os
 * do anúncio do dia), só para o contrato anterior à regra.
 */
export async function extrasParaCongelar(
  db: Db,
  c: { lead_id?: string | null; proposta_id?: string | null },
  doAnuncio: () => Promise<ExtrasDoAceite>,
): Promise<ExtrasDoAceite & { fonte: FonteDosExtras }> {
  const aceite = await lerValoresDoAceite(db, c);
  if (aceite) return { fonte: aceite.fonte, outrosCustosMes: aceite.outrosCustosMes, limpezaEstadia: aceite.limpezaEstadia };
  const a = await doAnuncio();
  return { fonte: "anuncio", outrosCustosMes: a.outrosCustosMes, limpezaEstadia: a.limpezaEstadia };
}

/**
 * O aluguel do contrato sem proposta: o da cópia do aceite; sem cópia, o do anúncio SÓ para o aceite anterior à marca
 * da 0390. Aceite posterior (ou de momento ausente ou ilegível) sem cópia lança AceiteSemCopia: nenhum contrato nasce.
 */
export async function aluguelSemProposta(db: Db, leadId: string, doAnuncio: number): Promise<number> {
  const copia = await lerCopia(db, leadId);
  if (!copia) await exigirAceiteAnteriorAMarca(db, leadId);
  return copia && copia.aluguelMensal > 0 ? copia.aluguelMensal : doAnuncio;
}

/** Sem cópia, só segue o aceite anterior à marca da 0390. Falha de leitura do momento = posterior (fecha a porta). */
async function exigirAceiteAnteriorAMarca(db: Db, leadId: string): Promise<void> {
  const { data, error } = await db.from("leads").select("accepted_at").eq("id", leadId).maybeSingle();
  if (error) throw new AceiteSemCopia(undefined, `momento do aceite ilegível (${String(error.message ?? error.code ?? "erro")})`);
  const lido = (data as { accepted_at?: unknown } | null)?.accepted_at;
  if (!aceiteDepoisDaMarca(lido)) return;
  const aceitoEm = typeof lido === "string" ? lido : lido == null && data ? null : undefined;
  throw new AceiteSemCopia(aceitoEm, aceitoEm === undefined ? "momento do aceite ilegível" : "aceite depois da 0390 sem a cópia dos valores do aceite");
}

/** Janela do filtro de repetidos do alerta "não desfeito": a mesma candidatura não gera outro P1 dentro dela. */
const JANELA_DO_ALERTA_MS = 24 * 3_600_000;

/**
 * Já há, nas últimas 24 horas, um alerta deste assunto sobre esta candidatura? Cada nova tentativa do fecho de uma
 * candidatura que não se desfez (contrato existente, momento ilegível, falha ao desfazer) não grava outro P1. Leitura
 * que falha: não (antes um aviso repetido que um perdido).
 */
async function jaAvisadoHaPouco(db: Db, leadId: string): Promise<boolean> {
  try {
    const { data, error } = await db
      .from("avisos_daniel")
      .select("corpo")
      .eq("assunto", ASSUNTO_ALERTA_ACEITE_SEM_COPIA)
      .gte("criado_em", new Date(Date.now() - JANELA_DO_ALERTA_MS).toISOString());
    if (error) return false;
    return ((data ?? []) as { corpo?: unknown }[]).some((a) => typeof a.corpo === "string" && a.corpo.startsWith(`A candidatura ${leadId} `));
  } catch {
    return false;
  }
}

/**
 * O caso raro tratado: desfaz o aceite (só este: aceite, o mesmo accepted_at, e sem contrato desta candidatura), cria o
 * alerta no admin com o erro e devolve a frase da tela. Sem o momento lido, não desfaz às cegas (o alerta diz isso).
 */
export async function tratarAceiteSemCopia(db: Db, leadId: string, e: AceiteSemCopia): Promise<string> {
  let desfeito = false;
  if (e.aceitoEm !== undefined) {
    try {
      const { data: contratos, error: erroContratos } = await db.from("contratos").select("id").eq("lead_id", leadId);
      if (!erroContratos && (contratos ?? []).length === 0) {
        let q = db
          .from("leads")
          .update({ status: "new", accepted_at: null, decided_by: null, accepted_plan: null, accepted_commission_rate: null, accepted_commission_origem: null, accepted_commission_faixa: null })
          .eq("id", leadId)
          .eq("status", "accepted");
        q = e.aceitoEm === null ? q.is("accepted_at", null) : q.eq("accepted_at", e.aceitoEm);
        const { data: desfeitas, error: erroDesfaz } = await q.select("id");
        desfeito = !erroDesfaz && (desfeitas ?? []).length === 1;
      }
    } catch {
      desfeito = false;
    }
  }
  console.error("[contrato] aceite sem a cópia dos valores", leadId, desfeito ? "desfeito" : "não desfeito");
  if (!desfeito && (await jaAvisadoHaPouco(db, leadId))) return MSG_ACEITE_SEM_COPIA;
  await Promise.resolve(
    db.from("avisos_daniel").insert({ assunto: ASSUNTO_ALERTA_ACEITE_SEM_COPIA, corpo: corpoDoAlertaAceiteSemCopia(leadId, e.aceitoEm, e.message, desfeito), prioridade: "P1" }),
  ).then(
    (r: { error?: unknown } | undefined) => r?.error && console.error("[contrato] alerta do aceite sem cópia não gravou"),
    () => console.error("[contrato] alerta do aceite sem cópia não gravou"),
  );
  return MSG_ACEITE_SEM_COPIA;
}

const assinado = (c: { assinado_proprietario_em?: unknown; assinado_inquilino_em?: unknown }) => !!(c.assinado_proprietario_em || c.assinado_inquilino_em);

/** As aceites do imóvel ainda sem assinatura nenhuma: propostas aceites e candidaturas aceites com a cópia. Falha lança. */
export async function contarAceitesPorAssinar(db: Db, propertyId: string): Promise<number> {
  const [{ data: propostas, error: e1 }, { data: leads, error: e2 }, { data: contratos, error: e3 }] = await Promise.all([
    db.from("propostas").select("id, lead_id").eq("property_id", propertyId).in("status", ["aceita", "em_contrato"]),
    db.from("leads").select("id").eq("property_id", propertyId).eq("status", "accepted"),
    db.from("contratos").select("lead_id, proposta_id, assinado_proprietario_em, assinado_inquilino_em").eq("property_id", propertyId),
  ]);
  if (e1 || e2 || e3) throw new ValoresDoAceiteIlegiveis("aceites por assinar");
  const cs = (contratos ?? []) as { lead_id: string | null; proposta_id: string | null; assinado_proprietario_em?: unknown; assinado_inquilino_em?: unknown }[];
  const porProposta = ((propostas ?? []) as { id: string }[]).filter((p) => !cs.some((c) => c.proposta_id === p.id && assinado(c))).length;
  const ids = ((leads ?? []) as { id: string }[]).map((l) => l.id);
  let porCandidatura = 0;
  if (ids.length) {
    const { data: copias, error: e4 } = await db.from("valores_do_aceite").select("lead_id").in("lead_id", ids);
    if (e4 && !tabelaAusente(e4)) throw new ValoresDoAceiteIlegiveis("aceites por assinar");
    porCandidatura = ((copias ?? []) as { lead_id: string }[]).filter((x) => !cs.some((c) => c.lead_id === x.lead_id && !c.proposta_id && assinado(c))).length;
  }
  return porProposta + porCandidatura;
}

/**
 * Ponto 7c (0394): a limpeza de preparo guardada no aceite de cada candidatura — lead_id → valor. Fica de fora a cópia
 * anterior à 0394 (null) e a candidatura sem cópia: nelas vale a do anúncio, como antes. Tabela ou coluna ausentes
 * (banco antes da 0390/0394): vazio. Outra falha lança ValoresDoAceiteIlegiveis.
 */
export async function lerPreparacaoDosAceites(db: Db, leadIds: string[]): Promise<Map<string, number>> {
  const out = new Map<string, number>();
  if (leadIds.length === 0) return out;
  const { data, error } = await db.from("valores_do_aceite").select("lead_id, limpeza_preparo").in("lead_id", leadIds);
  if (error) {
    if (tabelaAusente(error) || colunaAusente(error)) return out;
    throw new ValoresDoAceiteIlegiveis(`valores_do_aceite (limpeza de preparo): ${error.message}`);
  }
  for (const l of (data ?? []) as { lead_id: string; limpeza_preparo: number | string | null }[]) {
    if (l.limpeza_preparo == null) continue;
    const v = Number(l.limpeza_preparo);
    if (Number.isFinite(v) && v >= 0) out.set(l.lead_id, v);
  }
  return out;
}
