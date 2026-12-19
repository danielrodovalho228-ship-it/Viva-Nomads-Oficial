import {
  getMeusPedidos,
  getRespostasRecebidas,
  getNotifPrefs,
} from "@/lib/data/pedidos-actions";
import { PEDIDOS_LISTA_NOVA } from "@/lib/flags";
import { compativeisAgoraDosPedidos } from "@/lib/data/pedidos-compat";
import { PedidosClient } from "./pedidos-client";
import { ListaPedidosNova } from "./lista-pedidos-nova";
import { FalarComAViva } from "@/components/ajuda/falar-com-a-viva";
import { RespostaRapida } from "@/components/ajuda/resposta-rapida";

export default async function MeusPedidosPage() {
  const [pedidos, respostas, prefs] = await Promise.all([
    getMeusPedidos({ exigir: true }),
    getRespostasRecebidas(),
    // Achado 54: falhou a leitura da preferência → o bloco avisa (null), sem derrubar a página.
    getNotifPrefs().catch(() => null),
  ]);
  // §30 (19/12): «N imóveis compatíveis agora» — a contagem de agora dos pedidos ativos, só com a lista nova ligada.
  const agora = PEDIDOS_LISTA_NOVA
    ? await compativeisAgoraDosPedidos(pedidos.filter((p) => p.status === "ativo").map((p) => p.id))
    : null;
  const comAgora = pedidos.map((p) => ({ ...p, compativeis_agora: agora?.get(p.id) ?? null }));
  return (
    <>
      {/* §30 (18/12): a lista nova (mockup e1422 de 17/12) só com a flag ligada; desligada, fica a de antes. */}
      {PEDIDOS_LISTA_NOVA ? (
        <ListaPedidosNova pedidos={comAgora} respostas={respostas} prefs={prefs} />
      ) : (
        <PedidosClient pedidos={pedidos} respostas={respostas} prefs={prefs} />
      )}
      <RespostaRapida faqId="inquilino-paga" />
      <FalarComAViva />
    </>
  );
}
