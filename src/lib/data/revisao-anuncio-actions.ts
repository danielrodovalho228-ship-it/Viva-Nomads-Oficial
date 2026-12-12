"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { ehAdmin } from "@/lib/data/admin-guard";
import { recusaObservador } from "@/lib/qa/observador";
import { prontidaoDoImovel } from "@/lib/anuncio/prontidao-servidor";
import { registrarAtivacao } from "@/lib/ativacao/servidor";
import { avisarPedidosDoImovel } from "@/lib/data/pedidos-compat";
import { avisarBuscasDoImovel } from "@/lib/data/alerta-busca-servidor";
import { garantirCartao } from "@/lib/data/cartoes-servidor";
import { revalidarAnuncio } from "@/lib/anuncio/revalidar";
import { validarDevolucao } from "@/lib/central/revisao-anuncio";
import { decidirRevisao, revisaoAEspera } from "@/lib/central/revisao-servidor";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type Resultado = { ok: true } | { ok: false; erro: string };

/** Quem decide na Central: admin com o segundo fator; o observador da QA só lê. */
async function quemDecide(): Promise<{ ok: true; autorId: string } | { ok: false; erro: string }> {
  const supabase = await createClient();
  if (!supabase) return { ok: false, erro: "Sem conexão com o banco." };
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user || !(await ehAdmin(supabase, user.id))) return { ok: false, erro: "Sem permissão." };
  const recusaQa = await recusaObservador(user.id);
  if (recusaQa) return { ok: false, erro: recusaQa };
  return { ok: true, autorId: user.id };
}

function revalidarCentral(propertyId: string) {
  revalidatePath("/admin/revisao-anuncios");
  revalidatePath("/admin/registo");
  revalidatePath("/admin");
  revalidatePath("/dashboard/imoveis");
  revalidarAnuncio(propertyId, revalidatePath);
}

/** Aprovar põe o anúncio no ar. A porta de publicar confere de novo (o dono pode ter mexido depois de enviar). */
export async function aprovarAnuncioNaCentral(propertyId: string): Promise<Resultado> {
  if (!UUID.test(propertyId)) return { ok: false, erro: "Anúncio inválido." };
  const quem = await quemDecide();
  if (!quem.ok) return quem;
  const servico = createAdminClient();
  if (!servico) return { ok: false, erro: "Sem conexão com o banco." };
  const revisao = await revisaoAEspera(servico, propertyId);
  if (!revisao) return { ok: false, erro: "Este anúncio já não está à espera de revisão (outra pessoa pode tê-lo decidido)." };
  const pr = await prontidaoDoImovel(servico, revisao.owner_id, propertyId);
  if (!pr?.podePublicar) {
    const falta = pr?.faltam.length ? ` Falta: ${pr.faltam.join("; ")}.` : "";
    return { ok: false, erro: `O anúncio deixou de cumprir o mínimo para publicar: devolva com o motivo.${falta}` };
  }
  const r = await decidirRevisao(servico, { autorId: quem.autorId, propertyId, decisao: "aprovar" });
  if (!r.ok) return r;
  // No ar agora: o que o Publicar fazia para o anúncio novo, agora na aprovação (best-effort, como antes).
  try {
    await avisarPedidosDoImovel(propertyId);
    await avisarBuscasDoImovel(propertyId);
  } catch {
    /* best-effort */
  }
  await registrarAtivacao(revisao.owner_id, "proprietario");
  await garantirCartao(servico, { tipo: "ownercard", usuarioId: revisao.owner_id, propertyId }).catch(() => null);
  revalidarCentral(propertyId);
  return { ok: true };
}

/** Devolver diz o motivo, e o dono corrige e reenvia. Sem motivo não é possível (cerca 4). */
export async function devolverAnuncioNaCentral(propertyId: string, motivo: string): Promise<Resultado> {
  if (!UUID.test(propertyId)) return { ok: false, erro: "Anúncio inválido." };
  const v = validarDevolucao(motivo);
  if (!v.ok) return { ok: false, erro: v.erro };
  const quem = await quemDecide();
  if (!quem.ok) return quem;
  const servico = createAdminClient();
  if (!servico) return { ok: false, erro: "Sem conexão com o banco." };
  const r = await decidirRevisao(servico, { autorId: quem.autorId, propertyId, decisao: "devolver", motivo: v.motivo });
  if (!r.ok) return r;
  revalidarCentral(propertyId);
  return { ok: true };
}
