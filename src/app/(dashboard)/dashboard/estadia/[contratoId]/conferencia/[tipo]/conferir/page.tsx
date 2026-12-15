import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PageTitle } from "@/components/dashboard/primitives";
import { VoltarLista } from "@/components/ui/voltar-lista";
import { ContestacaoItem } from "@/components/estadia/contestacao-item";
import { ListaParaConferir } from "@/components/estadia/lista-para-conferir";
import { carregarEstadia } from "@/lib/data/estadia";
import { conferenciasDoContrato, respostasDosItens } from "@/lib/data/conferencia-actions";
import { textoPrazoConferencia, ROTULO_ESTADO_CONFERENCIA } from "@/lib/conferencia";
import { aberturaDaConferencia, HREF_ABERTURA_CONFERENCIA } from "@/lib/estadia/abertura-conferencia";
import { EST } from "@/lib/estadia/tela5-estilo";
import { ERRO_REGIME_ANTERIOR, contestacaoDoItem, vistaParaConferir } from "@/lib/estadia/conferencia-item-a-item";

export const metadata: Metadata = { title: "Conferir a vistoria", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const CARTAO = EST.cartao;

/**
 * Check-in, tela 5 (ordem do Gerente de 15/12/2026): a conferência item a item. Sem ?item=, a lista por cômodo com o
 * contador e o prazo; com ?item=, a contestação desse item (a tela 5 do mockup). Abre nas mesmas condições da abertura
 * (tela 2): contrato ativo (ou encerrado, na saída) e as duas assinaturas; quem não é parte vê 404.
 * A conferência antiga (Option B, com resposta ao registo inteiro) é mostrada no regime em que nasceu.
 */
export default async function ConferirPage({
  params,
  searchParams,
}: {
  params: Promise<{ contratoId: string; tipo: string }>;
  searchParams: Promise<{ item?: string | string[] }>;
}) {
  const { contratoId, tipo } = await params;
  const { item } = await searchParams;
  if (!UUID_RE.test(contratoId) || (tipo !== "entrada" && tipo !== "saida")) notFound();
  const e = await carregarEstadia(contratoId);
  if (!e) notFound();
  const dados = await conferenciasDoContrato(contratoId);
  const conf = dados.conferencias.find((c) => c.tipo === tipo) ?? null;
  const saida = tipo === "saida";
  const encerrada = saida ? dados.janelaSaidaEncerrada : dados.janelaEntradaEncerrada;
  const abertura = aberturaDaConferencia({
    tipo,
    papel: e.papel,
    status: e.status,
    assinadoPorAmbos: e.assinadoPorAmbos,
    contratoId: e.id,
    imovel: { titulo: e.imovel.titulo, cidade: e.imovel.cidade },
    morador: e.morador.nome,
    ficha: null,
    banheiros: null,
    conferencia: conf ? { respostas: conf.respostas, itens: conf.itens } : null,
    regime: conf ? conf.regime : "item_a_item",
    prazoEm: saida ? dados.prazoSaidaEm : dados.prazoEntradaEm,
    janelaEncerrada: encerrada,
  });
  if (!abertura) notFound();
  const voltar = HREF_ABERTURA_CONFERENCIA(e.id, tipo);
  const aqui = `${voltar}/conferir`;
  // O regime é a coluna da conferência (0421); a que ainda não existe nasce item a item (abrirConferencia).
  const regime = conf ? conf.regime : "item_a_item";

  // A conferência antiga fica como nasceu: as respostas ao registo inteiro, lidas como antes.
  if (conf && regime === "opcao_b") {
    return (
      <>
        <VoltarLista href={voltar} rotulo="Voltar" />
        <PageTitle title="Conferir a vistoria" subtitle={`${abertura.momento.rotulo} · ${abertura.subtitulo}`} />
        <section className={CARTAO} data-testid="conferir-regime-anterior">
          <p className="text-[14px] leading-[1.55] text-[#33523f]">{ERRO_REGIME_ANTERIOR}</p>
          <p className="mt-2 text-[14px] font-semibold text-ink">{ROTULO_ESTADO_CONFERENCIA[conf.estado]}</p>
          <ul className="mt-2 grid gap-1 text-[13px] text-[#40534b]">
            {conf.respostas.map((r) => (
              <li key={r.parte}>
                {r.parte === "proprietario" ? "Proprietário" : "Morador"}: {r.decisao === "confirmou" ? "confirmou" : "contestou"}
                {r.motivo ? ` — ${r.motivo}` : ""}
              </li>
            ))}
          </ul>
          <Link href={voltar} className="mt-3 inline-block text-sm font-semibold text-forest underline">
            Ver a vistoria
          </Link>
        </section>
      </>
    );
  }

  const porItem = await respostasDosItens(contratoId, conf ? [conf.id] : []);
  if (!porItem.disponivel) {
    return (
      <>
        <VoltarLista href={voltar} rotulo="Voltar" />
        <PageTitle title="Conferir a vistoria" subtitle={`${abertura.momento.rotulo} · ${abertura.subtitulo}`} />
        <p className={`${CARTAO} text-[14px] text-[#40534b]`} data-testid="conferir-indisponivel">
          A resposta item a item desta vistoria ainda não está disponível. Tente de novo mais tarde.
        </p>
      </>
    );
  }
  const base = { tipo, regime, encerrada, parte: e.papel, itens: conf?.itens ?? [], respostas: porItem.respostas } as const;

  if (typeof item === "string") {
    const c = contestacaoDoItem({ ...base, itemId: item, imovel: e.imovel.titulo, itensEntrada: saida ? (dados.conferencias.find((x) => x.tipo === "entrada")?.itens ?? []) : [] });
    const alvo = conf?.itens.find((i) => i.id === item);
    if (!c || !alvo) notFound();
    // A estadia não traz o nome do dono: o dono é "O proprietário"; o morador, o primeiro nome.
    const quem = alvo.parte === "proprietario" ? "O proprietário" : (e.morador.nome.trim().split(/\s+/)[0] || "O morador");
    return <ContestacaoItem contratoId={e.id} tipo={tipo} itemId={item} contexto={c.contexto} quemRegistou={quem} descricao={c.descricao} fotoEntrada={c.fotoEntrada} fotoSaida={c.fotoSaida} voltar={aqui} />;
  }

  const v = vistaParaConferir(base);
  const prazo = textoPrazoConferencia(saida ? dados.prazoSaidaEm : dados.prazoEntradaEm);
  return (
    <>
      <VoltarLista href={voltar} rotulo="Voltar" />
      <PageTitle title="Conferir a vistoria" subtitle={`${abertura.momento.rotulo} · ${abertura.subtitulo}`} />
      <ListaParaConferir
        contratoId={e.id}
        tipo={tipo}
        comodos={v.comodos}
        contador={v.contador}
        prazo={prazo}
        podeResponder={v.podeResponder}
        aviso={v.aviso}
        hrefContestar={(id) => `${aqui}?item=${id}`}
      />
    </>
  );
}
