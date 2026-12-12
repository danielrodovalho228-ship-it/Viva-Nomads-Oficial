import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PagamentoPix } from "@/components/pix-morador/pagamento-pix";
import { pixMoradorAtivo } from "@/lib/flags";
import { integracoesSimuladas } from "@/lib/integracoes";
import { resumoPixDoMorador } from "@/lib/pix-morador/servidor";
import { lerSimulado } from "@/lib/pix-morador/simulado";

export const metadata: Metadata = {
  title: "Pagar com Pix",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

/** O que a tela recebe ao abrir: o resumo, a cobrança atual e a hora do servidor (o relógio parte dela). */
async function abrirPix(contratoId: string) {
  const resumo = await resumoPixDoMorador(contratoId);
  if (!resumo) return null;
  return { resumo, inicial: integracoesSimuladas() ? lerSimulado(resumo.contratoId) : null, agoraInicial: Date.now() };
}

/**
 * E1458 · A — o pagamento com Pix do morador (mockup 56539943). Com a chave desligada (o padrão: hoje o morador paga
 * direto ao proprietário), a página não existe. Só o inquilino do contrato a abre; o proprietário e quem não é parte
 * recebem 404.
 */
export default async function PagarComPixPage({ params }: { params: Promise<{ contratoId: string }> }) {
  if (!pixMoradorAtivo()) notFound();
  const { contratoId } = await params;
  const aberto = await abrirPix(contratoId);
  if (!aberto) notFound();
  return <PagamentoPix {...aberto} />;
}
