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
 * E1487-A (o trio, ponto 3): &candidaturas=N&mensagens=N dão os números do sino (o ponto do papel inativo).
 * Item 31 (prova ao vivo de 18/12): &avaliador=1 dá a conta parceira (modo=parceiro para o modo avaliador) e
 * &largura=308|330 a largura real do painel (celular | computador).
 */
export default async function Pagina({ searchParams }: { searchParams: Promise<{ modo?: string; conta?: string; avaliador?: string; largura?: string; candidaturas?: string; mensagens?: string }> }) {
  if (emProducaoVercel()) notFound();
  const sp = await searchParams;
  const n = (v?: string) => Math.max(0, Math.floor(Number(v) || 0));
  return (
    <PrototipoSeletorDeModo
      modoInicial={sp.modo === "proprietario" ? "proprietario" : sp.modo === "parceiro" ? "parceiro" : "morador"}
      dono={sp.conta !== "morador"}
      avaliador={sp.avaliador === "1"}
      largura={sp.largura === "308" ? 308 : sp.largura === "330" ? 330 : 322}
      aguardando={{ candidaturas: n(sp.candidaturas), mensagensMorador: n(sp.mensagens) }}
    />
  );
}
