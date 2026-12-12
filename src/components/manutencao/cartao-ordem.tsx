"use client";

import { useEffect, useState } from "react";
import { Clock } from "lucide-react";
import { Panel } from "@/components/dashboard/primitives";
import { Button } from "@/components/ui/button";
import {
  EXEMPLOS_MANUTENCAO,
  PRAZO_MANUTENCAO_H,
  ROTULO_URGENCIA_MANUTENCAO,
  dataHoraBrasilia,
  responderAte,
} from "@/config/atendimento";
import { SO_PRIORITY_META, SO_STATUS_META, categoryLabel, type ServiceOrder, type SOPriority, type SOStatus } from "@/lib/service-orders";
import { prazoDaOrdem, proximosStatus, textoEvento, textoMensagensOrdemVazia, type EventoOrdem, type PapelOrdem } from "@/lib/manutencao-solicitacoes";
import {
  detalheSolicitacao,
  marcarSolucaoProvisoria,
  mudarStatusSolicitacao,
  pedirReclassificacao,
  responderSolicitacao,
  responderSolucaoMorador,
  encerrarChamado,
  type MensagemOrdem,
} from "@/lib/data/manutencao-actions";
import { CONFIRMACAO_MORADOR_H, estadoSolucao, moradorPodeResponder, type OrdemSolucao } from "@/lib/manutencao-solucao";
import { cn } from "@/lib/utils";
import { MSG_CONTATO_NO_CHAMADO, numeroDoChamado } from "@/lib/chamados-estadia/regras";
import { TEXTO_AJUDA_PEDIDA, TEXTO_PRAZO_PASSADO, prazoPassado } from "@/lib/chamados-estadia/prazos";
import { pedirAjudaDaViva } from "@/lib/data/chamados-estadia-actions";
import { MOTIVO_MAX, TEXTO_EQUIPE_NO_CHAMADO, podeEncerrar } from "@/lib/chamados-estadia/resolucao";

/** Prazo do proprietário (critério 2): "Responder até <data/hora de Brasília>" + situação. */
export function PrazoOrdem({ o }: { o: ServiceOrder }) {
  const p = prazoDaOrdem(o, new Date());
  return (
    <p data-testid="prazo-ordem" className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted">
      <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden />
      <span>
        {p.texto} · prazo de {PRAZO_MANUTENCAO_H[o.priority]} h
      </span>
      {p.estado === "respondida" && <span className="rounded-full bg-emerald-50 px-2 py-1 font-medium text-emerald-700">Respondida</span>}
      {/* E1470 F2: sem resposta no prazo, o chamado marca o prazo passado. */}
      {p.estado === "vencido" && (
        <span className="rounded-full bg-red-50 px-2 py-1 font-medium text-red-700" data-testid="ordem-prazo-passado">
          Prazo passado
        </span>
      )}
    </p>
  );
}

const paraSolucao = (o: ServiceOrder): OrdemSolucao => ({
  priority: o.priority,
  openedAt: o.openedAt,
  provisoriaEm: o.provisoriaEm,
  solucaoMarcadaEm: o.solucaoMarcadaEm,
  resolvedAt: o.resolvedAt,
  solucaoConfirmadaEm: o.solucaoConfirmadaEm,
  status: o.status,
});

/** Prompt 59-A: os 4 estados do prazo de solução, sempre visíveis no chamado (morador e dono). */
export const ROTULO_SOLUCAO = { no_prazo: "No prazo", vencido: "Vencido", resolvido_no_prazo: "Resolvido no prazo", resolvido_fora: "Fora do prazo" } as const;
const TOM_SOLUCAO = { no_prazo: "bg-sage-100 text-ink", vencido: "bg-red-50 text-red-700", resolvido_no_prazo: "bg-emerald-50 text-emerald-700", resolvido_fora: "bg-red-50 text-red-700" } as const;

