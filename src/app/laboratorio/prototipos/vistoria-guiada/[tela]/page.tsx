import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { emProducaoVercel } from "@/lib/test-guard";
import { TELAS_DO_PROTOTIPO } from "@/components/vistoria-guiada-prototipo/telas";
import { telaValida } from "@/lib/prototipos/vistoria-guiada/fixtures";

// O protótipo nunca é indexado nem exposto por engano.
export const metadata: Metadata = { title: "Protótipo da vistoria guiada", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

/**
 * F1 (vistoria guiada) — o protótipo das 8 telas, com os componentes e os tokens da casa e os dados de ensaio. As
 * capturas dele (docs/capturas/f1-vistoria-guiada) são a referência que o Code 4 usa para construir a F1; a tela real
 * tem de sair igual (trava de fidelidade, 0,5%). Só existe no laboratório e no ambiente de teste: em produção, 404.
 * Fica fora da casca do painel (que pede sessão): o conteúdo usa o mesmo espaçamento da área principal do painel.
 * Endereço: /laboratorio/prototipos/vistoria-guiada/[1..8].
 */
export default async function PrototipoVistoriaGuiada({ params }: { params: Promise<{ tela: string }> }) {
  if (emProducaoVercel()) notFound();
  const { tela } = await params;
  const n = telaValida(tela);
  if (!n) notFound();
  const Tela = TELAS_DO_PROTOTIPO[n];
  return (
    <div className="min-h-screen bg-surface-2">
      <main id="conteudo" data-testid="vg-conteudo" data-tela={n} className="min-w-0 p-4 sm:p-8">
        <Tela />
      </main>
    </div>
  );
}
