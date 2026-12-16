import "server-only";
/*
  Central da equipe, fatia 1a: as contagens de "O dia, de relance", lidas das filas reais. As contas de teste e as da
  equipe (admin) ficam fora do número (cerca 3) e aparecem à parte. Uma leitura que falha dá null (a tela mostra "—"),
  nunca um zero que não é verdade.
*/
import type { createAdminClient } from "@/lib/supabase/admin";
import { credenciamentosADecidir } from "@/lib/data/avaliadores-contagens";
import { separarContasDeTeste } from "@/lib/vistoria/contagens-da-central";
import type { ChaveEntrada } from "./inicio-central";

type Admin = NonNullable<ReturnType<typeof createAdminClient>>;

export interface ContagemDoDia {
  reais: number;
  fora: number;
  maisAntigoEm: string | null;
}
export type ContagensDoDia = Partial<Record<ChaveEntrada, ContagemDoDia | null>>;

/** As contas que nunca entram no número: as de teste e as da equipe. */
export async function contasForaDoNumero(admin: Admin, teste: ReadonlySet<string>): Promise<Set<string>> {
  const fora = new Set(teste);
  const { data, error } = await admin.from("profiles").select("id").eq("role", "admin").limit(1000);
  if (error) throw new Error("Não foi possível ler as contas da equipe.");
  for (const p of (data ?? []) as { id: string }[]) fora.add(p.id);
  return fora;
}

function contar<T>(linhas: readonly T[], conta: (l: T) => string | null | undefined, desde: (l: T) => string | null | undefined, fora: ReadonlySet<string>): ContagemDoDia {
  const c = separarContasDeTeste(linhas, conta, desde, fora);
  return { reais: c.n, fora: c.deTeste.length, maisAntigoEm: c.maisAntigoEm };
}

async function revisoes(admin: Admin, fora: ReadonlySet<string>): Promise<ContagemDoDia | null> {
  const { data, error } = await admin
    .from("revisoes_anuncio")
    .select("owner_id, enviado_em")
    .eq("estado", "aguardando")
    .order("enviado_em", { ascending: true })
    .limit(2000);
  if (error) return null;
  return contar((data ?? []) as { owner_id: string; enviado_em: string }[], (r) => r.owner_id, (r) => r.enviado_em, fora);
}

/** Documentos e matrículas por rever: a mesma fila de /admin/documentos (o mesmo documento em duas linhas conta uma vez). */
async function documentos(admin: Admin, fora: ReadonlySet<string>): Promise<ContagemDoDia | null> {
  const [docs, mats] = await Promise.all([
    admin
      .from("qualification_checklists")
      .select("owner_id, property_id, document_path, document_uploaded_at, created_at")
      .eq("document_status", "pending")
      .limit(2000),
    admin
      .from("property_ownership_checks")
      .select("user_id, criada_em")
      .in("resultado", ["em_revisao", "provavel"])
      .is("revisado_em", null)
      .limit(2000),
  ]);
  if (docs.error || mats.error) return null;
  const vistos = new Set<string>();
  const linhas: { conta: string | null; desde: string | null }[] = [];
  for (const d of (docs.data ?? []) as { owner_id: string; property_id: string | null; document_path: string | null; document_uploaded_at: string | null; created_at: string }[]) {
    const chave = `${d.owner_id}|${d.property_id ?? ""}|${d.document_path ?? ""}`;
    if (vistos.has(chave)) continue;
    vistos.add(chave);
    linhas.push({ conta: d.owner_id, desde: d.document_uploaded_at ?? d.created_at });
  }
  for (const m of (mats.data ?? []) as { user_id: string | null; criada_em: string | null }[]) linhas.push({ conta: m.user_id, desde: m.criada_em });
  return contar(linhas, (l) => l.conta, (l) => l.desde, fora);
}

/** Fale com a Viva: as conversas de atendimento à espera da equipe (não as que esperam a pessoa), sem simulação. */
async function fale(admin: Admin, fora: ReadonlySet<string>): Promise<ContagemDoDia | null> {
  const { data, error } = await admin
    .from("chamados")
    .select("usuario_id, criado_em")
    .eq("tipo", "suporte")
    .eq("simulacao", false)
    .in("status", ["aberto", "em_andamento"])
    .order("criado_em", { ascending: true })
    .limit(2000);
  if (error) return null;
  return contar((data ?? []) as { usuario_id: string | null; criado_em: string }[], (c) => c.usuario_id, (c) => c.criado_em, fora);
}

/** Contestações: as divergências entre morador e proprietário por decidir (a fila "Contestações para decidir"). */
async function contestacoes(admin: Admin, fora: ReadonlySet<string>): Promise<ContagemDoDia | null> {
  const { data, error } = await admin
    .from("conforto_pendencias")
    .select("contestada_em, aberta_em, properties!inner(owner_id)")
    .eq("status", "contestada")
    .limit(2000);
  if (error) return null;
  type Linha = { contestada_em: string | null; aberta_em: string | null; properties: { owner_id: string } | { owner_id: string }[] };
  const dono = (l: Linha) => (Array.isArray(l.properties) ? l.properties[0]?.owner_id : l.properties?.owner_id);
  return contar((data ?? []) as unknown as Linha[], dono, (l) => l.contestada_em ?? l.aberta_em, fora);
}

export async function contagensDoDia(admin: Admin, fora: ReadonlySet<string>): Promise<ContagensDoDia> {
  const [revisao, docs, conversas, contestadas, cred] = await Promise.all([
    revisoes(admin, fora).catch(() => null),
    documentos(admin, fora).catch(() => null),
    fale(admin, fora).catch(() => null),
    contestacoes(admin, fora).catch(() => null),
    credenciamentosADecidir(admin, fora).catch(() => null),
  ]);
  return {
    revisao,
    documentos: docs,
    fale: conversas,
    contestacoes: contestadas,
    credenciamento: cred ? { reais: cred.n, fora: cred.deTeste.length, maisAntigoEm: cred.maisAntigoEm } : null,
  };
}