/** Prompt 59: prazo de SOLUÇÃO (horário de Brasília); no urgente, também a provisória. */
export function SolucaoOrdem({ o }: { o: ServiceOrder }) {
  const s = estadoSolucao(paraSolucao(o), new Date());
  const chip = ROTULO_SOLUCAO[s.estado];
  const texto = s.texto.charAt(0).toUpperCase() + s.texto.slice(1);
  return (
    <p data-testid="solucao-ordem" data-estado={s.estado} className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted">
      <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden />
      <span>
        {s.provisoria && <>Provisória até {dataHoraBrasilia(s.provisoria.ate)} · </>}
        {texto}
      </span>
      <span className={cn("rounded-full px-2 py-1 font-medium", TOM_SOLUCAO[s.estado])} data-testid="solucao-estado">
        {chip}
      </span>
    </p>
  );
}

/** Seletor de prioridade com os exemplos da Central de Ajuda e o prazo de cada uma (critério 2 / F30). */
export function SeletorPrioridade({ valor, onChange }: { valor: SOPriority; onChange: (p: SOPriority) => void }) {
  const ordem: SOPriority[] = ["urgente", "media", "baixa"];
  return (
    <fieldset data-testid="seletor-prioridade">
      <legend className="mb-2 block text-sm font-medium text-ink">Prioridade</legend>
      <div className="grid gap-2 sm:grid-cols-3">
        {ordem.map((p) => (
          <label
            key={p}
            className={cn(
              "flex cursor-pointer items-start gap-2 rounded-xl border px-3 py-3 text-sm",
              valor === p ? "border-forest bg-forest/5" : "border-sage-200"
            )}
          >
            <input type="radio" name="prioridade" value={p} checked={valor === p} onChange={() => onChange(p)} className="mt-1" />
            <span className="min-w-0">
              <span className="block font-medium text-ink">
                {ROTULO_URGENCIA_MANUTENCAO[p]} · até {PRAZO_MANUTENCAO_H[p]} h
              </span>
              <span className="block text-xs text-muted">Ex.: {EXEMPLOS_MANUTENCAO[p]}</span>
            </span>
          </label>
        ))}
      </div>
      <p data-testid="prazo-previsto" className="mt-2 text-xs text-muted">
        Se enviar agora, o proprietário tem até {PRAZO_MANUTENCAO_H[valor]} h: {responderAte(valor, new Date())}.
      </p>
    </fieldset>
  );
}

const ROTULO_ACAO: Partial<Record<SOStatus, string>> = { em_andamento: "Iniciar atendimento", resolvido: "Marcar como resolvida" };
const AUTOR: Record<MensagemOrdem["autor"], string> = { voce: "Você", inquilino: "Morador", proprietario: "Proprietário", equipe: "Equipe Viva" };

/** Histórico de exemplo (modo demonstração): sai dos carimbos da própria ordem. */
function eventosDemo(o: ServiceOrder): EventoOrdem[] {
  const ev: EventoOrdem[] = [{ tipo: "aberto", papel: "inquilino", statusPara: "aberto", criadoEm: o.openedAt }];
  if (o.firstResponseAt && o.status !== "aberto") ev.push({ tipo: "status", papel: "proprietario", statusPara: "em_andamento", criadoEm: o.firstResponseAt });
  if (o.resolvedAt) ev.push({ tipo: "status", papel: "proprietario", statusPara: "resolvido", criadoEm: o.resolvedAt });
  return ev;
}

/**
 * Cartão da ordem, igual para os dois lados: prioridade, prazo com data/hora de
 * Brasília e status; aberto, mostra o histórico (cada mudança com data/hora), as
 * mensagens das duas partes e a réplica. As ações seguem o lado de quem vê.
 */
