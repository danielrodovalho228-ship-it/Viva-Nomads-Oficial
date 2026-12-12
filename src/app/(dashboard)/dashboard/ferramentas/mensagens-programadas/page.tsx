import type { Metadata } from "next";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { PageTitle, Panel, EmptyState } from "@/components/dashboard/primitives";
import { ButtonLink } from "@/components/ui/button";
import { getMeusContratos } from "@/lib/data/contratos-actions";
import { HREF_ESTADIA } from "@/lib/estadia/estadia";
import { REGRAS_PROGRAMADAS } from "@/lib/ferramentas/paginas";

export const metadata: Metadata = { title: "Mensagens programadas", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

/**
 * E1472 (1): as Mensagens programadas deixam de cair na lista de Contratos — a página delas lista as estadias deste dono
 * e leva às mensagens de cada uma (o texto de cada mensagem edita-se na estadia, onde a conversa acontece).
 */
export default async function MensagensProgramadasFerramentaPage() {
  const contratos = await getMeusContratos({ exigir: true });
  return (
    <div data-testid="ferramenta-mensagens-programadas">
      <PageTitle title="Mensagens programadas" />
      <Panel className="mb-6">
        <p className="text-sm text-ink">{REGRAS_PROGRAMADAS}</p>
      </Panel>
      {contratos.length === 0 ? (
        <EmptyState
          ilustracao="contrato"
          title="Nenhuma estadia ainda"
          text="As mensagens programadas nascem com o contrato de cada estadia."
          action={
            <ButtonLink href="/dashboard/leads" variant="secondary" size="sm">
              Ver interessados
            </ButtonLink>
          }
        />
      ) : (
        <ul className="divide-y divide-line rounded-xl border border-sage-200 bg-white" data-testid="programadas-estadias">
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
    </div>
  );
}
