import type { Metadata } from "next";
import { PRE_LANCAMENTO } from "@/lib/flags";
import { descricaoPedidoNovo } from "@/lib/seo/descricoes-pre-lancamento";

export const metadata: Metadata = {
  title: "Publicar pedido de moradia",
  // E1297 (c): em pré-lançamento, a descrição não promete respostas (a mesma fase do aviso do formulário, I4).
  description: descricaoPedidoNovo(PRE_LANCAMENTO),
  robots: { index: false, follow: true },
};

export default function PedidoNovoLayout({ children }: { children: React.ReactNode }) {
  return children;
}