export function CartaoOrdem({
  o,
  papel,
  demo,
  onAtualizada,
}: {
  o: ServiceOrder;
  papel: PapelOrdem;
  demo: boolean;
  onAtualizada: (o: ServiceOrder) => void;
}) {
  const [aberto, setAberto] = useState(false);
  const [eventos, setEventos] = useState<EventoOrdem[] | null>(null);
  const [mensagens, setMensagens] = useState<MensagemOrdem[]>([]);
  const [texto, setTexto] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [recarga, setRecarga] = useState(0);
  const [equipe, setEquipe] = useState(false);

  useEffect(() => {
    if (!aberto || demo) return;
    let vivo = true;
    detalheSolicitacao(o.id)
      .then((r) => {
        if (!vivo) return;
        if (!r.ok) return setErro(r.error);
        setEventos(r.detalhe.eventos);
        setMensagens(r.detalhe.mensagens);
        setEquipe(r.detalhe.equipeNoChamado ?? false);
      })
      .catch(() => vivo && setErro("Sem conexão. Tente de novo."));
    return () => {
      vivo = false;
    };
  }, [aberto, demo, o, recarga]);

  const acoes = proximosStatus(o.status, papel);
  // Demonstração: o histórico sai dos carimbos da própria ordem (nada no banco).
  const historico = demo ? eventosDemo(o) : eventos;

  async function mudar(novo: SOStatus) {
    setErro(null);
    if (demo) {
      const agora = new Date().toISOString();
      onAtualizada({
        ...o,
        status: novo,
        firstResponseAt: papel === "proprietario" ? (o.firstResponseAt ?? agora) : o.firstResponseAt,
        resolvedAt: novo === "resolvido" ? agora : o.resolvedAt,
      });
      return;
    }
    setOcupado(true);
    const r = await mudarStatusSolicitacao(o.id, novo).catch(() => ({ ok: false as const, error: "Sem conexão. Tente de novo." }));
    setOcupado(false);
    if (!r.ok) return setErro(r.error);
    onAtualizada({ ...r.ordem, tenantName: o.tenantName, property: o.property });
    setRecarga((n) => n + 1);
  }

  /** Prompt 59: provisória, confirmação/reabertura do morador e pedido de reclassificação. */
  async function rodarSolucao(fn: () => Promise<{ ok: true; ordem: ServiceOrder } | { ok: false; error: string }>) {
    setErro(null);
    setOcupado(true);
    const r = await fn().catch(() => ({ ok: false as const, error: "Sem conexão. Tente de novo." }));
    setOcupado(false);
    if (!r.ok) return setErro(r.error);
    onAtualizada({ ...o, ...r.ordem, tenantName: o.tenantName, property: o.property, avisadoVencidoEm: o.avisadoVencidoEm });
    setRecarga((n) => n + 1);
  }

  async function enviar(e: React.FormEvent) {
    e.preventDefault();
    if (!texto.trim()) return setErro("Escreva a mensagem.");
    setErro(null);
    if (demo) {
      setMensagens((m) => [...m, { id: `demo-${Date.now()}`, autor: "voce", texto: texto.trim(), criadoEm: new Date().toISOString() }]);
      setTexto("");
      return;
    }
    setOcupado(true);
    const r = await responderSolicitacao(o.id, texto).catch(() => ({ ok: false as const, error: "Sem conexão. Tente de novo." }));
    setOcupado(false);
    if (!r.ok) return setErro(r.error);
    setMensagens((m) => [...m, r.mensagem]);
    setTexto("");
    if (papel === "proprietario" && !o.firstResponseAt) onAtualizada({ ...o, firstResponseAt: r.mensagem.criadoEm });
  }

  return (
    <Panel data-testid="ordem-manutencao" data-status={o.status}>
      <button
        type="button"
        onClick={() => setAberto((v) => !v)}
        aria-expanded={aberto}
        data-testid="solicitacao-cartao"
        className="flex w-full flex-wrap items-start justify-between gap-3 text-left"
      >
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className={cn("rounded-full border px-3 py-1 text-xs font-semibold", SO_PRIORITY_META[o.priority].tone)}>
              {SO_PRIORITY_META[o.priority].label}
            </span>
            <span className="text-sm font-medium text-ink">{categoryLabel(o.category)}</span>
            <span className="min-w-0 truncate text-sm text-muted">· {o.property}</span>
          </div>
          {/* E1470 F1: o número do chamado (o mesmo da Central, que a equipa vê). */}
          {numeroDoChamado(o.numero) && (
            <p className="mt-1 text-xs font-semibold text-muted" data-testid="ordem-numero">
              {numeroDoChamado(o.numero)}
            </p>
          )}
          <p className="mt-2 break-words text-sm text-ink">{o.description}</p>
          <p className="mt-1 text-xs text-muted">
            {papel === "proprietario" && o.tenantName ? `${o.tenantName} · ` : ""}aberta em {dataHoraBrasilia(new Date(o.openedAt))}
          </p>
          <PrazoOrdem o={o} />
          <SolucaoOrdem o={o} />
        </div>
        <span data-testid="status-ordem" className={cn("shrink-0 rounded-full px-3 py-1 text-xs font-medium", SO_STATUS_META[o.status].tone)}>
          {SO_STATUS_META[o.status].label}
        </span>
      </button>

      {/* E1368 (Gerente, 09/12/2026): o botão de chamar terceiros na ordem vencida saiu — a manutenção é do
          proprietário e a Viva não a terceiriza. */}
      {aberto && (
        <div className="mt-3 grid gap-4 border-t border-sage-100 pt-3 lg:grid-cols-2" data-testid="solicitacao-detalhe">
          <section>
            {/* E1470 F1: as fotos do chamado — só as partes abrem (URL assinada pela rota do servidor). */}
            {(o.fotoIds?.length ?? 0) > 0 && (
              <ul className="mb-3 flex flex-wrap gap-2" data-testid="ordem-fotos">
                {o.fotoIds!.map((id, i) => (
                  <li key={id}>
                    <a href={`/api/chamados/foto/${id}`} target="_blank" rel="noopener" className="block">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={`/api/chamados/foto/${id}`} alt={`Foto ${i + 1} do chamado`} loading="lazy" className="h-20 w-20 rounded-lg bg-surface-2 object-cover" />
                    </a>
                  </li>
                ))}
              </ul>
            )}
            <h3 className="mb-2 text-sm font-semibold text-ink">Histórico</h3>
            {historico === null ? (
              <p className="text-sm text-muted">{erro ?? "Carregando…"}</p>
            ) : (
              <ol data-testid="historico-ordem" className="space-y-2 text-sm text-muted">
                {historico.map((ev, i) => (
                  <li key={i}>{textoEvento(ev)}</li>
                ))}
              </ol>
            )}
            {acoes.length > 0 && (
              <div className="mt-3 flex flex-wrap gap-2">
                {acoes.map((a) => (
                  <Button key={a} size="sm" variant="secondary" disabled={ocupado} onClick={() => void mudar(a)}>
                    {ROTULO_ACAO[a]}
                  </Button>
                ))}
              </div>
            )}
            {!demo && <AcoesSolucao o={o} papel={papel} ocupado={ocupado} rodar={rodarSolucao} />}
            {!demo && <PedirAjuda o={o} papel={papel} onPedida={(lados) => onAtualizada({ ...o, ajudaPedidaPor: lados })} />}
            {!demo && podeEncerrar(o, papel === "inquilino" ? "inquilino" : "proprietario") && <EncerrarChamado o={o} rodar={rodarSolucao} ocupado={ocupado} />}
          </section>

          <section>
            <h3 className="mb-2 text-sm font-semibold text-ink">Mensagens</h3>
            <p className="mb-2 text-xs text-muted" data-testid="ordem-sem-contatos">
              {MSG_CONTATO_NO_CHAMADO}
            </p>
            {/* E1470 F3: a equipa entra no chamado (pedida ou com o prazo passado) e fala com os dois lados. */}
            {equipe && (
              <p className="mb-2 rounded-xl bg-forest/5 px-3 py-2 text-xs font-medium text-forest" data-testid="ordem-equipe-no-chamado">
                {TEXTO_EQUIPE_NO_CHAMADO}
              </p>
            )}
            <ul data-testid="mensagens-ordem" className="space-y-2">
              {mensagens.length === 0 && <li className="text-sm text-muted" data-testid="mensagens-ordem-vazio">{textoMensagensOrdemVazia(papel)}</li>}
              {mensagens.map((m) => (
                <li
                  key={m.id}
                  data-autor={m.autor}
                  className={cn("rounded-xl px-3 py-2 text-sm", m.autor === "voce" ? "bg-forest/5" : m.autor === "equipe" ? "border border-forest/20 bg-surface" : "bg-sage-100")}
                >
                  <span className="block text-xs text-muted">
                    {AUTOR[m.autor]} · {dataHoraBrasilia(new Date(m.criadoEm))}
                  </span>
                  <span className="block whitespace-pre-wrap break-words text-ink">{m.texto}</span>
                </li>
              ))}
            </ul>
            <form onSubmit={enviar} className="mt-3 space-y-2">
              <label className="block">
                <span className="mb-1 block text-sm font-medium text-ink">Sua mensagem</span>
                <textarea
                  rows={2}
                  maxLength={2000}
                  value={texto}
                  onChange={(e) => setTexto(e.target.value)}
                  className="w-full rounded-xl border border-sage-200 px-4 py-3 text-sm outline-none focus:border-sage"
                />
              </label>
              {erro && historico !== null && (
                <p role="alert" className="text-sm text-red-600">
                  {erro}
                </p>
              )}
              <Button type="submit" size="sm" variant="secondary" disabled={ocupado}>
                Enviar mensagem
              </Button>
            </form>
          </section>
        </div>
      )}
    </Panel>
  );
}

