import type { Metadata } from "next";
import Link from "@/components/ui/link";
import { ArrowLeft, Ban, KeyRound, ShieldAlert } from "lucide-react";
import { JsonLd } from "@/components/seo/json-ld";
import { trilha } from "@/lib/seo/estruturados";
import { SITE_URL } from "@/lib/site";
import { ButtonLink } from "@/components/ui/button";
import { HREF_FALE_COM_A_VIVA } from "@/lib/ajuda/rotas";
import {
  HREF_NUNCA_PEDE_CODIGO,
  NUNCA_PEDIMOS,
  PARA_QUE_SERVE,
  RESUMO_NUNCA_PEDE_CODIGO,
  SE_PEDIRAM,
  TITULO_NUNCA_PEDE_CODIGO,
} from "@/lib/seguranca/nunca-pede-codigo";

export const metadata: Metadata = {
  alternates: { canonical: HREF_NUNCA_PEDE_CODIGO },
  title: TITULO_NUNCA_PEDE_CODIGO,
  description: RESUMO_NUNCA_PEDE_CODIGO,
};

/**
 * Segurança F3c — a página "A Viva nunca pede o seu código": para que serve o código, o que a Viva nunca pede e o que
 * fazer se alguém pediu. Pública (quem recebeu o pedido pode não conseguir entrar). Textos: lib/seguranca/nunca-pede-codigo.ts.
 */
export default function NuncaPedeCodigoPage() {
  return (
    <div className="container-page max-w-3xl py-12 md:py-16" data-testid="nunca-pede-codigo">
      <JsonLd
        dados={trilha(SITE_URL, [
          { nome: "Sua segurança", caminho: "/seguranca" },
          { nome: TITULO_NUNCA_PEDE_CODIGO, caminho: HREF_NUNCA_PEDE_CODIGO },
        ])}
      />
      <Link href="/seguranca" className="inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-forest underline">
        <ArrowLeft className="h-4 w-4" aria-hidden /> Sua segurança
      </Link>
      <h1 className="mt-2 font-title text-[28px] font-semibold text-ink">{TITULO_NUNCA_PEDE_CODIGO}</h1>
      <p className="mt-2 text-base text-muted">{RESUMO_NUNCA_PEDE_CODIGO}</p>

      <section className="mt-8 rounded-xl border border-sage-200 bg-white p-6" data-testid="codigo-serve" aria-labelledby="codigo-serve-titulo">
        <h2 id="codigo-serve-titulo" className="flex items-center gap-2 font-title text-xl font-semibold text-ink">
          <KeyRound className="h-5 w-5 shrink-0 text-forest" aria-hidden /> Para que serve o código
        </h2>
        <ul className="mt-3 list-disc space-y-1 pl-4 text-sm text-muted">
          {PARA_QUE_SERVE.map((linha) => (
            <li key={linha}>{linha}</li>
          ))}
        </ul>
      </section>

      <section className="mt-4 rounded-xl border border-sage-200 bg-white p-6" data-testid="codigo-nunca" aria-labelledby="codigo-nunca-titulo">
        <h2 id="codigo-nunca-titulo" className="flex items-center gap-2 font-title text-xl font-semibold text-ink">
          <Ban className="h-5 w-5 shrink-0 text-red-700" aria-hidden /> O que a Viva nunca pede
        </h2>
        <ul className="mt-3 list-disc space-y-1 pl-4 text-sm text-muted">
          {NUNCA_PEDIMOS.map((linha) => (
            <li key={linha}>{linha}</li>
          ))}
        </ul>
      </section>

      <section className="mt-4 rounded-xl border border-sage-200 bg-white p-6" data-testid="codigo-se-pediram" aria-labelledby="codigo-se-pediram-titulo">
        <h2 id="codigo-se-pediram-titulo" className="flex items-center gap-2 font-title text-xl font-semibold text-ink">
          <ShieldAlert className="h-5 w-5 shrink-0 text-amber-600" aria-hidden /> Se alguém pediu o seu código
        </h2>
        <ol className="mt-3 list-decimal space-y-1 pl-4 text-sm text-muted">
          {SE_PEDIRAM.map((linha) => (
            <li key={linha}>{linha}</li>
          ))}
        </ol>
        <ButtonLink href={`${HREF_FALE_COM_A_VIVA}?novo=1`} size="lg" className="mt-4 w-full sm:w-auto" data-testid="codigo-fale-com-a-viva">
          Fale com a Viva
        </ButtonLink>
      </section>
    </div>
  );
}
