import { plural } from "@/lib/plural";
import Link from "@/components/ui/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Download, FileCheck2 } from "lucide-react";
import { PageTitle, Panel } from "@/components/dashboard/primitives";
import { buttonClasses } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/server";
import { ehAdmin } from "@/lib/data/admin-guard";
import { logModeracao } from "@/lib/data/moderacao-log";
import { carregarContratoAdmin, type ConferenciaAdmin } from "@/lib/data/contrato-admin";
import { ROTULO_ESTADO_DOCUMENTO } from "@/lib/fiscal/estado-documento";
import { ROTULO_ESTADO_CONFERENCIA, textoPrazoConferencia } from "@/lib/conferencia";
import { linhaPagamentoCentral, linhasAditivos } from "@/lib/contrato-provas";
import { refContratoVN } from "@/lib/fiscal/fila-falhas";
import { fmtReais } from "@/lib/admin/visao-geral";
import { dataHoraBRT } from "@/lib/datas-brasilia";
import { TEXTO_SEM_HASH } from "@/lib/admin/assinaturas-admin";
import { CancelarTaxa } from "./cancelar-taxa";
import { linhaDaContestacaoEquipe, TEXTOS_ITEM_A_ITEM_EQUIPE } from "@/lib/central/vistoria-item-a-item-equipe";

