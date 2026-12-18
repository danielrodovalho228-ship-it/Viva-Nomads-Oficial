import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { emProducaoVercel } from "@/lib/test-guard";
import { ContestacaoItem } from "@/components/estadia/contestacao-item";
import { EST } from "@/lib/estadia/tela5-estilo";
import { AcertoSaida } from "@/components/estadia/acerto-saida";
import { vistaDoAcerto } from "@/lib/estadia/acerto-de-saida";
import { ENSAIO_TELA6 } from "@/lib/estadia/tela6-ensaio";
import { ChegadaEstadia } from "@/components/estadia/chegada-estadia";
import { vistaDaChegada } from "@/lib/estadia/chegada-tela";
import { AGORA_TELA1, ENSAIO_TELA1 } from "@/lib/estadia/tela1-ensaio";

// O protótipo nunca é indexado nem exposto por engano.
export const metadata: Metadata = { title: "Protótipo do check-in", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

/**
 * Check-in, tela 5 (Contestação) — o componente REAL da contestação de um item, com os dados de ensaio do mockup
 * checkin-checkout-completo e a moldura dele (celular: fundo #f6f7f6, 16/16/20; computador: página branca de 1120,
 * 22/26/30). É a prova de fidelidade (t2475, 0,5% a 390 e 1280). Nada é enviado (protótipo).
 * Tela 6 (Acerto de saída) — o componente REAL do acerto, com a conta do mockup (caução de R$ 4.100, a pintura da parede
 * da sala com as duas fotos, R$ 3.750 a devolver, a devolução confirmada e o termo emitido), pela vista pura. É a prova da
 * t2487. Endereço: /laboratorio/prototipos/checkin/6.
 * Tela 1 (A sua chegada, §29 fatia 1) — o componente REAL da chegada com os dados de ensaio do mockup (a casa do
 * Tibery, o endereço da Rua das Palmeiras, a vistoria de entrada no prazo), pela vista pura. É a prova da t2540.
 * Endereço: /laboratorio/prototipos/checkin/1.
 * Só existe no laboratório e no ambiente de teste: em produção, 404. Endereço: /laboratorio/prototipos/checkin/5.
 */
export default async function PrototipoCheckin({ params }: { params: Promise<{ tela: string }> }) {
  if (emProducaoVercel()) notFound();
  const { tela } = await params;
  if (tela === "1") {
    const vista = vistaDaChegada(ENSAIO_TELA1, AGORA_TELA1)!;
    return (
      <div className={EST.fundo}>
        <main id="conteudo" data-testid="checkin-prototipo" data-tela="1" className={EST.moldura}>
          <ChegadaEstadia prototipo vista={vista} />
        </main>
      </div>
    );
  }
  if (tela === "6") {
    const vista = vistaDoAcerto(ENSAIO_TELA6);
    return (
      <div className={EST.fundo}>
        <main id="conteudo" data-testid="checkin-prototipo" data-tela="6" className={EST.moldura}>
          <AcertoSaida prototipo vista={vista} voltarHref="#" />
        </main>
      </div>
    );
  }
  if (tela !== "5") notFound();
  return (
    <div className={EST.fundo}>
      <main
        id="conteudo"
        data-testid="checkin-prototipo"
        data-tela="5"
        className={EST.moldura}
      >
        <ContestacaoItem
          prototipo
          contratoId="00000000-0000-4000-8000-000000000000"
          tipo="saida"
          itemId="00000000-0000-4000-8000-000000000001"
          contexto="Sala · Vistoria de saída · Casa 3 quartos, Tibery"
          quemRegistou="Paulo"
          descricao="uma marca nova na parede da sala"
          fotoEntrada={null}
          fotoSaida={null}
          voltar="#"
        />
      </main>
    </div>
  );
}
