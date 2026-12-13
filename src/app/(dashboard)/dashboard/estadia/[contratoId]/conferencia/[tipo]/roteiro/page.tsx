import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PageTitle } from "@/components/dashboard/primitives";
import { ItensDoComodo, RoteiroConferencia } from "@/components/estadia/roteiro-conferencia";
import { FormItemComodo } from "@/components/estadia/form-item-comodo";
import { VoltarLista } from "@/components/ui/voltar-lista";
import { carregarEstadia } from "@/lib/data/estadia";
import { conferenciasDoContrato } from "@/lib/data/conferencia-actions";
import { fichaDaConferencia } from "@/lib/data/conferencia-ficha";
import { podeEditarItens } from "@/lib/conferencia";
import { aberturaDaConferencia, HREF_ABERTURA_CONFERENCIA } from "@/lib/estadia/abertura-conferencia";
import { capturaDoComodo, roteiroDaConferencia } from "@/lib/estadia/roteiro-conferencia";
import { SOMBRA_CARTAO_AVALIADORES } from "@/lib/conta/visual-mockup";

export const metadata: Metadata = { title: "Roteiro da conferência", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const CARTAO = `rounded-xl bg-white p-4 sm:p-6 ${SOMBRA_CARTAO_AVALIADORES}`;
const SECUNDARIO = "inline-flex min-h-11 items-center justify-center rounded-lg border border-line bg-white px-4 text-sm font-semibold text-ink";

/**
 * Check-in, tela 3: o roteiro da conferência (por agora só a de entrada) e, com ?comodo=, a captura de um cômodo.
 * Abre nas mesmas condições da abertura (tela 2): contrato ativo e as duas assinaturas; quem não é parte vê 404.
 */
export default async function RoteiroConferenciaPage({
  params,
  searchParams,
}: {
  params: Promise<{ contratoId: string; tipo: string }>;
  searchParams: Promise<{ comodo?: string | string[] }>;
}) {
  const { contratoId, tipo } = await params;
  const { comodo } = await searchParams;
  if (!UUID_RE.test(contratoId) || tipo !== "entrada") notFound();
  const e = await carregarEstadia(contratoId);
  if (!e) notFound();
  const [dados, fonte] = await Promise.all([conferenciasDoContrato(contratoId), fichaDaConferencia(contratoId)]);
  const conf = dados.conferencias.find((c) => c.tipo === "entrada") ?? null;
  const abertura = aberturaDaConferencia({
    tipo,
    papel: e.papel,
    status: e.status,
    assinadoPorAmbos: e.assinadoPorAmbos,
    contratoId: e.id,
    imovel: { titulo: e.imovel.titulo, cidade: e.imovel.cidade },
    morador: e.morador.nome,
    ficha: fonte?.ficha ?? null,
    banheiros: fonte?.banheiros ?? null,
    conferencia: conf ? { respostas: conf.respostas, itens: conf.itens } : null,
    prazoEm: dados.prazoEntradaEm,
    janelaEncerrada: dados.janelaEntradaEncerrada,
  });
  if (!abertura) notFound();
  const base = { contratoId: e.id, tipo, papel: e.papel, ficha: fonte?.ficha ?? null, banheiros: fonte?.banheiros ?? null } as const;
  const itens = conf?.itens ?? [];
  const captura = capturaDoComodo({ ...base, itens }, typeof comodo === "string" ? comodo : null);

  if (!captura) {
    return (
      <>
        <VoltarLista href={HREF_ABERTURA_CONFERENCIA(e.id, tipo)} rotulo="Conferência de entrada" />
        <RoteiroConferencia roteiro={roteiroDaConferencia({ ...base, itens })} subtitulo={abertura.subtitulo} />
      </>
    );
  }

  // Cada lado registra até responder; com o prazo encerrado, nada entra (as mesmas travas do servidor e do banco).
  const podeRegistrar = podeEditarItens(conf?.respostas ?? [], e.papel) && !dados.janelaEntradaEncerrada;
  return (
    <>
      <VoltarLista href={captura.voltar} rotulo="Roteiro" />
      <PageTitle title={captura.nome} subtitle={captura.posicao} />
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_340px] lg:items-start" data-testid="comodo">
        <section className={CARTAO}>
          <h2 className="font-title text-lg font-semibold text-ink">Itens deste cômodo</h2>
          <div className="mt-3">
            <ItensDoComodo captura={captura} />
          </div>
        </section>
        <aside className="grid gap-4">
          <section className={CARTAO}>
            {podeRegistrar ? (
              <FormItemComodo contratoId={e.id} tipo={tipo} comodo={captura.nome} />
            ) : (
              <p className="text-sm text-muted" data-testid="comodo-travado">
                {dados.janelaEntradaEncerrada ? "O prazo para registrar já terminou." : "Você já respondeu esta conferência: os seus itens não mudam mais."}
              </p>
            )}
          </section>
          <Link href={captura.seguinte?.href ?? captura.voltar} className={SECUNDARIO} data-testid="comodo-seguinte">
            {captura.seguinte ? `Próximo: ${captura.seguinte.nome}` : "Voltar ao roteiro"}
          </Link>
        </aside>
      </div>
    </>
  );
}
