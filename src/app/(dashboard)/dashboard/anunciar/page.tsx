import type { Metadata } from "next";
import { EntradaAnunciar } from "@/components/anuncio/entrada-anunciar";
import { textoPronto } from "@/lib/anuncio/prontidao";
import { getLatestDraft } from "@/lib/data/actions";
import { nomeDoRascunho } from "@/lib/anuncio/cartao-rascunho";

export const metadata: Metadata = {
  title: "Anunciar a sua casa",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

/**
 * Tela 14 do mockup menu-destinos-celular.html (aprovado pelo Daniel, 12/12/2026): a entrada do "Anuncie o seu imóvel".
 * Como é o cadastro, quanto custa, o rascunho em andamento (se houver) e "Começar o cadastro", direto no passo 1.
 */
export default async function AnunciarPage() {
  const r = await getLatestDraft().catch(() => null);
  // E1425: o nome do rascunho pela regra única (sem título → "Rascunho sem título, criado em dd/mm/aaaa").
  const rascunho = r ? { id: r.id, titulo: nomeDoRascunho(r.title, r.criadoEm), pronto: textoPronto({ pct: r.prontidao?.pct ?? 0 }) } : null;
  return <EntradaAnunciar rascunho={rascunho} />;
}