/** Prompt 59: ações do prazo de solução, pelo lado de quem vê. Nada de valor (D7). */
function AcoesSolucao({
  o,
  papel,
  ocupado,
  rodar,
}: {
  o: ServiceOrder;
  papel: PapelOrdem;
  ocupado: boolean;
  rodar: (fn: () => Promise<{ ok: true; ordem: ServiceOrder } | { ok: false; error: string }>) => void;
}) {
  const [pedindo, setPedindo] = useState(false);
  const [motivo, setMotivo] = useState("");
  const agora = new Date();
  const sol = estadoSolucao(paraSolucao(o), agora);
  const resolvida = o.status === "resolvido";
  if (papel === "proprietario") {
    return (
      <div className="mt-3 space-y-2">
        {o.priority === "urgente" && !resolvida && !o.provisoriaEm && (
          <Button size="sm" variant="outline" disabled={ocupado} onClick={() => rodar(() => marcarSolucaoProvisoria(o.id))} data-testid="ordem-provisoria">
            Solução provisória aplicada
          </Button>
        )}
        {o.provisoriaEm && <p className="text-xs text-muted">Solução provisória marcada em {dataHoraBrasilia(new Date(o.provisoriaEm))}.</p>}

        {!resolvida && !o.reclassificacaoPedidaEm && !pedindo && (
          <button type="button" className="block text-xs font-medium text-muted underline" onClick={() => setPedindo(true)} data-testid="ordem-pedir-reclassificacao">
            Pedir reclassificação da prioridade
          </button>
        )}
        {pedindo && (
          <div className="space-y-2">
            <textarea value={motivo} onChange={(e) => setMotivo(e.target.value)} rows={2} maxLength={500} placeholder="Por que a prioridade deve mudar" aria-label="Motivo da reclassificação" className="w-full rounded-xl border border-sage-200 px-3 py-2 text-sm" data-testid="ordem-motivo-reclassificacao" />
            <div className="flex flex-wrap gap-2">
              <Button size="sm" variant="secondary" disabled={ocupado || motivo.trim().length < 5} onClick={() => rodar(() => pedirReclassificacao(o.id, motivo))} data-testid="ordem-enviar-reclassificacao">
                Enviar pedido
              </Button>
              <Button size="sm" variant="outline" onClick={() => setPedindo(false)}>
                Voltar
              </Button>
            </div>
            <p className="text-xs text-muted">Quem muda a prioridade é o atendimento da Viva.</p>
          </div>
        )}
        {o.reclassificacaoPedidaEm && !resolvida && <p className="text-xs text-muted">Pedido de reclassificação enviado. O atendimento da Viva decide.</p>}
        {o.prioridadeOriginal && <p className="text-xs text-muted">Prioridade mudada pelo atendimento da Viva (era {ROTULO_URGENCIA_MANUTENCAO[o.prioridadeOriginal].toLowerCase()}).</p>}
      </div>
    );
  }
  return (
    <div className="mt-3 space-y-2">
      {moradorPodeResponder(paraSolucao(o), agora) && (
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="secondary" disabled={ocupado} onClick={() => rodar(() => responderSolucaoMorador(o.id, "confirmar"))} data-testid="ordem-confirmar-solucao">
            Confirmar solução
          </Button>
          <Button size="sm" variant="outline" disabled={ocupado} onClick={() => rodar(() => responderSolucaoMorador(o.id, "reabrir"))} data-testid="ordem-reabrir">
            Ainda não resolveu
          </Button>
          <p className="w-full text-xs text-muted" data-testid="ordem-responder-ate">
            Responda até {dataHoraBrasilia(new Date(Date.parse(o.solucaoMarcadaEm!) + CONFIRMACAO_MORADOR_H * 3_600_000))} (horário de Brasília). Sem
            resposta, vale a solução marcada pelo proprietário.
          </p>
        </div>
      )}
      {sol.estado === "vencido" && !resolvida && o.avisadoVencidoEm && (
        <p className="text-xs text-muted" data-testid="ordem-dono-avisado">
          O proprietário foi avisado em {dataHoraBrasilia(new Date(o.avisadoVencidoEm))} (horário de Brasília).
        </p>
      )}
    </div>
  );
}

