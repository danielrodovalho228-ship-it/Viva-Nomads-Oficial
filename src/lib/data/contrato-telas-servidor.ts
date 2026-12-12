import "server-only";
/*
  Proposta e contrato, fatia 2: o que as telas do contrato lêem além do detalhe (getContratoParaAssinar) — os nomes das
  partes, a conversa, o prazo da assinatura (a âncora da entrada), o último lembrete, a entrada (o 1.º bloco pela conta
  do contrato e a caução dele) e quem recebe (CPF ou CNPJ, para a regra do documento fiscal). A sessão (RLS) prova que
  a pessoa é parte; só depois o cliente de serviço lê o resto. Falha de leitura LANÇA: quem chama mostra "não carregou".
*/
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { componentesDosContratos } from "@/lib/data/contrato-componentes";
import { conversationId } from "@/lib/messages/conversation-id";
import { urlDaConversa } from "@/lib/notifications/url-conversa";
import { ancoraDaEntrada, horaDeEntrada } from "@/lib/data/janela-conferencia";

import { PREFIXO_LEMBRETE, type Papel } from "@/lib/contrato/telas-contrato";

export const MSG_TELAS_CONTRATO_SEM_LEITURA = "Não foi possível carregar as assinaturas, a entrada e os documentos agora. Recarregue a página em instantes.";

export interface TelasDoContrato {
  papel: Papel;
  nomes: { proprietario: string; inquilino: string };
  conversaUrl: string;
  /** A âncora da entrada (ISO): o prazo da assinatura (E1283). null = sem blocos. */
  ancoraAssinaturaEm: string | null;
  /** O último lembrete que EU mandei nesta conversa (ISO), para a regra de um por dia. */
  ultimoLembreteEm: string | null;
  /** O 1.º bloco pela conta do contrato (aluguel + contas + limpeza de preparo) e a caução dele (0 = sem caução). */
  primeiroPagamento: number;
  caucaoPrimeiroBloco: number;
  /** O tipo de pessoa de quem recebe (o proprietário): "pf", "pj" ou null (não informado). */
  tipoPessoaDeQuemRecebe: string | null;
  /** O instante da leitura: o prazo e o "um lembrete por dia" contam a partir dele (a tela não lê o relógio). */
  agoraMs: number;
}

const nomeOu = (v: unknown, padrao: string) => (typeof v === "string" && v.trim() && !v.includes("@") ? v.trim() : padrao);

export async function lerTelasDoContrato(contratoId: string): Promise<TelasDoContrato | null> {
  const supabase = await createClient();
  const admin = createAdminClient();
  if (!supabase || !admin) return null;
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;
  const { data: c, error } = await supabase
    .from("contratos")
    .select("id, tenant_id, property_id, prazo_total_dias, properties(owner_id), contrato_blocos(numero_bloco, meses, inicio, fim, valor, caucao, status)")
    .eq("id", contratoId)
    .maybeSingle();
  if (error) throw new Error(MSG_TELAS_CONTRATO_SEM_LEITURA);
  if (!c) return null;
  const ownerId = String((c.properties as { owner_id?: string } | null)?.owner_id ?? "");
  const tenantId = String(c.tenant_id);
  const papel: Papel | null = user.id === ownerId ? "proprietario" : user.id === tenantId ? "inquilino" : null;
  if (!papel) return null;
  const blocos = ((c.contrato_blocos as Record<string, unknown>[] | null) ?? []).map((b) => ({
    numero: Number(b.numero_bloco),
    meses: Number(b.meses),
    inicio: (b.inicio as string | null) ?? null,
    fim: (b.fim as string | null) ?? null,
    valor: Number(b.valor),
    caucao: Number(b.caucao) || 0,
    status: (b.status as string | null) ?? null,
  }));
  const conversa = conversationId(tenantId, ownerId, c.property_id as string | null);
  const outro = papel === "proprietario" ? tenantId : ownerId;
  const [{ data: perfis, error: ePerfis }, { data: lembrete, error: eLembrete }, hora] = await Promise.all([
    admin.from("profiles").select("id, full_name, person_type").in("id", [ownerId, tenantId]),
    admin
      .from("messages")
      .select("created_at")
      .eq("conversation_id", conversa)
      .eq("sender_id", user.id)
      .eq("receiver_id", outro)
      .like("body", `${PREFIXO_LEMBRETE}%`)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
    horaDeEntrada(admin, contratoId),
  ]);
  if (ePerfis || eLembrete) throw new Error(MSG_TELAS_CONTRATO_SEM_LEITURA);
  const perfil = (id: string) => ((perfis ?? []) as { id: string; full_name: string | null; person_type: string | null }[]).find((p) => p.id === id);
  const primeiro = blocos.find((b) => b.numero === 1) ?? null;
  const componentes = primeiro
    ? (await componentesDosContratos(admin, [{ id: String(c.id), prazoTotalDias: Number(c.prazo_total_dias), blocos }])).get(String(c.id))?.get(1) ?? null
    : null;
  return {
    papel,
    nomes: { proprietario: nomeOu(perfil(ownerId)?.full_name, "Proprietário"), inquilino: nomeOu(perfil(tenantId)?.full_name, "Morador") },
    conversaUrl: urlDaConversa(conversa),
    ancoraAssinaturaEm: ancoraDaEntrada(blocos, hora)?.toISOString() ?? null,
    ultimoLembreteEm: (lembrete?.created_at as string | null) ?? null,
    primeiroPagamento: componentes?.total ?? 0,
    caucaoPrimeiroBloco: primeiro?.caucao ?? 0,
    tipoPessoaDeQuemRecebe: perfil(ownerId)?.person_type ?? null,
    agoraMs: Date.now(),
  };
}
