import {
  getMeusPedidos,
  getRespostasRecebidas,
  getNotifPrefs,
} from "@/lib/data/pedidos-actions";
import { PEDIDOS_LISTA_NOVA } from "@/lib/flags";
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
  return (
    <>
      {/* §30 (18/12): a lista nova (mockup e1422 de 17/12) só com a flag ligada; desligada, fica a de antes. */}
      {PEDIDOS_LISTA_NOVA ? (
        <ListaPedidosNova pedidos={pedidos} respostas={respostas} prefs={prefs} />
      ) : (
        <PedidosClient pedidos={pedidos} respostas={respostas} prefs={prefs} />
      )}
      <RespostaRapida faqId="inquilino-paga" />
      <FalarComAViva />
    </>
  );
}
