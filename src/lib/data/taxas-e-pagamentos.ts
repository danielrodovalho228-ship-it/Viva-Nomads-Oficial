import "server-only";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { taxaDoDonoAgora } from "@/lib/cobranca/taxa-servidor";
import { minhaChavePix } from "@/lib/data/recebimento-actions";
import { faixaDeHoje, linhaDosRecebimentos, ultimaTaxa, type FaixaHoje, type LinhaRecebimentos, type UltimaTaxa } from "@/lib/conta/taxas-e-pagamentos";

/*
  Menu, tela 10: o que a Conta › Taxas e pagamentos mostra. Só o proprietário (quem tem imóvel) vê a taxa, os
  recebimentos e a última taxa; o morador vê o plano e a nota dele. A taxa de hoje pela fonte única (taxaDoDonoAgora,
  cliente de serviço, como a Conta › Pagamentos), a chave Pix pela ação da própria pessoa (minhaChavePix) e a taxa
  gravada nos contratos pelo cliente de serviço, só nos contratos de imóveis DO dono (como taxaDosContratosDoDono: a
  taxa não sai pela API, 0177). Uma leitura que falha não vira "nenhuma": cada bloco tem o seu aviso.
*/
export interface TaxasDaConta {
  dono: boolean;
  faixa: FaixaHoje | null;
  taxaFalhou: boolean;
  recebimentos: LinhaRecebimentos | null;
  ultima: UltimaTaxa | null;
  ultimaFalhou: boolean;
}

export async function taxasDaConta(): Promise<TaxasDaConta | null> {
  const supabase = await createClient();
  if (!supabase) return null;
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;
  const { count } = await supabase.from("properties").select("id", { count: "exact", head: true }).eq("owner_id", user.id);
  const dono = (count ?? 0) > 0;
  if (!dono) return { dono, faixa: null, taxaFalhou: false, recebimentos: null, ultima: null, ultimaFalhou: false };
  const admin = createAdminClient();
  const [taxa, pix, contratos] = await Promise.all([
    admin ? taxaDoDonoAgora(admin, user.id).catch(() => null) : Promise.resolve(null),
    minhaChavePix().then(
      (c) => c,
      () => "falha" as const,
    ),
    admin
      ? admin
          .from("contratos")
          .select("id, created_at, comissao_valor, properties!inner(owner_id)")
          .eq("properties.owner_id", user.id)
          .gt("comissao_valor", 0)
          .order("created_at", { ascending: false })
          .limit(1)
      : Promise.resolve({ data: null, error: new Error("sem cliente de serviço") }),
  ]);
  const linhas = ((contratos.data ?? []) as { id: string; created_at: string; comissao_valor: number | string | null }[]).map((c) => ({
    id: String(c.id),
    criadoEm: String(c.created_at),
    comissaoValor: Number(c.comissao_valor ?? 0),
  }));
  return {
    dono,
    faixa: faixaDeHoje(taxa),
    taxaFalhou: !taxa,
    recebimentos: linhaDosRecebimentos(null),
    ultima: contratos.error ? null : ultimaTaxa(linhas),
    ultimaFalhou: !!contratos.error,
  };
}