/**
 * E1470 F3: quem abriu (a moradora) encerra o próprio chamado ainda aberto, com motivo. O servidor confere tudo outra vez.
 */
function EncerrarChamado({
  o,
  ocupado,
  rodar,
}: {
  o: ServiceOrder;
  ocupado: boolean;
  rodar: (fn: () => Promise<{ ok: true; ordem: ServiceOrder } | { ok: false; error: string }>) => Promise<void>;
}) {
  const [abrindo, setAbrindo] = useState(false);
  const [motivo, setMotivo] = useState("");
  if (!abrindo) {
    return (
      <div className="mt-3">
        <Button size="sm" variant="outline" disabled={ocupado} onClick={() => setAbrindo(true)} data-testid="ordem-encerrar">
          Encerrar chamado
        </Button>
      </div>
    );
  }
  return (
    <div className="mt-3 space-y-2" data-testid="ordem-encerrar-caixa">
      <label className="block">
        <span className="mb-1 block text-sm font-medium text-ink">Por que encerra o chamado?</span>
        <textarea
          rows={2}
          maxLength={MOTIVO_MAX}
          value={motivo}
          onChange={(e) => setMotivo(e.target.value)}
          data-testid="ordem-encerrar-motivo"
          className="w-full rounded-xl border border-sage-200 px-4 py-3 text-sm outline-none focus:border-sage"
        />
      </label>
      <p className="text-xs text-muted">O motivo fica na conversa: o proprietário e a equipe da Viva leem.</p>
      <div className="flex flex-wrap gap-2">
        <Button size="sm" variant="secondary" disabled={ocupado} onClick={() => void rodar(() => encerrarChamado(o.id, motivo))} data-testid="ordem-encerrar-confirmar">
          Encerrar
        </Button>
        <Button size="sm" variant="ghost" disabled={ocupado} onClick={() => setAbrindo(false)}>
          Voltar
        </Button>
      </div>
    </div>
  );
}

