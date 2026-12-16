import type { Metadata } from "next";
import Link from "next/link";
import { buttonClasses } from "@/components/ui/button";
import { LISTAS, PRAZOS, TEXTO_EXCLUSAO_CONTA } from "@/lib/conta/apagar-conta";
import { ContaApagadaAviso } from "@/components/account/apagar-conta";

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
const ENTRADA = `/auth?redirect=${encodeURIComponent("/dashboard/conta/apagar")}`;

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
      <article className="mx-auto grid max-w-3xl gap-6 text-base text-ink">
        <h1 className="font-title text-[28px] font-semibold text-ink">Como apagar sua conta</h1>
        {/* A24: a mesma frase da Privacidade §8, com a lista da constante única. */}
        <p data-testid="apagar-conta-texto-a24">{TEXTO_EXCLUSAO_CONTA}</p>
        <p>
          Para apagar, no site ou no app, vá a <strong>Conta › Privacidade › Apagar minha conta</strong>. Para
          confirmar, escreva APAGAR e o código novo que enviamos para seu e-mail.
        </p>
        <p>
          Se houver alguma coisa em andamento (um contrato ativo, uma caução em aberto, um pagamento pendente, um pedido de encerramento ou um
          chamado aberto), a tela mostra o que falta fechar primeiro.
        </p>
        <section className="grid gap-2">
          <h2 className="text-lg font-semibold">O que apagamos já</h2>
          <ul className="list-disc space-y-1 pl-4">
            {LISTAS.apaga.map((t) => (
              <li key={t}>{t}</li>
            ))}
          </ul>
        </section>
        <section className="grid gap-2">
          <h2 className="text-lg font-semibold">O que fica, sem o seu nome</h2>
          <ul className="list-disc space-y-1 pl-4">
            {LISTAS.fica.map((t) => (
              <li key={t}>{t}</li>
            ))}
          </ul>
        </section>
        <section className="grid gap-2">
          <h2 className="text-lg font-semibold">O que guardamos pelo prazo da lei, só com acesso da equipe</h2>
          <ul className="list-disc space-y-1 pl-4">
            {LISTAS.guardado.map((t) => (
              <li key={t}>{t}</li>
            ))}
          </ul>
          <p>
            Guardamos por {PRAZOS.anosDepoisDoContrato} anos depois do fim de cada contrato; os registros de acesso, por {PRAZOS.mesesDosAcessos}{" "}
            meses.
          </p>
        </section>
        <div>
          <Link href={ENTRADA} className={buttonClasses({ variant: "primary", size: "lg" })} data-testid="apagar-conta-entrar">
            Entrar para apagar a conta
          </Link>
        </div>
        <p className="text-sm text-muted">
          Já entrou? Vá direto a <Link href="/dashboard/conta/apagar" className="underline underline-offset-4">Apagar minha conta</Link>.
        </p>
      </article>
    </div>
  );
}
