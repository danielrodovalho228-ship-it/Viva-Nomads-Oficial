import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AberturaConferencia } from "@/components/estadia/abertura-conferencia";
import { VoltarLista } from "@/components/ui/voltar-lista";
import { carregarEstadia } from "@/lib/data/estadia";
import { conferenciasDoContrato } from "@/lib/data/conferencia-actions";
import { fichaDaConferencia } from "@/lib/data/conferencia-ficha";
import { aberturaDaConferencia } from "@/lib/estadia/abertura-conferencia";
import { HREF_ESTADIA } from "@/lib/estadia/estadia";

export const metadata: Metadata = { title: "Vistoria", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Check-in, telas 2 e 4: a abertura da conferência de entrada ou de saída. Quem não é parte do
 * contrato vê 404 (a mesma porta da estadia). Os dados são os de sempre: a conferência, o prazo, a ficha congelada.
 */
export default async function AberturaConferenciaPage({ params }: { params: Promise<{ contratoId: string; tipo: string }> }) {
  const { contratoId, tipo } = await params;
  if (!UUID_RE.test(contratoId) || (tipo !== "entrada" && tipo !== "saida")) notFound();
  const e = await carregarEstadia(contratoId);
  if (!e) notFound();
  const [dados, fonte] = await Promise.all([conferenciasDoContrato(contratoId), fichaDaConferencia(contratoId)]);
  const conf = dados.conferencias.find((c) => c.tipo === tipo) ?? null;
  const abertura = aberturaDaConferencia({
    tipo,
    papel: e.papel,
    status: e.status,
    assinadoPorAmbos: e.assinadoPorAmbos,
    contratoId: e.id,
    imovel: { titulo: e.imovel.titulo, cidade: e.imovel.cidade },
    morador: e.morador.nome,
    ficha: fonte?.ficha ?? null,
    banheiros: fonte?.banheiros ?? null,
    conferencia: conf ? { respostas: conf.respostas, itens: conf.itens } : null,
    regime: conf ? conf.regime : "item_a_item",
    prazoEm: tipo === "saida" ? dados.prazoSaidaEm : dados.prazoEntradaEm,
    janelaEncerrada: tipo === "saida" ? dados.janelaSaidaEncerrada : dados.janelaEntradaEncerrada,
  });
  if (!abertura) notFound();
  return (
    <>
      <VoltarLista href={HREF_ESTADIA(e.id)} rotulo="Voltar" />
      <AberturaConferencia abertura={abertura} capa={e.imovel.foto} />
    </>
  );
}
