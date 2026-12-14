import type { Metadata } from "next";
import Link from "next/link";
import { Download } from "lucide-react";
import { PageTitle, Panel, EmptyState } from "@/components/dashboard/primitives";
import { ButtonLink, Button } from "@/components/ui/button";
import { brl, dataBR } from "@/lib/fiscal/documento";
import { recibosDaPessoa } from "@/lib/data/recibos";
import { AVISO_FIXO, ROTULO_RECIBO, ehMes, filtrarRecibos, informeAnual, mesesComDocumento, resumoCarneLeao, rotuloMes } from "@/lib/recibos/regras";
import { hojeBR } from "@/lib/utils";
import { ROTULO_VER_CONTRATO, hrefContratoDono } from "@/lib/contratos/area-dono";
import { anoDosRecibos, chamadosDoMes, noitesOcupadas, UM_RECIBO_POR_PAGAMENTO, type ChamadosDoMes } from "@/lib/ferramentas/dia-a-dia";
import { getMeusContratos } from "@/lib/data/contratos-actions";
import { listMyProperties } from "@/lib/data/properties";
import { minhasSolicitacoes } from "@/lib/data/manutencao-actions";
import { LINK_DOCUMENTO } from "@/lib/documento-pessoa";
import { GraficoMeses } from "@/components/ferramentas/graficos";

export const metadata: Metadata = { title: "Recibos e documentos" };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const campo = "h-11 w-full rounded-xl border border-line bg-white px-3 text-sm text-ink";

/**
 * Prompt 39-B, fase 1 — "Recibos e notas" do PROPRIETÁRIO: os documentos que a Viva já gerou (recibos, comprovantes e
 * termos), o resumo do mês para o Carnê-Leão por pagador e o informe anual. Nada é emitido aqui. Os filtros vão na URL
 * (imóvel e mês); o CPF do pagador aparece só nesta tela e no PDF.
 */
