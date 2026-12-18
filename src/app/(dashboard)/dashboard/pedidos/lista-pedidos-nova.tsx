"use client";

/*
  §30 (18/12) — a lista nova dos Pedidos do morador, igual ao mockup e1422-meus-pedidos.html refeito a 17/12
  (docs/mockups-pedidos/e1422-meus-pedidos-17-12.html). Só com PEDIDOS_LISTA_NOVA ligado (lib/flags). Os textos, a pílula, as linhas,
  o resumo e as ações saem de lib/pedidos/lista-nova.ts; os choques com as regras da casa estão nas notas do mockup.
*/
import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "@/components/ui/link";
import { MessageSquare, X } from "lucide-react";
import { VazioOnboardingBloco } from "@/components/onboarding/vazio-onboarding";
import { VAZIOS_ONBOARDING } from "@/lib/onboarding/vazios";
import { ProblemaComIsto } from "@/components/ajuda/problema-com-isto";
import { cn } from "@/lib/utils";
import { rotuloPreco, textoPreco } from "@/lib/cartao-preco";
import { totalMesDaLinha } from "@/lib/precos";
import { statusHumano } from "@/lib/status-humano";
import { ofertaAguardaMorador, RESPOSTA_STATUS_LABEL } from "@/lib/pedidos/pedidos";
import { DIAS_AVISO_RENOVAR, TEXTO_AVISO_RENOVAR, dataPedidoBR, textoAcimaDoTeto } from "@/lib/pedidos/campos";
import { TEXTO_ENCERRAR_CONFIRMA, TEXTO_LIMITE_CHEIO, podePublicarOutro } from "@/lib/pedidos/vida-pedido";
import {
  TEXTOS_LISTA_PEDIDOS as T,
  acoesDoCartao,
  contagemDePedidos,
  estadoDoCartao,
  fotoDoPedido,
  linhasDoCartao,
  resumoDoCartao,
  tituloDoCartao,
  type PedidoDaLista,
  type Tom,
} from "@/lib/pedidos/lista-nova";
import {
  aceitarResposta,
  excluirPedido,
  pausarPedido,
  recusarResposta,
  renovarPedido,
} from "@/lib/data/pedidos-actions";
import { E } from "@/lib/pedidos/lista-nova-estilo";
import { NotifPrefs } from "./pedidos-client";

type Pedido = PedidoDaLista & { pausado_em?: string | null };
type Resposta = {
  id: string;
  pedido_id: string;
  mensagem: string | null;
  status: string;
  properties: { id: string; title: string; city: string; monthly_price: number; condo_fee?: number | null; utilities_mode?: string | null; utilities_estimate?: number | null; available_from?: string | null } | null;
};

// As cores das pílulas do mockup (.pill.open, .pill.resp, .pill.closed); o pausado usa o âmbar da casa.
const TOM: Record<Tom, string> = { aberto: E.pilulaAberto, respostas: E.pilulaRespostas, pausado: E.pilulaPausado, fechado: E.pilulaFechado };
const BTN_CHEIO = E.botao;
const BTN_FANTASMA = E.botaoFantasma;

