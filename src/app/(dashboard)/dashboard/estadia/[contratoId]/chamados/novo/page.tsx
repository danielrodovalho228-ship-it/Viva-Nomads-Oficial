import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageTitle, Panel } from "@/components/dashboard/primitives";
import { ButtonLink } from "@/components/ui/button";
import { VoltarLista } from "@/components/ui/voltar-lista";
import { carregarEstadia } from "@/lib/data/estadia";
import { HREF_CHAMADOS, portaDosChamados } from "@/lib/chamados-estadia/regras";
import { FormChamado } from "./form-chamado";

export const metadata: Metadata = { title: "Abrir chamado", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** E1470 F1: abrir um chamado — só quem mora, só com a estadia a decorrer. O servidor confere tudo outra vez. */
export default async function AbrirChamadoPage({ params }: { params: Promise<{ contratoId: string }> }) {
  const { contratoId } = await params;
  if (!UUID_RE.test(contratoId)) notFound();
  const e = await carregarEstadia(contratoId);
  if (!e) notFound();
  const porta = portaDosChamados({ fase: e.topo.fase, papel: e.papel });
  return (
    <div className="space-y-4" data-testid="pagina-abrir-chamado">
      <VoltarLista href={HREF_CHAMADOS(e.id)} rotulo={e.papel === "inquilino" ? "Meus chamados" : "Chamados"} />
      <PageTitle title="Abrir chamado" subtitle={e.imovel.titulo} />
      {porta.podeAbrir ? (
        <FormChamado contratoId={e.id} />
      ) : (
        <Panel className="text-sm text-ink" data-testid="chamado-porta-fechada">
          <p>{porta.texto ?? (e.papel === "proprietario" ? "Quem abre o chamado é quem mora." : "Esta estadia já não recebe chamados.")}</p>
          <ButtonLink href={HREF_CHAMADOS(e.id)} variant="tertiary" size="sm" className="mt-2">
            Ver chamados
          </ButtonLink>
        </Panel>
      )}
    </div>
  );
}
