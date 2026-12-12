/*
  Adendo 59.1 — avisos do nível ao dono (matriz: conforto_pendencia, a mesma das pendências do padrão mínimo).
  Na hora: queda de nível (com o que corrigir) e foto de item recusada pelo atendimento (com o motivo). FOTO-NA-HORA-B:
  prova anterior à regra vencida (nivel_prova_vencida). Só do servidor.
*/
import type { SupabaseClient } from "@supabase/supabase-js";
import { notify } from "@/lib/notifications";
import { textoEmail } from "@/lib/notifications/texto-seguro";
import { destinoNivel } from "@/lib/niveis/destino-nivel";
import { MOTIVOS_FORA_DA_BUSCA, TEXTO_ANUNCIO_INDISPONIVEL } from "@/lib/anuncio/visibilidade-publica";

type Db = SupabaseClient;

async function avisarDono(
  db: Db,
  propertyId: string,
  texto: (titulo: string) => string,
  cta: string,
  event: "conforto_pendencia" | "nivel_prova_vencida" = "conforto_pendencia",
  soNoAr = false,
): Promise<void> {
  const { data: p } = await db.from("properties").select("owner_id, title, status").eq("id", propertyId).maybeSingle();
  if (!p?.owner_id) return;
  if (soNoAr && p.status !== "active") return;
  const { data: perfil } = await db.from("profiles").select("email, full_name").eq("id", p.owner_id).maybeSingle();
  if (!perfil) return;
  const titulo = textoEmail((p.title as string) ?? "seu anúncio", 80);
  await notify({
    event,
    email: (perfil.email as string | null) ?? undefined,
    name: (perfil.full_name as string) ?? undefined,
    userId: p.owner_id as string,
    // E143: rascunho → Passo 5 do assistente; publicado → a seção do nível na edição.
    pushUrl: destinoNivel(propertyId, p.status as string | null),
    imovelId: propertyId,
    body: (n) => `Olá${n ? " " + n : ""}, ${texto(titulo)}`,
    ctaLabel: cta,
  }).catch(() => null);
}

export async function avisarNivel(db: Db, propertyId: string, x: { de: string; para: string; corrigir: string[] }): Promise<void> {
  const lista = x.corrigir.slice(0, 6).map((c) => textoEmail(c, 60)).join(", ");
  await avisarDono(
    db,
    propertyId,
    (titulo) => `${titulo} passou de ${x.de} para ${x.para}.${lista ? ` Para voltar, corrija: ${lista}.` : ""} Mande uma foto nova do item corrigido.`,
    "Ver o nível do imóvel",
  );
}

export async function avisarFotoRecusada(db: Db, propertyId: string, item: string, motivo: string): Promise<void> {
  await avisarDono(
    db,
    propertyId,
    (titulo) => `a foto de "${textoEmail(item, 60)}" em ${titulo} não foi aceita: ${textoEmail(motivo, 200)}. Envie outra foto mostrando o item.`,
    "Enviar outra foto",
  );
}

/** FOTO-NA-HORA-B: a prova anterior à regra venceu sem foto da câmera; o item deixou de contar e o nível foi recalculado. */
export async function avisarProvaVencida(db: Db, propertyId: string, itens: string[]): Promise<void> {
  const lista = itens.slice(0, 6).map((c) => textoEmail(c, 60)).join(", ");
  await avisarDono(
    db,
    propertyId,
    (titulo) => `a foto de ${lista} em ${titulo} era anterior à regra e não foi refeita pela câmera no prazo. ${itens.length === 1 ? "O item deixou" : "Os itens deixaram"} de contar e o nível foi recalculado. Fotografe agora pela câmera para voltar a contar.`,
    "Fotografar agora",
    "nivel_prova_vencida",
  );
}

/**
 * Adequação silenciosa (cura): o anúncio no ar acabou de sair da busca pela regra única (abaixo do padrão mínimo). Uma
 * notificação só (sino e e-mail, a mesma do nível), com o motivo e a ligação para resolver. Quem chama garante que é a
 * transição (saiuDaBuscaAgora); o anúncio que não está no ar não recebe nada.
 */
export async function avisarForaDaBusca(db: Db, propertyId: string): Promise<void> {
  const m = MOTIVOS_FORA_DA_BUSCA.em_adequacao;
  await avisarDono(
    db,
    propertyId,
    (titulo) => `${titulo} saiu da busca: ${m.motivo.charAt(0).toLowerCase()}${m.motivo.slice(1)} Quem tem o link vê "${TEXTO_ANUNCIO_INDISPONIVEL}". Complete o padrão mínimo para o anúncio voltar a aparecer.`,
    m.acao,
    "conforto_pendencia",
    true,
  );
}
