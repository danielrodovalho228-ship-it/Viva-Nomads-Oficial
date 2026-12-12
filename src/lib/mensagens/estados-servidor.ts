/*
  Mensagens, fatia 3 — a leitura que os estados (pedido recusado, anúncio pausado) precisam, nas conversas do morador.
  • O anúncio pausado não é público (RLS 0001: só os ativos ou os do próprio dono). Por isso o imóvel das MINHAS
    conversas de imóvel vem pelo cliente de serviço — só id, status, motivo da pausa, cidade, título e dono (o mesmo que
    a página pública do pausado já mostra). Sem esta leitura, a conversa do morador com um anúncio pausado perdia o
    título e caía em "Suporte" (o join do imóvel volta vazio pela RLS e o papel fica sem dono): a leitura repõe-nos,
    pela mesma regra do papelDaConversa.
  • O pedido vai pela SESSÃO (RLS: só os próprios) e só os meus como morador — nunca o motivo da recusa (é do dono).
  • Best-effort: leitura que falha deixa a conversa como estava, sem estado (nunca inventa "recusado" nem "pausado").
*/
import { estadoDaConversa, type EstadoDaConversa } from "./estados-conversa.ts";

type Resultado = { data: Record<string, unknown>[] | null; error: unknown };
interface Consulta extends PromiseLike<Resultado> {
  select(colunas: string): Consulta;
  eq(coluna: string, valor: unknown): Consulta;
  in(coluna: string, valores: unknown[]): Consulta;
}
/** O pedaço do cliente Supabase que esta leitura usa (o real encaixa; o teste usa um duplo). */
export interface ClienteDeLeitura {
  from(tabela: string): Consulta;
}

type Papel = "inquilino" | "proprietario" | "parceiros" | "suporte";
export interface ConversaComEstado {
  papel?: Papel;
  property: string;
  propertyId?: string;
  pedidoParceiroId?: string;
  contratoId?: string;
  estado?: EstadoDaConversa;
}

export interface ImovelDaConversa {
  status: string;
  pausaMotivo: string | null;
  cidade: string | null;
  titulo: string | null;
  donoId: string | null;
}

async function ler(consulta: () => PromiseLike<Resultado>): Promise<Record<string, unknown>[] | null> {
  try {
    const { data, error } = await consulta();
    return error || !data ? null : data;
  } catch {
    return null;
  }
}

const texto = (v: unknown) => (typeof v === "string" && v.trim() ? v : null);

/**
 * Os imóveis das minhas conversas de imóvel em que posso não os ver pela sessão (as de morador e as que ficaram sem dono,
 * "suporte" com imóvel). Repõe o título e o papel das que caíram em "Suporte" por o imóvel estar oculto.
 * Chamar ANTES de dar nome às conversas (o nome depende do papel).
 */
export async function imoveisDasConversas(admin: ClienteDeLeitura | null, conversas: ConversaComEstado[], eu: string): Promise<Map<string, ImovelDaConversa>> {
  // O pedido de parceiro já tem o papel "parceiros" (papelDaConversa), por isso fica de fora pelo papel.
  const alvo = conversas.filter((c) => c.propertyId && (c.papel === "inquilino" || c.papel === "suporte"));
  const ids = [...new Set(alvo.map((c) => c.propertyId!))];
  const mapa = new Map<string, ImovelDaConversa>();
  if (!ids.length || !admin) return mapa;
  const linhas = await ler(() => admin.from("properties").select("id, status, pausa_motivo, city, title, owner_id").in("id", ids));
  for (const p of linhas ?? []) {
    mapa.set(String(p.id), { status: String(p.status), pausaMotivo: texto(p.pausa_motivo), cidade: texto(p.city), titulo: texto(p.title), donoId: texto(p.owner_id) });
  }
  for (const c of alvo) {
    const p = mapa.get(c.propertyId!);
    if (!p?.donoId || c.papel !== "suporte") continue;
    c.papel = p.donoId === eu ? "proprietario" : "inquilino";
    if (!c.property) c.property = p.titulo ?? "";
  }
  return mapa;
}

/** O estado de cada conversa de morador sem contrato: o pedido (pela sessão) e o anúncio (já lido). */
export async function estadosDasConversas(
  sessao: ClienteDeLeitura,
  imoveis: Map<string, ImovelDaConversa>,
  conversas: ConversaComEstado[],
  eu: string
): Promise<void> {
  const doMorador = conversas.filter((c) => c.papel === "inquilino" && !c.contratoId && c.propertyId);
  const ids = [...new Set(doMorador.map((c) => c.propertyId!))];
  if (!ids.length) return;
  const pedidos = await ler(() => sessao.from("leads").select("property_id, status, rejected_at, inicio_desejado").eq("tenant_id", eu).in("property_id", ids));
  const pedidoDe = new Map((pedidos ?? []).map((l) => [String(l.property_id), l]));
  for (const c of doMorador) {
    const l = pedidoDe.get(c.propertyId!);
    const p = imoveis.get(c.propertyId!);
    const estado = estadoDaConversa({
      papel: c.papel,
      contratoId: c.contratoId,
      pedido: l ? { status: String(l.status), rejectedAt: texto(l.rejected_at), inicioDesejado: texto(l.inicio_desejado) } : null,
      anuncio: p ? { status: p.status, pausaMotivo: p.pausaMotivo, cidade: p.cidade } : null,
    });
    if (estado) c.estado = estado;
  }
}
