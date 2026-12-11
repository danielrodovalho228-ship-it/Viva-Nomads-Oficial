import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { cartaoDoDinheiro, type CartaoDoDinheiro, type ContratoParaDinheiro } from "@/lib/painel/dinheiro-dono";

/*
  E1425, fatia 1 — as fontes do cartão do dinheiro, lidas no servidor. Sem "use server": função interna.
  O dono vem da SESSÃO; o cliente de serviço só lê contratos de imóveis desse dono (a taxa não sai pela API, 0177).
   • Total contratado ← contrato_blocos (aluguel de cada bloco) + contratos.pets_regras_congeladas (outros custos e
     limpeza do pacote congelados na 1ª assinatura) ou proposta_versoes (o total acordado, versão atual).
   • Taxa da Viva ← cobranca_mensal_parcelas.taxa_viva (a cobrança real de cada mês).
  Nada do imóvel de hoje entra na conta. Qualquer falha de leitura LANÇA: o Início mostra "sem leitura", nunca "R$ 0".
*/

const COLUNAS_CONTRATO = "id, property_id, status, prazo_total_dias, proposta_id, pets_regras_congeladas, assinado_proprietario_em, assinado_inquilino_em";

function exigir<T>(r: { data: T | null; error: { message: string } | null }, fonte: string): T {
  if (r.error) throw new Error(`cartão do dinheiro (${fonte}): ${r.error.message}`);
  return (r.data ?? []) as T;
}

/** Os contratos em vigor ou a começar dos imóveis DO dono, com as fontes congeladas e as cobranças reais da taxa. */
export async function contratosParaDinheiro(admin: SupabaseClient, ownerId: string): Promise<ContratoParaDinheiro[]> {
  if (!ownerId) return [];
  const imoveis = exigir<{ id: string }[]>(await admin.from("properties").select("id").eq("owner_id", ownerId), "imóveis");
  if (imoveis.length === 0) return [];
  const contratos = exigir<Record<string, unknown>[]>(
    await admin.from("contratos").select(COLUNAS_CONTRATO).in("property_id", imoveis.map((i) => i.id)).eq("status", "ativo"),
    "contratos",
  );
  if (contratos.length === 0) return [];
  const ids = contratos.map((c) => String(c.id));
  const propostaIds = [...new Set(contratos.map((c) => c.proposta_id).filter((x): x is string => typeof x === "string" && !!x))];
  const [blocos, parcelas, propostas, versoes] = await Promise.all([
    admin.from("contrato_blocos").select("contrato_id, meses, inicio, fim, valor, status").in("contrato_id", ids),
    admin.from("cobranca_mensal_parcelas").select("contrato_id, taxa_viva").in("contrato_id", ids),
    propostaIds.length ? admin.from("propostas").select("id, versao_atual").in("id", propostaIds) : Promise.resolve({ data: [], error: null }),
    propostaIds.length ? admin.from("proposta_versoes").select("proposta_id, versao, total_contrato").in("proposta_id", propostaIds) : Promise.resolve({ data: [], error: null }),
  ]);
  const linhasBlocos = exigir<{ contrato_id: string; meses: number; inicio: string | null; fim: string | null; valor: number | string; status: string | null }[]>(blocos, "blocos");
  const linhasParcelas = exigir<{ contrato_id: string; taxa_viva: number | string }[]>(parcelas, "cobranças da taxa");
  const linhasPropostas = exigir<{ id: string; versao_atual: number }[]>(propostas, "propostas");
  const linhasVersoes = exigir<{ proposta_id: string; versao: number; total_contrato: number | string }[]>(versoes, "versões da proposta");

  const versaoAtual = new Map(linhasPropostas.map((p) => [p.id, Number(p.versao_atual)]));
  const propostaDe = (id: unknown): ContratoParaDinheiro["proposta"] => {
    if (typeof id !== "string" || !versaoAtual.has(id)) return null;
    const v = linhasVersoes.find((x) => x.proposta_id === id && Number(x.versao) === versaoAtual.get(id));
    return v ? { totalContrato: Number(v.total_contrato) } : null;
  };

  return contratos.map((c) => {
    const id = String(c.id);
    return {
      id,
      status: String(c.status ?? ""),
      assinadoPelasDuas: !!c.assinado_proprietario_em && !!c.assinado_inquilino_em,
      prazoTotalDias: Number(c.prazo_total_dias),
      blocos: linhasBlocos
        .filter((b) => b.contrato_id === id)
        .map((b) => ({ meses: Number(b.meses), inicio: b.inicio ?? null, fim: b.fim ?? null, valor: Number(b.valor), status: b.status ?? null })),
      proposta: propostaDe(c.proposta_id),
      congeladas: c.pets_regras_congeladas ?? null,
      taxasCobradas: linhasParcelas.filter((p) => p.contrato_id === id).map((p) => Number(p.taxa_viva)),
    };
  });
}

/** O cartão do dinheiro de quem está na sessão. Sem sessão: vazio. Sem cliente de serviço ou com falha: LANÇA. */
export async function lerCartaoDoDinheiro(): Promise<CartaoDoDinheiro> {
  const supabase = await createClient();
  if (!supabase) return { estado: "vazio" };
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { estado: "vazio" };
  const admin = createAdminClient();
  if (!admin) throw new Error("cartão do dinheiro: sem cliente de serviço");
  return cartaoDoDinheiro(await contratosParaDinheiro(admin, user.id));
}
