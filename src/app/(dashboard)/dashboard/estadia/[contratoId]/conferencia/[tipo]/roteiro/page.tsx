import type { Metadata } from "next";
import Link from "@/components/ui/link";
import { notFound } from "next/navigation";
import { PageTitle } from "@/components/dashboard/primitives";
import { ItensDoComodo, ItensNaEntrada, RoteiroConferencia } from "@/components/estadia/roteiro-conferencia";
import { DataDasChaves } from "@/components/contrato/conferencia-contrato";
import { FormItemComodo } from "@/components/estadia/form-item-comodo";
import { VoltarLista } from "@/components/ui/voltar-lista";
import { carregarEstadia } from "@/lib/data/estadia";
import { conferenciasDoContrato } from "@/lib/data/conferencia-actions";
import { fichaDaConferencia } from "@/lib/data/conferencia-ficha";
import { podeEditarItens } from "@/lib/conferencia";
import { aberturaDaConferencia, HREF_ABERTURA_CONFERENCIA } from "@/lib/estadia/abertura-conferencia";
import { capturaDoComodo, roteiroDaConferencia } from "@/lib/estadia/roteiro-conferencia";
import { SOMBRA_CARTAO_AVALIADORES } from "@/lib/conta/visual-mockup";

export const metadata: Metadata = { title: "Roteiro da vistoria", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const CARTAO = `rounded-xl bg-white p-4 sm:p-6 ${SOMBRA_CARTAO_AVALIADORES}`;
const SECUNDARIO = "inline-flex min-h-11 items-center justify-center rounded-lg border border-line bg-white px-4 text-sm font-semibold text-ink";

/**
 * Check-in, telas 3 e 4: o roteiro da conferência de entrada ou de saída e, com ?comodo=, a captura de um cômodo.
 * Na saída, o que se registrou na entrada fica ao lado (a foto de entrada junto da foto de saída) e há a data das chaves.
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
  if (!UUID_RE.test(contratoId) || (tipo !== "entrada" && tipo !== "saida")) notFound();
  const e = await carregarEstadia(contratoId);
  if (!e) notFound();
  const [dados, fonte] = await Promise.all([conferenciasDoContrato(contratoId), fichaDaConferencia(contratoId)]);
  const conf = dados.conferencias.find((c) => c.tipo === tipo) ?? null;
  const saida = tipo === "saida";
  const encerrada = saida ? dados.janelaSaidaEncerrada : dados.janelaEntradaEncerrada;
  // Tela 4: na saída, os itens da entrada vão ao lado (os cômodos de lá entram no roteiro).
  const entrada = saida ? (dados.conferencias.find((c) => c.tipo === "entrada")?.itens ?? []) : undefined;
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
    regime: conf ? conf.regime : "item_a_item",
    prazoEm: saida ? dados.prazoSaidaEm : dados.prazoEntradaEm,
    janelaEncerrada: encerrada,
  });
  if (!abertura) notFound();
  const base = { contratoId: e.id, tipo, papel: e.papel, ficha: fonte?.ficha ?? null, banheiros: fonte?.banheiros ?? null, entrada } as const;
  // Cada lado registra até responder; com o prazo encerrado, nada entra (as mesmas travas do servidor e do banco).
  const podeRegistrar = podeEditarItens(conf?.respostas ?? [], e.papel) && !encerrada;
  const itens = conf?.itens ?? [];
  const captura = capturaDoComodo({ ...base, itens }, typeof comodo === "string" ? comodo : null);

  if (!captura) {
    return (
      <>
        <VoltarLista href={HREF_ABERTURA_CONFERENCIA(e.id, tipo)} rotulo="Voltar" />
        <RoteiroConferencia roteiro={roteiroDaConferencia({ ...base, itens })} subtitulo={`${abertura.momento.rotulo} · ${abertura.subtitulo}`} />
        {/* E1419: a data da entrega das chaves — opcional, na saída já aberta; nunca condição para fechar. */}
        {saida && conf && (
          <section className={`${CARTAO} mt-6`} data-testid="roteiro-chaves">
            <DataDasChaves contratoId={e.id} valor={conf.chavesEntreguesEm ?? null} travada={!podeEditarItens(conf.respostas, e.papel)} />
          </section>
        )}
      </>
    );
  }

  return (
    <>
      <VoltarLista href={captura.voltar} rotulo="Voltar" />
      <PageTitle title={captura.nome} subtitle={captura.posicao} />
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_340px] lg:items-start" data-testid="comodo">
        <section className={CARTAO}>
          <h2 className="font-title text-lg font-semibold text-ink">Itens deste cômodo</h2>
          <div className="mt-3">
            <ItensDoComodo captura={captura} />
          </div>
          {saida && (
            <>
              <h2 className="mt-6 font-title text-lg font-semibold text-ink">Na entrada</h2>
              <div className="mt-3">
                <ItensNaEntrada captura={captura} />
              </div>
            </>
          )}
        </section>
        <aside className="grid gap-4">
          <section className={CARTAO}>
            {podeRegistrar ? (
              <FormItemComodo
                key={`${tipo}:${captura.nome}`}
                contratoId={e.id}
                tipo={tipo}
                comodo={captura.nome}
                fotosEntrada={captura.naEntrada.flatMap((i) => (i.fotoUrl ? [{ url: i.fotoUrl, descricao: i.descricao }] : []))}
                podeReparo={saida && e.papel === "proprietario"}
              />
            ) : (
              <p className="text-sm text-muted" data-testid="comodo-travado">
                {encerrada ? "O prazo para registrar já terminou." : "Você já respondeu esta vistoria: os seus itens não mudam mais."}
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
