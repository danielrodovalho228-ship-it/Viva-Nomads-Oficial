import type { Metadata } from "next";
import { PageTitle } from "@/components/dashboard/primitives";
import { minhasRespostas } from "@/lib/data/respostas-actions";
import { CTX_RESPOSTAS } from "@/lib/ferramentas/respostas-tela";
import { RespostasTela } from "./respostas-tela";

export const metadata: Metadata = { title: "Respostas rápidas", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

/** Prompt 55-E2 — respostas salvas do dono (até 20), inseridas na conversa com 1 toque. */
export default async function RespostasRapidasPage() {
  // Achado 37: falha de leitura cai no aviso do painel ("Tentar de novo"), não em "Nenhuma resposta salva ainda".
  const respostas = await minhasRespostas({ exigir: true });
  return (
    <div className="space-y-4" data-testid="pagina-respostas-rapidas">
      <PageTitle title="Respostas rápidas" subtitle={CTX_RESPOSTAS} />
      <RespostasTela inicial={respostas} />
    </div>
  );
}
