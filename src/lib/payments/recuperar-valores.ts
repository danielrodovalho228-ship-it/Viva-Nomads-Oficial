/*
  Ponto 7a (0393): recuperação dos valores ANTIGOS das cobranças da taxa, só de leitura junto do fornecedor.
  • Lê no Asaas (GET /payments/{id}) só as cobranças reais ("pay_…") da taxa que ainda não têm valor. Nada se cria nem
    se muda lá fora: a leitura é injetada (lerValor) e o script só faz GET.
  • As simuladas (conta de teste, demonstração) e "sem_comissao" não têm cobrança no fornecedor: ficam nulas e contam
    em semFornecedor. Nada se inventa.
  • Sem gravar (o padrão), só conta. Com gravar, preenche SÓ o valor que falta (filtro valor is null), com a origem
    "fornecedor"; um valor já registado nunca se troca (e a 0393 recusa-o no banco).
  Devolve só contagens: nenhum id, valor ou pessoa sai daqui.
*/
import type { SupabaseClient } from "@supabase/supabase-js";

export type LerValor = (id: string) => Promise<number | null>;
export interface ResumoRecuperacao {
  semValor: number;
  lidasNoFornecedor: number;
  recuperadas: number;
  semResposta: number;
  semFornecedor: number;
  gravadas: number;
}

const ID_DO_FORNECEDOR = /^pay_[A-Za-z0-9]+$/;

/** O valor de um pagamento do Asaas ("value"), só se for número finito e não negativo. */
export function valorDoPagamento(p: unknown): number | null {
  const v = p && typeof p === "object" ? (p as { value?: unknown }).value : undefined;
  const n = typeof v === "number" ? v : typeof v === "string" && v.trim() !== "" ? Number(v) : Number.NaN;
  return Number.isFinite(n) && n >= 0 ? n : null;
}

export async function recuperarValoresDasCobrancas(admin: SupabaseClient, lerValor: LerValor, opcoes: { gravar: boolean }): Promise<ResumoRecuperacao> {
  const { data, error } = await admin.from("cobrancas_fechamento").select("lead_id, proposta_id, externo_id").eq("tipo", "comissao").is("valor", null);
  if (error) throw new Error(`leitura das cobranças: ${error.message}`);
  const r: ResumoRecuperacao = { semValor: 0, lidasNoFornecedor: 0, recuperadas: 0, semResposta: 0, semFornecedor: 0, gravadas: 0 };
  for (const linha of (data ?? []) as { externo_id: string | null }[]) {
    r.semValor++;
    const id = linha.externo_id;
    if (!id) continue; // reserva ainda sem cobrança: nada a ler
    if (!ID_DO_FORNECEDOR.test(id)) {
      r.semFornecedor++;
      continue;
    }
    r.lidasNoFornecedor++;
    const valor = await lerValor(id);
    if (valor === null) {
      r.semResposta++;
      continue;
    }
    r.recuperadas++;
    if (!opcoes.gravar) continue;
    const { data: feitas, error: e } = await admin
      .from("cobrancas_fechamento")
      .update({ valor, valor_origem: "fornecedor" })
      .eq("tipo", "comissao")
      .eq("externo_id", id)
      .is("valor", null)
      .select("lead_id");
    if (e) throw new Error(`gravação de uma cobrança: ${e.message}`);
    r.gravadas += (feitas ?? []).length;
  }
  return r;
}
