import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "@/components/ui/link";
import { carregarAcerto } from "@/lib/data/acerto-dados";
import { AcertoSaida } from "@/components/estadia/acerto-saida";
import { vistaDoAcerto } from "@/lib/estadia/acerto-de-saida";
import { HREF_ESTADIA } from "@/lib/estadia/estadia";
import { EST } from "@/lib/estadia/tela5-estilo";

export const metadata: Metadata = { title: "Acerto de saída", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Check-in, tela 6 (Acerto de saída). A mesma página para o dono e o morador; quem não é parte do contrato vê 404. Só
 * existe depois do fim da estadia; antes, diz quando abre. O que mostra sai da leitura (acerto-dados.ts) pela vista pura.
 */
export default async function AcertoPage({ params }: { params: Promise<{ contratoId: string }> }) {
  const { contratoId } = await params;
  if (!UUID_RE.test(contratoId)) notFound();
  const a = await carregarAcerto(contratoId);
  if (!a) notFound();
  const voltar = HREF_ESTADIA(contratoId);
  return (
    <div className={EST.moldura}>
      {a.encerrada ? (
        <AcertoSaida vista={vistaDoAcerto(a.entrada)} voltarHref={voltar} />
      ) : (
        <div className={EST.raiz} data-testid="acerto-antes-do-fim">
          <Link href={voltar} className={EST.voltar}>
            ← Voltar
          </Link>
          <h1 className={EST.titulo}>Acerto de saída</h1>
          <p className={EST.contexto}>O acerto de saída abre quando a estadia terminar.</p>
        </div>
      )}
    </div>
  );
}
