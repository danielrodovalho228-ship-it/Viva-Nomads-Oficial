import "server-only";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { CAUCAO_PRAZOS_ATIVA } from "@/lib/flags";
import { contaDaCaucaoNosItens, devolverAteDaDisputa, diaDoCorte } from "@/lib/caucao/devolucao-nos-prazos";
import { devidoAgora } from "@/lib/caucao/devolucao-nos-itens";
import { rotuloDoAcerto } from "@/lib/caucao/devolucao-maquina";
import { estadoDaLinha, origemDoZero, type ContaDoDevido, type DevolucaoNosItensView } from "@/lib/caucao/devolucao-itens";

/*
  E1261 PR 4 — o que as telas da devolução precisam no regime dos itens (PRONTIDAO-E1261-PR4-v4, 3.1 a 3.7; ESPEC-E1261 v21,
  10.11). Só leitura, no servidor; a chave vive dentro (sem ela, nada: V4, D9). Só quem é a parte pedida do contrato lê. O
  regime antigo não passa por aqui (a conta devolve null): fica com as telas de hoje.
*/
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const centavos = (n: number) => Math.round(Number(n) * 100);

export async function devolucaoNosItensDosContratos(contratoIds: string[], papel: "dono" | "morador"): Promise<Record<string, DevolucaoNosItensView>> {
  if (!CAUCAO_PRAZOS_ATIVA || !diaDoCorte()) return {};
  const supabase = await createClient();
  const admin = createAdminClient();
  if (!supabase || !admin) return {};
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return {};
  const agora = new Date();
  const out: Record<string, DevolucaoNosItensView> = {};
  for (const id of contratoIds.filter((x) => UUID_RE.test(x))) {
    try {
      const { data: c } = await admin.from("contratos").select("tenant_id, properties(owner_id)").eq("id", id).maybeSingle();
      if (!c) continue;
      const dono = (c.properties as unknown as { owner_id?: string } | null)?.owner_id ?? null;
      if ((papel === "dono" ? dono : (c.tenant_id as string | null)) !== user.id) continue;
      const conta = await contaDaCaucaoNosItens(admin, id);
      if (!conta) continue;
      // Lote 39: fechada no zero, o cartão encerrado sem devolução; fechada com devolução, o cartão de hoje.
      const semDevolucao = origemDoZero({ devolvida: conta.devolvida, valorDevido: conta.valorDevido, fim: conta.fim });
      if (conta.devolvida && !semDevolucao) continue;
      const { data: prazo } = await admin.from("caucao_prazos").select("parecer_em, liberacao_integral_em").eq("contrato_id", id).maybeSingle();
      const pz = prazo as { parecer_em?: string | null; liberacao_integral_em?: string | null } | null;
      // Antes do parecer (e sem a liberação pelo silêncio), a devolução não abre no regime dos itens: fala o cartão do parecer.
      if (!pz?.parecer_em && !pz?.liberacao_integral_em) continue;
      const contam = conta.itens.filter((i) => i.status !== "retirado");
      const descontos = contam.reduce((s, i) => s + centavos(i.valor), 0) / 100;
      const indiscutivel = Math.max(0, centavos(conta.caucao) - centavos(descontos)) / 100;
      const emDisputa = !conta.fim && contam.some((i) => i.status === "contestado");
      const contaDoDevido: ContaDoDevido = conta.fim ? (conta.fim.saida === "acordo" ? "acordo" : "resultado") : emDisputa ? "disputa" : contam.length ? "descontos" : "liberacao";
      const { data: acertos } = await admin.from("caucao_acertos").select("id, status, valor_devolvido, data_devolucao, meio, confirmacao_via, created_at").eq("contrato_id", id).order("created_at", { ascending: true });
      // A lista vai pela ordem do registo (a primeira devolução é a 1), seja qual for a ordem da leitura.
      const linhas = ((acertos ?? []) as { id: string; status: string; valor_devolvido: number | null; data_devolucao: string | null; meio: string | null; confirmacao_via: string | null; created_at: string }[])
        .slice()
        .sort((a, b) => String(a.created_at).localeCompare(String(b.created_at)));
      const espera = linhas.find((a) => a.status === "aguardando_confirmacao") ?? null;
      out[id] = {
        contratoId: id,
        papel,
        caucao: conta.caucao,
        devolvido: conta.total,
        descontos,
        indiscutivel,
        valorDevido: conta.valorDevido,
        conta: contaDoDevido,
        falta: devidoAgora({ caucao: conta.caucao, itens: conta.itens, fim: conta.fim, total: conta.total }).valor,
        devolverAte: await devolverAteDaDisputa(admin, id, agora),
        lista: linhas
          .filter((a) => a.data_devolucao)
          .map((a, k) => ({ k: k + 1, valor: Number(a.valor_devolvido ?? 0), data: String(a.data_devolucao), meio: String(a.meio ?? "outro"), estado: estadoDaLinha(rotuloDoAcerto({ status: a.status, via: a.confirmacao_via })) })),
        aguardando: espera ? { valor: Number(espera.valor_devolvido ?? 0) } : null,
        semDevolucao,
      };
    } catch (e) {
      console.error("[caucao-devolucao] a leitura da devolução nos itens falhou:", id, e instanceof Error ? e.message : e);
    }
  }
  return out;
}
