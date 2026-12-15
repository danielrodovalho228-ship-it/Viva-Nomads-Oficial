import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { emProducaoVercel } from "@/lib/test-guard";
import { PrototipoSeletorDeModo } from "@/components/menu-unico/prototipo-seletor-de-modo";

export const metadata: Metadata = { title: "Protótipo do seletor de modo", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

/**
 * E1487, emenda variante A — o seletor de modo REAL (components/menu-unico/seletor-de-modo.tsx), sozinho no topo de um
 * painel da largura do mockup A (322 px), para a trava de fidelidade t2512 (0,5% a 390 e a 1280 contra
 * docs/mockups/troca-modo-morador-proprietario.html). Só no laboratório e no ambiente de teste: em produção, 404.
 * Endereço: /laboratorio/prototipos/seletor-de-modo?modo=morador|proprietario&conta=dono|morador
 */
export default async function Pagina({ searchParams }: { searchParams: Promise<{ modo?: string; conta?: string }> }) {
  if (emProducaoVercel()) notFound();
  const sp = await searchParams;
  return <PrototipoSeletorDeModo modoInicial={sp.modo === "proprietario" ? "proprietario" : "morador"} dono={sp.conta !== "morador"} />;
}