export default async function RecibosPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const d = await recibosDaPessoa("dono", { exigir: true });
  const recibos = d?.recibos ?? [];
  const meses = mesesComDocumento(recibos);
  const mesAtual = hojeBR().slice(0, 7);
  const mesParam = typeof sp.mes === "string" ? sp.mes : "";
  const mes = ehMes(mesParam) ? mesParam : (meses[0] ?? mesAtual);
  const imovelParam = typeof sp.imovel === "string" && UUID.test(sp.imovel) ? sp.imovel : "";
  const doImovel = filtrarRecibos(recibos, { imovelId: imovelParam || null });
  const resumo = resumoCarneLeao(doImovel, mes);
  const lista = filtrarRecibos(doImovel, { mes });
  const ano = Number(mes.slice(0, 4));
  const informe = informeAnual(recibos, ano);
  const opcoesMes = [...new Set([mes, mesAtual, ...meses])].sort().reverse();
  const qsImovel = imovelParam ? `&imovel=${imovelParam}` : "";
  const operacao = await operacaoDoMes(mes, imovelParam || null);

  return (
    <div data-testid="recibos-dono">
      {/* Pista 4, ronda 7 (telas 7 e 8 do mockup): "Recibos e documentos" — os recibos, os dados fiscais e o resumo do mês. */}
      <PageTitle title="Recibos e documentos" subtitle="Cada pagamento confirmado gera o recibo de aluguel, com os dados fiscais da sua conta. Um por pagamento, guardado aqui." />
      <p data-cartao className="mb-6 rounded-xl border border-sage-200 bg-white px-4 py-3 text-sm text-ink" data-testid="recibos-aviso">
        {AVISO_FIXO}
      </p>

      <form method="get" className="mb-6 grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end" data-testid="recibos-filtros">
        <label className="block text-sm">
          <span className="mb-1 block font-medium text-ink">Imóvel</span>
          <select name="imovel" defaultValue={imovelParam} className={campo} data-testid="recibos-filtro-imovel">
            <option value="">Todos os imóveis</option>
            {(d?.imoveis ?? []).map((i) => (
              <option key={i.id} value={i.id}>
                {i.titulo}
              </option>
            ))}
          </select>
        </label>
        <label className="block text-sm">
          <span className="mb-1 block font-medium text-ink">Mês</span>
          <select name="mes" defaultValue={mes} className={campo} data-testid="recibos-filtro-mes">
            {opcoesMes.map((m) => (
              <option key={m} value={m}>
                {rotuloMes(m)}
              </option>
            ))}
          </select>
        </label>
        <Button type="submit" variant="secondary" size="sm" className="h-11" data-testid="recibos-filtrar">
          Ver
        </Button>
      </form>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <Panel title={`Documentos de ${rotuloMes(mes)}`} data-testid="recibos-lista">
          <p className="mb-3 text-xs text-muted" data-testid="recibos-um-por-pagamento">{UM_RECIBO_POR_PAGAMENTO}</p>
          {lista.length === 0 ? (
            <EmptyState
              ilustracao="dinheiro"
              title="Nenhum documento neste mês"
              text="O recibo sai quando o morador confirma o pagamento em Contratos & blocos."
              action={<ButtonLink href="/dashboard/contratos" variant="secondary" size="sm">Ver contratos</ButtonLink>}
            />
          ) : (
            <ul className="divide-y divide-line">
              {lista.map((r) => (
                <li key={r.id} className="flex flex-wrap items-center justify-between gap-3 py-3" data-testid="recibo-item" data-valor={r.valor} data-tipo={r.tipo}>
                  <span className="min-w-0">
                    <span className="block text-sm font-semibold text-ink">
                      {ROTULO_RECIBO[r.tipo]} · {r.numero}
                    </span>
                    <span className="block text-xs text-muted">
                      {dataBR(r.data)} · {r.imovelTitulo} · {r.pagador.nome}
                      {r.anulado ? " · anulado" : ""}
                    </span>
                  </span>
                  <span className="flex items-center gap-3">
                    <span className="text-sm font-semibold text-ink">{brl(r.valor)}</span>
                    <a href={`/api/documentos/${r.id}`} className="inline-flex min-h-11 items-center gap-1 text-sm font-medium text-forest underline underline-offset-4" data-testid="recibo-baixar">
                      <Download className="h-4 w-4" aria-hidden /> Baixar
                    </a>
                    {/* PROP-5: o recibo leva ao contrato; o cartão do contrato não se repete aqui. */}
                    {r.contratoId && (
                      <Link href={hrefContratoDono(r.contratoId)} className="inline-flex min-h-11 items-center text-sm font-medium text-forest underline underline-offset-4" data-testid="recibo-ver-contrato">
                        {ROTULO_VER_CONTRATO}
                      </Link>
                    )}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <section data-cartao className="grid content-start gap-3 rounded-xl border border-line bg-white p-4 sm:p-6" data-testid="recibos-dados-fiscais">
          <h2 className="font-title text-base font-semibold text-ink">Os seus dados fiscais</h2>
          <p className="text-sm text-muted">Os recibos saem com o nome, o CPF ou CNPJ e o endereço que estão na sua conta. Mude-os lá, antes do próximo pagamento.</p>
          <Link href={LINK_DOCUMENTO} className="inline-flex min-h-11 items-center text-sm font-medium text-forest underline underline-offset-4" data-testid="recibos-gerir-dados-fiscais">
            Gerir os dados fiscais
          </Link>
        </section>
      </div>

      {/* Pista 4, ronda 7 (tela 8 do mockup): o resumo do mês, só com os números que têm fonte na conta. */}
      <section id="resumo" className="mt-8 scroll-mt-24" data-testid="recibos-resumo-do-mes">
        <h2 className="font-title text-lg font-semibold text-ink">Resumo de {rotuloMes(mes)}</h2>
        <dl className="mt-3 grid grid-cols-2 gap-3 lg:grid-cols-4" data-testid="resumo-numeros">
          <div data-cartao className="rounded-xl border border-line bg-white p-3" data-testid="resumo-entrou" data-valor={resumo.total}>
            <dt className="text-xs text-muted">Entrou no mês</dt>
            <dd className="mt-1 font-title text-xl font-semibold tabular-nums text-ink">{brl(resumo.total)}</dd>
          </div>
          {operacao.noites !== null && (
            <div data-cartao className="rounded-xl border border-line bg-white p-3" data-testid="resumo-noites" data-valor={operacao.noites}>
              <dt className="text-xs text-muted">Noites ocupadas</dt>
              <dd className="mt-1 font-title text-xl font-semibold tabular-nums text-ink">
                {operacao.noites}
                {operacao.noitesPossiveis ? <span className="text-sm font-normal text-muted"> de {operacao.noitesPossiveis}</span> : null}
              </dd>
            </div>
          )}
          {operacao.chamados && operacao.chamados.total > 0 && (
            <div data-cartao className="rounded-xl border border-line bg-white p-3" data-testid="resumo-chamados" data-valor={operacao.chamados.noPrazo}>
              <dt className="text-xs text-muted">Chamados respondidos dentro do prazo</dt>
              <dd className="mt-1 font-title text-xl font-semibold tabular-nums text-ink">
                {operacao.chamados.noPrazo} <span className="text-sm font-normal text-muted">de {operacao.chamados.total}</span>
              </dd>
            </div>
          )}
          {operacao.chamados && operacao.chamados.tempoMedioH !== null && (
            <div data-cartao className="rounded-xl border border-line bg-white p-3" data-testid="resumo-tempo-medio" data-valor={operacao.chamados.tempoMedioH}>
              <dt className="text-xs text-muted">Tempo médio de resposta</dt>
              <dd className="mt-1 font-title text-xl font-semibold tabular-nums text-ink">{textoHoras(operacao.chamados.tempoMedioH)}</dd>
            </div>
          )}
        </dl>
        {(operacao.noites === null || operacao.chamados === null) && (
          <p data-cartao className="mt-3 rounded-xl border border-line bg-white p-3 text-sm text-muted" role="status" data-testid="resumo-indisponivel">
            Não conseguimos ler {operacao.noites === null && operacao.chamados === null ? "os contratos e os chamados" : operacao.noites === null ? "os contratos" : "os chamados"} agora, então esses números não aparecem neste resumo. Tente de novo em instantes.
          </p>
        )}
        <div className="mt-6">
          <GraficoMeses meses={anoDosRecibos(doImovel, ano)} titulo="O ano até aqui" texto={`${ano}, mês a mês: a soma dos recibos confirmados em cada mês, a mesma conta do resumo. A caução não entra.`} testid="recibos-ano" destaque={mes} hrefDoMes={(m) => `?mes=${m}${qsImovel}#resumo`} />
        </div>
        <div className="mt-6 grid gap-6 lg:grid-cols-2">
          <Panel title="Resumo do mês para o Carnê-Leão" data-testid="recibos-resumo">
            <p className="text-sm text-muted">{rotuloMes(mes)}</p>
            <p className="mt-1 font-title text-2xl font-semibold text-ink" data-testid="recibos-resumo-total" data-total={resumo.total}>
              {brl(resumo.total)}
            </p>
            {resumo.porPagador.length > 0 && (
              <ul className="mt-3 divide-y divide-line text-sm" data-testid="recibos-por-pagador">
                {resumo.porPagador.map((p) => (
                  <li key={`${p.nome}-${p.doc}`} className="flex items-start justify-between gap-3 py-2">
                    <span className="min-w-0">
                      <span className="block text-ink">{p.nome}</span>
                      {p.doc && <span className="block text-xs text-muted">CPF/CNPJ {p.doc}</span>}
                    </span>
                    <span className="font-semibold text-ink">{brl(p.total)}</span>
                  </li>
                ))}
              </ul>
            )}
            <p className="mt-3 text-xs text-muted" data-testid="recibos-formula">
              Cálculo: {resumo.formula}. Caução não entra.
            </p>
            <a
              href={`/api/recibos/resumo?mes=${mes}${qsImovel}`}
              className="mt-3 inline-flex min-h-11 items-center gap-1 text-sm font-medium text-forest underline underline-offset-4"
              data-testid="recibos-resumo-pdf"
            >
              <Download className="h-4 w-4" aria-hidden /> Descarregar o mês (PDF)
            </a>
          </Panel>

          <Panel id="informe" title={`Informe anual ${ano}`} className="scroll-mt-24" data-testid="recibos-informe">
            <p className="text-sm text-muted">Total por pagador no ano, para a declaração (DIRPF).</p>
            <p className="mt-1 font-title text-xl font-semibold text-ink">{brl(informe.total)}</p>
            <div className="mt-3 flex flex-wrap gap-x-4">
              <a href={`/api/recibos/informe?ano=${ano}`} className="inline-flex min-h-11 items-center gap-1 text-sm font-medium text-forest underline underline-offset-4" data-testid="recibos-informe-pdf">
                <Download className="h-4 w-4" aria-hidden /> PDF
              </a>
              <a href={`/api/recibos/informe?ano=${ano}&formato=csv`} className="inline-flex min-h-11 items-center gap-1 text-sm font-medium text-forest underline underline-offset-4" data-testid="recibos-informe-csv">
                <Download className="h-4 w-4" aria-hidden /> CSV
              </a>
            </div>
            <a
              href={`/api/recibos/ano?ano=${ano}`}
              className="mt-2 inline-flex min-h-11 items-center gap-1 text-sm font-medium text-forest underline underline-offset-4"
              data-testid="recibos-baixar-ano"
            >
              <Download className="h-4 w-4" aria-hidden /> Baixar o ano (PDFs + informe)
            </a>
          </Panel>
        </div>
      </section>
    </div>
  );
}

/** "3 horas", "1 hora", "40 minutos". */
function textoHoras(h: number): string {
  if (h < 1) return `${Math.max(1, Math.round(h * 60))} minutos`;
  const r = Math.round(h);
  return r === 1 ? "1 hora" : `${r} horas`;
}

/**
 * Pista 4, ronda 7 (tela 8 do mockup): os números da operação do mês que têm fonte na conta — as noites ocupadas (os
 * blocos dos contratos DESTE dono, sobre as noites dos imóveis publicados) e os chamados de manutenção das casas dele.
 * Uma leitura que falha devolve null e a tela diz que não leu, nunca "0".
 */
async function operacaoDoMes(mes: string, imovelId: string | null): Promise<{ noites: number | null; noitesPossiveis: number | null; chamados: ChamadosDoMes | null }> {
  const [contratos, imoveis, ordens] = await Promise.all([
    getMeusContratos({ exigir: true }).catch(() => null),
    listMyProperties({ exigir: true }).catch(() => null),
    minhasSolicitacoes().then((r) => r?.comoDono ?? null).catch(() => null),
  ]);
  const doImovel = <T extends { propertyId?: string }>(xs: readonly T[]) => (imovelId ? xs.filter((x) => x.propertyId === imovelId) : xs);
  const noites = contratos ? noitesOcupadas(doImovel(contratos), mes) : null;
  const casas = imoveis ? doImovel(imoveis.filter((i) => i.status !== "draft").map((i) => ({ propertyId: i.id }))).length : 0;
  const diasDoMes = new Date(Date.UTC(Number(mes.slice(0, 4)), Number(mes.slice(5, 7)), 0)).getUTCDate();
  return {
    noites,
    noitesPossiveis: noites !== null && casas > 0 ? casas * diasDoMes : null,
    chamados: ordens ? chamadosDoMes(doImovel(ordens), mes) : null,
  };
}
