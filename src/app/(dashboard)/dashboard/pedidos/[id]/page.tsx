import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { vidaDoPedido } from "@/lib/data/pedidos-actions";
import { MeuPedidoClient } from "./meu-pedido-client";

/*
  E1418 F2 — "O meu pedido" (mockup pedido-moradia, telas 7, 11 e 12): o resumo, as respostas e as ações, pela fase da
  vida do pedido (ativo, sem resposta há 7 dias, pausado, expirado). Só a dona do pedido abre; os outros veem 404.
*/
export const metadata: Metadata = {
  title: "O meu pedido",
  robots: { index: false, follow: false },
};

export default async function MeuPedidoPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  if (
    !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)
  )
    notFound();
  const vida = await vidaDoPedido(id).catch(() => null);
  if (!vida) notFound();
  return (
    <MeuPedidoClient id={id} vida={vida} hojeISO={new Date().toISOString()} />
  );
}
