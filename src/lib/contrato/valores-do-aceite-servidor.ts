import "server-only";
/*
  ORDEM-2403, adendo (classe B; decisão do coordenador de 11/12/2026) — os valores fixam-se na ACEITAÇÃO, não na primeira
  assinatura. Servidor (cliente de serviço). As regras puras estão em valores-do-aceite.ts.
   - guardarCopiaDoAceite: no aceite da candidatura sem proposta, a cópia do anúncio (valores_do_aceite, 0390), uma vez.
   - lerValoresDoAceite: os extras aceites do contrato — da versão aceite da proposta, ou da cópia da candidatura.
   - extrasParaCongelar: o que a 1.ª assinatura congela (e o resumo mostra antes dela): os aceites; sem eles (contrato
     anterior à regra: candidatura aceite antes da 0390), os do anúncio, como antes.
   - aluguelSemProposta: o aluguel do contrato sem proposta — o da cópia do aceite; sem cópia, o do anúncio.
   - contarAceitesPorAssinar: as aceites do imóvel ainda sem nenhuma assinatura (o aviso do editor).
  Leitura que falha lança ValoresDoAceiteIlegiveis: nada se congela nem se grava de outra fonte.
*/
import { copiaDoAnuncio, valoresDaCopia, valoresDaVersao, type ExtrasDoAceite } from "@/lib/contrato/valores-do-aceite";

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- o cliente do banco, real ou o falso das travas
type Db = any;

export class ValoresDoAceiteIlegiveis extends Error {}

/** A tabela ainda não existe (banco antes da 0390): o Postgres (42P01) ou o PostgREST (PGRST205). */
const tabelaAusente = (e: { code?: string } | null | undefined) => e?.code === "42P01" || e?.code === "PGRST205";

export type FonteDosExtras = "proposta" | "aceite" | "anuncio";

/** A cópia do anúncio no aceite da candidatura. true = guardada (ou já guardada antes: a primeira fica). */
export async function guardarCopiaDoAceite(db: Db, leadId: string, propertyId: string): Promise<boolean> {
  const { data: p, error } = await db
    .from("properties")
    .select("monthly_price, condo_fee, utilities_mode, utilities_estimate, limpeza_estadia")
    .eq("id", propertyId)
    .maybeSingle();
  if (error || !p) return false;
  const copia = copiaDoAnuncio(p);
  if (!copia) return false;
  // Só insere: a tabela não dá UPDATE a ninguém (0390). Repetir o aceite não troca a cópia.
  const { error: erroGrava } = await db.from("valores_do_aceite").upsert({ lead_id: leadId, ...copia }, { onConflict: "lead_id", ignoreDuplicates: true });
  return !erroGrava;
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

/** O aluguel do contrato sem proposta: o da cópia do aceite; sem cópia (anterior à regra), o do anúncio. */
export async function aluguelSemProposta(db: Db, leadId: string, doAnuncio: number): Promise<number> {
  const copia = await lerCopia(db, leadId);
  return copia && copia.aluguelMensal > 0 ? copia.aluguelMensal : doAnuncio;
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
