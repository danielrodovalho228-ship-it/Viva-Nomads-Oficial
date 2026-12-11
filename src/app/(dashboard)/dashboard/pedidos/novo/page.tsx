import type { Metadata } from "next";
import NovoPedidoPage from "@/app/(public)/pedidos/novo/page";

/*
  E1391 D4: com sessão, o pedido novo e a edição abrem aqui, na casca do painel (src/proxy.ts → pedidoNovoNoPainel). O
  formulário é o mesmo da página pública (/pedidos/novo, que segue para o visitante).
*/
export const metadata: Metadata = {
  title: "Publicar pedido de moradia",
  robots: { index: false, follow: false },
};

export default function PedidoNovoNoPainel() {
  return <NovoPedidoPage />;
}