export const metadata = { title: "Contrato — Admin", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const PARTE = { proprietario: "Proprietário", inquilino: "Inquilino" } as const;
const TIPO = { entrada: "Vistoria de entrada", saida: "Vistoria de saída" } as const;

/**
 * Admin › contrato, SÓ LEITURA (Prompt 35B, F5). A guarda é no servidor: ehAdmin (com AAL2) antes de qualquer
 * leitura; quem não é admin recebe 404. Os dados vêm pelo cliente de serviço DEPOIS da checagem
 * (carregarContratoAdmin → getContratoParaEquipe). Toda abertura fica no registro de moderação ("ver_contrato").
 */
export default async function AdminContratoPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!UUID_RE.test(id)) notFound();
  const supabase = await createClient();
  if (!supabase) notFound();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user || !(await ehAdmin(supabase, user.id))) notFound();
  const c = await carregarContratoAdmin(id);
  if (!c) notFound();
  await logModeracao(supabase, user.id, "ver_contrato", "contrato", id);

  return (
    <div data-testid="admin-contrato">
      <Link href="/admin/contratos" className="mb-3 inline-flex items-center gap-1 text-sm text-muted hover:text-ink">
        <ArrowLeft className="h-4 w-4" /> Contratos
      </Link>
      <PageTitle title={`${refContratoVN(c.id)} · ${c.imovel}`} subtitle="Somente leitura. Datas e horas no horário de Brasília." />

      <Panel className="mb-4" data-testid="admin-contrato-cabecalho">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="min-w-0 break-words text-sm text-ink">
            Proprietário: <strong>{c.nomes.proprietario || "—"}</strong> · Inquilino: <strong>{c.nomes.inquilino || "—"}</strong>
          </p>
          <span className="rounded-full border border-line bg-white px-3 py-1 text-xs font-semibold text-forest" data-testid="admin-contrato-selo">
            {c.selo}
          </span>
        </div>
        {/* E198: a saída explícita no detalhe (antes só o resumo assinado, sem a data de saída). */}
        <p className="mt-2 text-sm text-ink" data-testid="admin-contrato-periodo">
          <span data-testid="admin-contrato-entrada">{c.periodo.entrada}</span> · <strong data-testid="admin-contrato-saida">{c.periodo.saida}</strong>
        </p>
        <p className="mt-1 text-xs text-muted">Registrado em {dataHoraBRT(c.criadoEm)}</p>
        <a href={`/api/admin/contratos/${c.id}/provas`} data-testid="admin-baixar-provas" className={buttonClasses({ variant: "outline", size: "sm", className: "mt-3 w-full sm:w-auto" })}>
          <Download className="h-4 w-4" /> Baixar pacote de provas
        </a>
      </Panel>

      {/* E1289 (acréscimo T): o contrato cancelado sem as duas assinaturas com a taxa ainda por cancelar (a linha da Central). */}
      {c.taxaACancelar && (
        <Panel className="mb-4" title="Taxa a cancelar">
          <CancelarTaxa contratoId={id} status={c.taxaACancelar} />
        </Panel>
      )}

      <div className="grid gap-4 lg:grid-cols-2">
        <Panel title="Resumo e assinaturas" data-testid="admin-contrato-resumo">
          <ul className="space-y-1 text-sm text-ink">
            {c.resumo.map((l, i) => (
              <li key={i} className="break-words">
                {l}
              </li>
            ))}
          </ul>
          <p className="mt-3 break-all text-xs text-muted">Hash do resumo atual: {c.hashAtual}</p>
          <ul className="mt-3 space-y-2 text-sm" data-testid="admin-contrato-assinaturas">
            {c.assinaturas.length === 0 && <li className="text-muted" data-testid="admin-contrato-sem-assinatura">Nenhuma das partes assinou ainda. O proprietário e o morador assinam pela página do contrato, cada um com o código que recebe por e-mail.</li>}
            {c.assinaturas.map((a) => (
              <li key={a.papel} className="break-words">
                {PARTE[a.papel]} assinou em {dataHoraBRT(a.em)}
                {a.hash && a.comparacao ? (
                  <>
                    <span className="block break-all text-xs text-muted">Hash do resumo assinado: {a.hash}</span>
                    <span data-estado-hash={a.comparacao.estado} className={a.comparacao.estado === "diferente" ? "text-red-700" : "text-forest"}>
                      {a.comparacao.texto}
                    </span>
                  </>
                ) : (
                  <span className="block text-xs text-amber-800" data-testid="admin-assinatura-sem-hash">
                    {TEXTO_SEM_HASH}
                  </span>
                )}
              </li>
            ))}
          </ul>
        </Panel>

        <Panel title="Pagamentos e taxa de serviço" data-testid="admin-contrato-pagamentos">
          {c.pagamentos.length === 0 ? (
            <p className="text-sm text-muted">Nenhum pagamento marcado.</p>
          ) : (
            <ul className="space-y-2 text-sm text-ink">
              {c.pagamentos.map((p, i) => (
                <li key={i} className={`break-words ${p.anuladoEm ? "text-muted" : ""}`} data-testid={p.anuladoEm ? "admin-pagamento-anulado" : "admin-pagamento"}>
                  {/* E1241 (ORDENS-DUET 1233 e 1237): a gramática das linhas de documentos — número · bloco · TOTAL · período. */}
                  {linhaPagamentoCentral(p)} —{" "}
                  {p.anuladoEm ? "" : p.confirmadoEm ? `confirmado pelo inquilino em ${dataHoraBRT(p.confirmadoEm, { semEtiqueta: true })}` : "aguardando confirmação do inquilino"}
                  {p.anuladoEm && `registro anulado em ${dataHoraBRT(p.anuladoEm, { semEtiqueta: true })}${p.anuladoMotivo ? ` (${p.anuladoMotivo})` : ""}`}
                  {/* E1460 fatia 6: só o estado do documento (gerado, em falta ou erro), nunca o conteúdo nem o PDF. */}
                  {c.estadosDocumento[i] && (
                    <span className="text-muted" data-testid="admin-pagamento-documento" data-estado={c.estadosDocumento[i]!}>
                      {" "}
                      · {ROTULO_ESTADO_DOCUMENTO[c.estadosDocumento[i]!]}
                    </span>
                  )}
                </li>
              ))}
            </ul>
          )}
          <p className="mt-3 text-sm text-ink" data-testid="admin-contrato-totais">
            Confirmados: <strong>{fmtReais(c.totais.confirmado)}</strong> · Aguardando: <strong>{fmtReais(c.totais.aguardando)}</strong>
            {c.totais.anulados > 0 && <span className="text-muted"> · {c.totais.anulados} {plural(c.totais.anulados, "anulado", "anulados")}, fora dos totais</span>}
          </p>
          <p className="mt-2 text-xs text-muted" data-testid="admin-contrato-taxa">
            Taxa de serviço: {c.taxa}
          </p>
        </Panel>
      </div>

      {/* Prompt 32: aditivos (o que mudou, situação, hash e assinaturas) — as mesmas linhas do pacote de provas. */}
      <Panel title="Aditivos" className="mt-4" data-testid="admin-contrato-aditivos">
        <ul className="space-y-1 text-sm text-ink">
          {linhasAditivos(c.provas.aditivos).map((l, i) => (
            <li key={i} className="break-words">
              {l}
            </li>
          ))}
        </ul>
      </Panel>

      <Panel title="Vistorias" className="mt-4" data-testid="admin-contrato-conferencias">
        {c.prazoEntradaEm && (
          <p className="mb-3 text-sm text-muted" data-testid="admin-conferencia-prazo" data-prazo={c.prazoEntradaEm}>
            Prazo da vistoria de entrada: {textoPrazoConferencia(c.prazoEntradaEm)}.
          </p>
        )}
        {c.conferencias.length === 0 ? (
          <p className="text-sm text-muted">Nenhuma vistoria aberta.</p>
        ) : (
          <div className="grid gap-4">
            {c.conferencias.map((conf) => (
              <ConferenciaBloco key={conf.tipo} conf={conf} />
            ))}
          </div>
        )}
        <p className="mt-3 text-xs text-muted">Links das fotos e dos laudos valem 10 minutos; recarregue a página para gerar outros.</p>
      </Panel>
    </div>
  );
}

