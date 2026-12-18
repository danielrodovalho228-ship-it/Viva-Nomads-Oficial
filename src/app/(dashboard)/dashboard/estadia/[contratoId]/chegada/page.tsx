import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { carregarEstadia } from "@/lib/data/estadia";
import { localDaEstadia } from "@/lib/data/estadia-local";
import { HREF_ESTADIA } from "@/lib/estadia/estadia";
import { vistaDaChegada } from "@/lib/estadia/chegada-tela";
import { estadiaSequenciaAtiva } from "@/lib/flags";
import { ChegadaEstadia } from "@/components/estadia/chegada-estadia";
import { EST } from "@/lib/estadia/tela5-estilo";

export const metadata: Metadata = { title: "A sua chegada", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * §29, fatia 1 — "A sua chegada", a tela do morador antes da entrada (o endereço exato com Waze e Google Maps, como
 * entrar e a vistoria de entrada). Atrás da chave NEXT_PUBLIC_ESTADIA_SEQUENCIA: desligada, 404. Quem não é parte do
 * contrato vê 404; o proprietário volta à página da estadia. A leitura é a mesma da página da estadia (carregarEstadia
 * e localDaEstadia, com as duas assinaturas como porta do endereço exato); a tela só junta o que já existe.
 */
export default async function ChegadaPage({ params }: { params: Promise<{ contratoId: string }> }) {
  if (!estadiaSequenciaAtiva()) notFound();
  const { contratoId } = await params;
  if (!UUID_RE.test(contratoId)) notFound();
  const e = await carregarEstadia(contratoId);
  if (!e) notFound();
  const local = e.papel === "inquilino" && e.assinadoPorAmbos ? await localDaEstadia(e.imovel.id, e.assinadoPorAmbos) : null;
  const vista = vistaDaChegada(
    {
      contratoId: e.id,
      papel: e.papel,
      status: e.status,
      assinadoPorAmbos: e.assinadoPorAmbos,
      imovelTitulo: e.imovel.titulo,
      inicio: e.periodo.inicio,
      horaEntrada: e.periodo.checkinAfter ?? null,
      endereco: local?.endereco ? { texto: local.endereco.texto, mapa: local.endereco.mapa } : null,
      instrucoes: { liberadas: e.instrucoes.liberadas, texto: e.instrucoes.texto, comoEntrar: e.instrucoes.campos?.como_entrar ?? null },
      prazoEntradaEm: e.periodo.prazoEntradaEm ?? null,
    },
    new Date(),
  );
  if (!vista) redirect(HREF_ESTADIA(e.id));
  return (
    <div className={EST.moldura}>
      <ChegadaEstadia vista={vista} />
    </div>
  );
}
