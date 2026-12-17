import type { Metadata } from "next";
import { ContaApagadaAviso } from "@/components/account/apagar-conta";
import { ExplicacaoApagarConta } from "@/components/account/explicacao-apagar-conta";

export const metadata: Metadata = {
  alternates: { canonical: "/privacidade/apagar-conta" },
  title: "Como apagar sua conta",
  description: "Como apagar sua conta na Viva Nomads: o que apagamos, o que fica guardado pelo prazo da lei e como confirmar.",
};

/*
  E1349 (ORDEM-DUET-1986, §1) — a página pública que explica como apagar a conta e leva à entrada (é o link dado ao Google
  Play). O apagar em si acontece dentro da conta (Conta › Privacidade › Apagar minha conta), com a palavra APAGAR e um
  código novo enviado ao e-mail. Textos: PROPOSTA DE TEXTO.
*/
// A22: a explicação passou para <ExplicacaoApagarConta>, a mesma de /excluir-conta.
export default async function ApagarContaPublicaPage({ searchParams }: { searchParams: Promise<{ feita?: string }> }) {
  // Depois de apagar, a tela da conta traz a pessoa para aqui (?feita=1): a confirmação, sem sessão.
  if ((await searchParams).feita === "1")
    return (
      <div className="container-page py-12 md:py-16">
        <article className="mx-auto grid max-w-3xl gap-6">
          <ContaApagadaAviso />
        </article>
      </div>
    );
  return (
    <div className="container-page py-12 md:py-16">
      <ExplicacaoApagarConta titulo="Como apagar sua conta" />
    </div>
  );
}