function ConferenciaBloco({ conf }: { conf: ConferenciaAdmin }) {
  return (
    <section className="min-w-0 rounded-xl border border-line p-3" data-testid={`admin-conferencia-${conf.tipo}`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-title text-base font-semibold text-ink">{TIPO[conf.tipo]}</h3>
        <span className="rounded-full border border-line bg-white px-3 py-1 text-xs font-semibold text-forest" data-testid={`admin-conferencia-${conf.tipo}-estado`}>
          {conf.itemAItem ? TEXTOS_ITEM_A_ITEM_EQUIPE.regime : ROTULO_ESTADO_CONFERENCIA[conf.estado]}
        </span>
      </div>
      {(["proprietario", "inquilino"] as const).map((parte) => {
        const itens = conf.itens.filter((i) => i.parte === parte);
        return (
          <div key={parte} className="mt-3">
            <p className="text-sm font-semibold text-ink">
              Itens do {parte === "proprietario" ? "proprietário" : "inquilino"} ({itens.length})
            </p>
            {itens.length === 0 ? (
              <p className="text-sm text-muted">Nenhum item registrado.</p>
            ) : (
              <ul className="mt-1 divide-y divide-line text-sm">
                {itens.map((i) => (
                  <li key={i.id} className="flex items-start gap-3 py-2">
                    {i.fotoUrl && (
                      <a href={i.fotoUrl} target="_blank" rel="noopener noreferrer" className="shrink-0">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={i.fotoUrl} alt={`Foto: ${i.comodo}`} className="h-16 w-16 rounded-lg object-cover" />
                      </a>
                    )}
                    <div className="min-w-0">
                      <p className="font-semibold text-ink">{i.comodo}</p>
                      <p className="break-words text-muted">{i.descricao}</p>
                      <p className="text-xs text-muted">{dataHoraBRT(i.criadoEm, { semEtiqueta: true })}</p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        );
      })}
      {conf.itemAItem ? (
        <ItemAItemEquipe tipo={conf.tipo} bloco={conf.itemAItem} />
      ) : (
        <ul className="mt-3 space-y-1 text-sm text-ink" data-testid={`admin-conferencia-${conf.tipo}-respostas`}>
          {conf.respostas.length === 0 && <li className="text-muted" data-testid={`admin-conferencia-${conf.tipo}-sem-resposta`}>Nenhuma das partes respondeu a esta vistoria ainda.</li>}
          {conf.respostas.map((r) => (
            <li key={r.parte} className="break-words">
              {PARTE[r.parte]} {r.decisao === "confirmou" ? "confirmou" : "contestou"} em {dataHoraBRT(r.em, { semEtiqueta: true })}
              {r.motivo ? ` — motivo: ${r.motivo}` : ""}
            </li>
          ))}
        </ul>
      )}
      {conf.laudos.map((l) => (
        <p key={l.nome} className="mt-2 flex items-center gap-2 text-sm text-ink">
          <FileCheck2 className="h-4 w-4 shrink-0 text-forest" />
          <span className="min-w-0 break-all">
            Laudo independente ({PARTE[l.parte].toLowerCase()}, {dataHoraBRT(l.em, { semEtiqueta: true })}):{" "}
            {l.url ? (
              <a href={l.url} target="_blank" rel="noopener noreferrer" className="font-semibold text-forest underline">
                {l.nome}
              </a>
            ) : (
              l.nome
            )}
          </span>
        </p>
      ))}
    </section>
  );
}

/** Check-in, tela 5 (0421): a vistoria item a item na tela da equipe — o contador e cada item contestado. */
function ItemAItemEquipe({ tipo, bloco }: { tipo: ConferenciaAdmin["tipo"]; bloco: NonNullable<ConferenciaAdmin["itemAItem"]> }) {
  const numeros: [string, number][] = [
    [TEXTOS_ITEM_A_ITEM_EQUIPE.aceites, bloco.contador.aceites],
    [TEXTOS_ITEM_A_ITEM_EQUIPE.contestadosContador, bloco.contador.contestados],
    [TEXTOS_ITEM_A_ITEM_EQUIPE.porConferir, bloco.contador.porConferir],
  ];
  return (
    <div className="mt-3" data-testid={`admin-conferencia-${tipo}-item-a-item`}>
      <p className="text-sm text-ink" data-testid={`admin-conferencia-${tipo}-contador`}>
        {numeros.map(([rotulo, n]) => `${rotulo}: ${n}`).join(" · ")}
      </p>
      <p className="mt-2 text-sm font-semibold text-ink">{TEXTOS_ITEM_A_ITEM_EQUIPE.contestados}</p>
      {bloco.contestacoes.length === 0 ? (
        <p className="text-sm text-muted">{TEXTOS_ITEM_A_ITEM_EQUIPE.nenhumContestado}</p>
      ) : (
        <ul className="mt-1 divide-y divide-line text-sm">
          {bloco.contestacoes.map((x) => (
            <li key={x.itemId} className="flex items-start gap-3 py-2" data-testid={`admin-conferencia-${tipo}-contestacao`}>
              {x.fotoUrl && (
                <a href={x.fotoUrl} target="_blank" rel="noopener noreferrer" className="shrink-0">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={x.fotoUrl} alt={`Foto da contestação: ${x.comodo}`} className="h-16 w-16 rounded-lg object-cover" />
                </a>
              )}
              <div className="min-w-0">
                <p className="font-semibold text-ink">{x.comodo}</p>
                <p className="break-words text-muted">{x.descricao}</p>
                <p className="break-words text-xs text-ink">{linhaDaContestacaoEquipe(x)}</p>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
