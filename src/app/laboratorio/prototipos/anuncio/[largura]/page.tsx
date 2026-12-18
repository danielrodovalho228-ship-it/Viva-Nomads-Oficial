import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { emProducaoVercel } from "@/lib/test-guard";
import { getProperty } from "@/lib/data/properties";
import { dadosDoAnuncio } from "@/lib/data/dados-do-anuncio";
import { AnuncioNovo } from "@/components/anuncio-novo/anuncio-novo";
import { EA } from "@/lib/anuncio/anuncio-novo-estilo";

// O protótipo nunca é indexado nem exposto por engano.
export const metadata: Metadata = { title: "Protótipo do anúncio", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

/** O imóvel do mockup de 17/12: o exemplo UBE-003. */
const IMOVEL_DO_MOCKUP = "ube-003";

/**
 * Página nova do anúncio, fatia 4: o componente REAL (AnuncioNovo) com os dados do exemplo UBE-003, na moldura do mockup
 * pagina-anuncio-ube003-completa de 17/12. É a prova de fidelidade (t9612, 0,5% a 390 e 1280) contra as referências de
 * docs/capturas/anuncio-novo. Sem sessão: os mesmos dados sem login da página (dadosDoAnuncio). Nada é enviado.
 * Só existe no laboratório e no ambiente de teste: em produção, 404. Endereços: /laboratorio/prototipos/anuncio/390 e
 * /laboratorio/prototipos/anuncio/1280.
 */
export default async function PrototipoAnuncio({ params }: { params: Promise<{ largura: string }> }) {
  if (emProducaoVercel()) notFound();
  const { largura } = await params;
  if (largura !== "390" && largura !== "1280") notFound();
  const property = await getProperty(IMOVEL_DO_MOCKUP);
  if (!property) notFound();
  const dados = await dadosDoAnuncio(property);
  const celular = largura === "390";
  return (
    <div className={celular ? EA.prototipoFundo390 : EA.prototipoFundo1280}>
      <div data-testid="anuncio-prototipo" data-largura={largura} className={celular ? EA.prototipo390 : EA.prototipo1280}>
        <AnuncioNovo property={property} donoTeste={dados.donoTeste} haReal={dados.haReal} dados={dados} />
      </div>
    </div>
  );
}