export function ListaPedidosNova({
  pedidos,
  respostas,
  prefs,
}: {
  pedidos: Pedido[];
  respostas: Resposta[];
  prefs: { email: boolean } | null;
}) {
  const router = useRouter();
  const editado = useSearchParams().get("editado") === "1";
  const [agora] = useState(() => Date.now());
  const [busy, setBusy] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(editado ? "Pedido atualizado. As mudanças já valem para os proprietários." : null);
  const [erro, setErro] = useState<string | null>(null);
  const [confirmarEncerrar, setConfirmarEncerrar] = useState<string | null>(null);
  const [abertas, setAbertas] = useState<string | null>(null);
  const [encerrados, setEncerrados] = useState<string[]>([]);
  const visiveis = pedidos.filter((p) => !encerrados.includes(p.id));
  const temVaga = podePublicarOutro(
    visiveis.map((p) => ({ status: p.status, pausadoEm: p.pausado_em ?? null })),
    new Date(agora),
  );

  async function run(key: string, fn: () => Promise<{ ok: boolean; error?: string }>) {
    setBusy(key);
    setErro(null);
    const res = await fn();
    setBusy(null);
    if (!res.ok) setErro(res.error ?? "Não foi possível agora. Tente de novo.");
    router.refresh();
    return res.ok;
  }

  const respostasDe = (id: string) => respostas.filter((r) => r.pedido_id === id);

  return (
    <div className={E.tela} data-testid="lista-pedidos-nova">
      <h1 className={E.titulo}>{T.titulo}</h1>
      {visiveis.length > 0 && (
        <p className={E.contagem} data-testid="pedidos-contagem">
          {contagemDePedidos(visiveis)}
        </p>
      )}
      {aviso && (
        <p role="status" className="mb-4 rounded-lg bg-sage-100 px-3 py-2 text-sm text-forest" data-testid="pedidos-aviso">
          {aviso}
        </p>
      )}
      {erro && (
        <p role="alert" className="mb-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700" data-testid="pedidos-erro">
          {erro}
        </p>
      )}

      {visiveis.length === 0 ? (
        <VazioOnboardingBloco vazio={VAZIOS_ONBOARDING.pedidosMorador} ilustracao="cidade" />
      ) : (
        <>
          {temVaga ? (
            <Link
              href="/dashboard/pedidos/novo"
              className={E.novo}
              data-testid="pedidos-novo"
            >
              {T.novo}
            </Link>
          ) : (
            <p className={E.limite} data-testid="pedidos-limite">
              {TEXTO_LIMITE_CHEIO}
            </p>
          )}

          {visiveis.map((p) => {
            const rs = respostasDe(p.id);
            const estado = estadoDoCartao(p.status, rs.length);
            const l = linhasDoCartao(p);
            const resumo = resumoDoCartao(p, rs.length);
            const acoes = acoesDoCartao(p.status, rs.length);
            const expira = Date.parse(p.expira_em);
            const pertoDeVencer = p.status === "ativo" && expira > agora && expira - agora <= DIAS_AVISO_RENOVAR * 86_400_000;
            return (
              <article
                key={p.id}
                id={`pedido-${p.id}`}
                className={E.cartao}
                data-testid="meu-pedido"
                data-pedido={p.id}
                data-estado={estado.tom}
              >
                <div
                  aria-hidden
                  className={cn(E.foto, estado.fechado && E.fotoFechado)}
                  style={{ backgroundImage: `url('${fotoDoPedido(p.id)}')` }}
                  data-testid="pedido-foto"
                />
                <div className={E.corpo}>
                  {pertoDeVencer && (
                    <div className={E.renovarAviso} data-testid="pedido-renovar-aviso">
                      <span>
                        <strong>{TEXTO_AVISO_RENOVAR}.</strong> Ele sai do ar em {dataPedidoBR(p.expira_em)}.
                      </span>
                      <button type="button" className={BTN_FANTASMA} onClick={() => run(`renew-${p.id}`, () => renovarPedido(p.id))} disabled={busy === `renew-${p.id}`} data-testid="pedido-renovar">
                        Renovar
                      </button>
                    </div>
                  )}
                  <div className={E.linhaTitulo}>
                    <h2 className={E.tituloCartao}>{tituloDoCartao(p)}</h2>
                    <span className={cn(E.pilula, TOM[estado.tom])} data-testid="pedido-estado">
                      {estado.rotulo}
                    </span>
                  </div>
                  <p className={E.meta} data-testid="meu-pedido-resumo">
                    <b className={E.metaForte}>{l.onde.cidade}</b> · {l.onde.resto}
                    <br />
                    De <b className={E.metaForte}>{l.quando.data}</b>, por <b className={E.metaForte}>{l.quando.prazo}</b> · {l.quando.resto}
                    <br />
                    {l.quanto.prefixo ? `${l.quanto.prefixo} ` : ""}
                    <b className={E.metaForte}>{l.quanto.valor}</b>
                    {l.quanto.resto ? ` · ${l.quanto.resto}` : ""}
                  </p>
                  <p className={E.resumo} data-testid="pedido-situacao">
                    {resumo.destaque && <b className={E.resumoForte}>{resumo.destaque}</b>}
                    {resumo.destaque ? " " : ""}
                    {resumo.texto}
                  </p>

                  {acoes.length > 0 && (
                    <div className={E.acoes} data-testid="pedido-acoes">
                      {acoes.map((a) => {
                        if (a === "compativeis")
                          return (
                            <Link key={a} href={`/dashboard/pedidos/${p.id}`} className={BTN_CHEIO} data-testid="pedido-compativeis">
                              {T.verCompativeis}
                            </Link>
                          );
                        if (a === "respostas")
                          return (
                            <button
                              key={a}
                              type="button"
                              className={estado.fechado ? E.botaoFantasmaLargo : BTN_CHEIO}
                              aria-expanded={abertas === p.id}
                              onClick={() => setAbertas((x) => (x === p.id ? null : p.id))}
                              data-testid="pedido-ver-respostas"
                            >
                              {abertas === p.id ? T.esconderRespostas : T.verRespostas(rs.length)}
                            </button>
                          );
                        if (a === "reativar")
                          return (
                            <button key={a} type="button" className={BTN_CHEIO} disabled={busy === `pause-${p.id}`} onClick={() => run(`pause-${p.id}`, () => pausarPedido(p.id, false))} data-testid="pedido-reativar">
                              {T.reativar}
                            </button>
                          );
                        if (a === "renovar")
                          return (
                            <button
                              key={a}
                              type="button"
                              className={E.botaoFantasmaLargo}
                              disabled={busy === `renew-${p.id}`}
                              onClick={() => run(`renew-${p.id}`, () => renovarPedido(p.id))}
                              data-testid="pedido-renovar"
                            >
                              {T.reativar}
                            </button>
                          );
                        if (a === "editar")
                          return (
                            <Link key={a} href={`/dashboard/pedidos/novo?editar=${p.id}`} className={BTN_FANTASMA} data-testid="pedido-editar">
                              {T.editar}
                            </Link>
                          );
                        return (
                          <button key={a} type="button" className={BTN_FANTASMA} onClick={() => setConfirmarEncerrar(p.id)} data-testid="pedido-encerrar">
                            {T.encerrar}
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {confirmarEncerrar === p.id && (
                    <div className={E.encerrarCaixa} data-testid="pedido-encerrar-confirmacao">
                      <p className="text-ink">{TEXTO_ENCERRAR_CONFIRMA}</p>
                      <div className="mt-2 flex flex-wrap gap-2">
                        <button
                          type="button"
                          className={E.encerrarBotao}
                          disabled={busy === `del-${p.id}`}
                          data-testid="pedido-encerrar-confirmar"
                          onClick={() => {
                            setConfirmarEncerrar(null);
                            void run(`del-${p.id}`, () => excluirPedido(p.id)).then((ok) => {
                              if (!ok) return;
                              setEncerrados((x) => [...x, p.id]);
                              setAviso("Pedido encerrado. Ele não aparece mais para os proprietários.");
                            });
                          }}
                        >
                          {T.encerrar}
                        </button>
                        <button type="button" className={BTN_FANTASMA} onClick={() => setConfirmarEncerrar(null)}>
                          Voltar
                        </button>
                      </div>
                    </div>
                  )}

                  {abertas === p.id && (
                    <div className={E.respostas} data-testid="pedido-respostas">
                      {rs.map((r) => (
                        <div key={r.id} className={E.resposta}>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-medium text-ink">{r.properties?.title ?? "Imóvel"}</span>
                            <span className={E.respostaEstado}>
                              {RESPOSTA_STATUS_LABEL[r.status] ?? statusHumano(r.status)}
                            </span>
                          </div>
                          {r.properties && (
                            <p className="mt-1 text-muted">
                              {r.properties.city} · {textoPreco(rotuloPreco({ mensal: totalMesDaLinha(r.properties) }))}
                            </p>
                          )}
                          {r.properties && textoAcimaDoTeto(totalMesDaLinha(r.properties), p.orcamento_mensal) && (
                            <p className="mt-1 text-xs font-semibold text-amber-800" data-testid="resposta-acima-teto">
                              {textoAcimaDoTeto(totalMesDaLinha(r.properties), p.orcamento_mensal)}
                            </p>
                          )}
                          {r.mensagem && <p className="mt-2 text-ink">{r.mensagem}</p>}
                          <div className={E.respostaAcoes}>
                            {r.properties && (
                              <Link href={`/imoveis/${r.properties.id}`} className="text-sm font-medium text-forest underline">
                                Ver imóvel
                              </Link>
                            )}
                            {ofertaAguardaMorador(r.status) && (
                              <>
                                <button type="button" className={BTN_FANTASMA} disabled={busy === `ok-${r.id}`} onClick={() => run(`ok-${r.id}`, () => aceitarResposta(r.id))}>
                                  <MessageSquare className="mr-1 inline h-4 w-4" /> Aceitar para conversa
                                </button>
                                <button type="button" className={BTN_FANTASMA} disabled={busy === `no-${r.id}`} onClick={() => run(`no-${r.id}`, () => recusarResposta(r.id))}>
                                  <X className="mr-1 inline h-4 w-4" /> Recusar
                                </button>
                              </>
                            )}
                            {r.status === "aceita_para_conversa" && (
                              <Link href="/dashboard/mensagens" className="text-xs font-medium text-forest underline">
                                Conversa aberta: ir para mensagens
                              </Link>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  <ProblemaComIsto tipo="pedido" id={p.id} className="mt-3" />
                </div>
              </article>
            );
          })}
          <p className={E.nota}>{T.nota}</p>
        </>
      )}

      <NotifPrefs inicial={prefs} />
    </div>
  );
}
