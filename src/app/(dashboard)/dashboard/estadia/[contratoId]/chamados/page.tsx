import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageTitle, Panel } from "@/components/dashboard/primitives";
import { ButtonLink } from "@/components/ui/button";
import { VoltarLista } from "@/components/ui/voltar-lista";
import { chamadosDaEstadia } from "@/lib/data/chamados-estadia-actions";
import { HREF_ESTADIA } from "@/lib/estadia/estadia";
import { HREF_CHAMADOS, TEXTO_PORTA } from "@/lib/chamados-estadia/regras";
import { ListaChamados } from "./lista-chamados";

export const metadata: Metadata = { title: "Chamados da estadia", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * E1470 F1: os chamados de UMA estadia, para as duas partes. Quem mora vê os seus (do mais novo ao mais velho) e abre
 * um novo enquanto a estadia decorre; o proprietário vê a fila (urgentes primeiro, depois o prazo mais curto). A
 * conversa fica dentro de cada chamado.
 */
export default async function ChamadosDaEstadiaPage({ params }: { params: Promise<{ contratoId: string }> }) {
  const { contratoId } = await params;
  if (!UUID_RE.test(contratoId)) notFound();
  const r = await chamadosDaEstadia(contratoId);
  if (!r.ok) {
    if (r.error === "Contrato não encontrado.") notFound();
    return (
      <Panel className="text-sm text-muted" data-testid="chamados-falha">
        {r.error}
      </Panel>
    );
  }
  const { papel, porta, imovel, ordens } = r.dados;
  return (
    <div className="space-y-4" data-testid="pagina-chamados" data-papel={papel}>
      <VoltarLista href={HREF_ESTADIA(contratoId)} rotulo="Minha estadia" />
      <PageTitle
        title={papel === "inquilino" ? "Meus chamados" : "Chamados"}
        subtitle={imovel}
        action={
          porta.podeAbrir ? (
            <ButtonLink href={`${HREF_CHAMADOS(contratoId)}/novo`} size="sm" data-testid="chamados-abrir">
              Abrir chamado
            </ButtonLink>
          ) : undefined
        }
      />
      {porta.aberta ? (
        <p className="text-sm text-muted">{TEXTO_PORTA[papel]}</p>
      ) : (
        porta.texto && (
          <Panel className="text-sm text-ink" data-testid="chamados-antes-da-entrada">
            {porta.texto}
          </Panel>
        )
      )}
      <ListaChamados ordens={ordens} papel={papel} />
    </div>
  );
}