/**
 * E1470 F2: com o prazo da primeira resposta passado, os dois lados podem pedir ajuda à Viva (uma vez cada). O servidor
 * confere tudo outra vez; aqui só se mostra a porta.
 */
function PedirAjuda({ o, papel, onPedida }: { o: ServiceOrder; papel: PapelOrdem; onPedida: (lados: ("inquilino" | "proprietario")[]) => void }) {
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const jaPediram = o.ajudaPedidaPor ?? [];
  if (!prazoPassado(o, new Date())) return null;
  if (jaPediram.includes(papel)) {
    return (
      <p className="mt-3 text-sm text-ink" role="status" data-testid="ordem-ajuda-pedida">
        {TEXTO_AJUDA_PEDIDA}
      </p>
    );
  }
  async function pedir() {
    setErro(null);
    setOcupado(true);
    const r = await pedirAjudaDaViva(o.id).catch(() => ({ ok: false as const, error: "Sem conexão. Tente de novo." }));
    setOcupado(false);
    if (!r.ok) return setErro(r.error);
    onPedida([...jaPediram, papel]);
  }
  return (
    <div className="mt-3 space-y-2" data-testid="ordem-pedir-ajuda">
      <p className="text-sm text-ink">{TEXTO_PRAZO_PASSADO}</p>
      <Button size="sm" variant="secondary" disabled={ocupado} onClick={() => void pedir()} data-testid="ordem-pedir-ajuda-botao">
        Pedir ajuda à Viva
      </Button>
      {erro && (
        <p role="alert" className="text-sm text-red-600">
          {erro}
        </p>
      )}
    </div>
  );
}
