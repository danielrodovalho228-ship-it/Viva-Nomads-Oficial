import { nomeDaFerramenta } from "@/config/ferramentas-dono";
import type { Metadata } from "next";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { PageTitle, Panel } from "@/components/dashboard/primitives";
import { ButtonLink } from "@/components/ui/button";
import { getMeusContratos } from "@/lib/data/contratos-actions";
import { HREF_ESTADIA } from "@/lib/estadia/estadia";
import { CTA_PROGRAMADAS, CTX_PROGRAMADAS, HREF_CONTRATOS, NOTA_PROGRAMADAS, SECAO_PROGRAMADAS, linhasProgramadas } from "@/lib/ferramentas/programadas-tela";

export const metadata: Metadata = { title: nomeDaFerramenta("/dashboard/ferramentas/mensagens-programadas"), robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

/**
 * E1472 (1): as Mensagens programadas deixam de cair na lista de Contratos — a página delas lista as estadias deste dono
 * e leva às mensagens de cada uma (o texto de cada mensagem edita-se na estadia, onde a conversa acontece).
 */
export default async function MensagensProgramadasFerramentaPage() {
  const contratos = await getMeusContratos({ exigir: true });
  return (
    <div data-testid="ferramenta-mensagens-programadas">
      <PageTitle title={nomeDaFerramenta("/dashboard/ferramentas/mensagens-programadas")} subtitle={CTX_PROGRAMADAS} />
      {/* E1480 (tela 22): a tabela das três mensagens, sempre à vista, com ou sem estadia. */}
      <Panel title={SECAO_PROGRAMADAS} className="mb-4" data-testid="programadas-tabela">
        <dl className="divide-y divide-divisor text-sm">
          {linhasProgramadas().map((l) => (
            <div key={l.quando} className="flex items-baseline justify-between gap-3 py-2">
              <dt className="text-muted">{l.quando}</dt>
              <dd className="text-right font-semibold text-ink">{l.assunto}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-2 text-xs text-muted">{NOTA_PROGRAMADAS}</p>
      </Panel>
      {/* F0-5 (Pista 4, 14/12): sem o estado vazio ilustrado — a tabela das 3 mensagens já diz tudo. */}
      {contratos.length > 0 && (
        <ul data-cartao className="divide-y divide-line rounded-xl border border-sage-200 bg-white" data-testid="programadas-estadias">
          {contratos.map((c) => (
            <li key={c.id}>
              <Link href={`${HREF_ESTADIA(c.id)}/mensagens`} className="flex min-h-11 items-center gap-3 px-4 py-3 hover:bg-surface-2" data-testid="programadas-estadia">
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-semibold text-ink">{c.propertyTitle}</span>
                  <span className="block text-xs text-muted">{c.estado.selo}</span>
                </span>
                <ChevronRight className="h-5 w-5 shrink-0 text-muted" aria-hidden />
              </Link>
            </li>
          ))}
        </ul>
      )}
      <ButtonLink href={HREF_CONTRATOS} variant="secondary" className="mt-4 w-full">
        {CTA_PROGRAMADAS}
      </ButtonLink>
    </div>
  );
}
