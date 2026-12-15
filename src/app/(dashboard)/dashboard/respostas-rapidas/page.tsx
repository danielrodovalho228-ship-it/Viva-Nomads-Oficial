import type { Metadata } from "next";
import { PageTitle } from "@/components/dashboard/primitives";
import { mensagensDosMeusAnuncios, minhasRespostas } from "@/lib/data/respostas-actions";
import { CTX_RESPOSTAS, mensagensDosAnuncios } from "@/lib/ferramentas/respostas-tela";
import { RespostasTela } from "./respostas-tela";

export const metadata: Metadata = { title: "Respostas rápidas", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

/** Prompt 55-E2 — respostas salvas do dono (até 25, LIMITE_RESPOSTAS), inseridas na conversa com 1 toque. */
export default async function RespostasRapidasPage() {
  // Achado 37: falha de leitura cai no aviso do painel ("Tentar de novo"), não em "Nenhuma resposta salva ainda".
  const [respostas, anuncios] = await Promise.all([minhasRespostas({ exigir: true }), mensagensDosMeusAnuncios()]);
  // E1471 F6+, tela 21: a mensagem de cada anúncio vem primeiro; null = não se leu (a tela avisa).
  const doAnuncio = anuncios ? mensagensDosAnuncios(anuncios) : null;
  return (
    <div className="space-y-4" data-testid="pagina-respostas-rapidas">
      <PageTitle title="Respostas rápidas" subtitle={CTX_RESPOSTAS} />
      <RespostasTela inicial={respostas} doAnuncio={doAnuncio} />
    </div>
  );
}
