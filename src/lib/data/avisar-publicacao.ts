import { avisarPedidosDoImovel } from "@/lib/data/pedidos-compat";
import { avisarBuscasDoImovel } from "@/lib/data/alerta-busca-servidor";

/**
 * E1450: os avisos de um anúncio que passa a estar na busca: os moradores com pedido compatível (e o dono, pelos pedidos
 * que o anúncio atende) e os moradores com busca salva. Um caminho só para as três portas — o editar (pausado → ativo) e
 * o reactivar, nas acções do dono, e a aprovação da Central (Central, fatia 1b: é aí que o anúncio novo vai ao ar). A
 * guarda dos 30 dias por morador e anúncio está nos dois avisos (src/lib/notifications/aviso-do-anuncio.ts).
 * Best-effort: a falha de um canal não cala o outro nem a acção. Módulo à parte (e não nas acções "use server") para as
 * duas acções o partilharem sem o expor como acção.
 */
export async function avisarPublicacao(id: string): Promise<void> {
  await avisarPedidosDoImovel(id).catch((e) => console.error("[avisarPublicacao] pedidos:", e instanceof Error ? e.message : e));
  await avisarBuscasDoImovel(id).catch((e) => console.error("[avisarPublicacao] buscas:", e instanceof Error ? e.message : e));
}
