"use client";

import { useEffect, useId, useRef, useState, useSyncExternalStore } from "react";
import Link from "@/components/ui/link";
import { useRouter } from "next/navigation";
import { AlertTriangle, Bell } from "lucide-react";
import { cn } from "@/lib/utils";
import { CLASSE_SINO_FAIXA, CirculoDoSino } from "@/components/menu-unico/pecas";
import { EVENTOS_CONTADORES, INTERVALO_CONTADORES_MS } from "@/lib/painel/contadores";
import type { PrioridadeAviso } from "@/lib/notifications/avisos";
import { useAuthStore } from "@/lib/store";
import { salvarModo } from "@/lib/salvar-modo";
import { rotuloDoPapelDoItem, trocaAoAbrir } from "@/lib/menu-unico/modo-do-item";
import { COR_PRIORIDADE, ROTA_AVISOS, ROTULO_PRIORIDADE, VER_TODAS, seloDePrioridadeVisivel, acaoDaFaixa, criticosDoModo, destinoDoAviso, rotuloContagem, type AvisoTela } from "@/lib/notifications/sino";
import { NADA_AGUARDANDO, type AguardandoPorPapel } from "@/lib/perfil/reputacao-do-modo";

/*
  E444 itens 3 e 4 — o sino dos topos (computador e celular) e a faixa de crítico. Uma leitura só para os dois sinos e a
  faixa (loja do módulo): ao montar, ao voltar o foco, a cada minuto com a aba visível, ao abrir o sino e quando uma tela
  avisa (EVENTOS_CONTADORES). Clique no aviso: marca lido (POST, keepalive) e leva à tela do evento.
*/
interface EstadoAvisos {
  naoLidas: number;
  maiorPrioridade: PrioridadeAviso | null;
  recentes: AvisoTela[];
  criticos: AvisoTela[];
  /** E1487-A (o trio, ponto 3): o que aguarda em cada papel — o ponto do seletor do menu lê daqui (a fonte do sino). */
  aguardando: AguardandoPorPapel;
  falhou: boolean;
  lido: boolean;
}

const INICIAL: EstadoAvisos = { naoLidas: 0, maiorPrioridade: null, recentes: [], criticos: [], aguardando: NADA_AGUARDANDO, falhou: false, lido: false };
let estado = INICIAL;
const ouvintes = new Set<() => void>();
let emCurso: Promise<void> | null = null;
// E533: muda a cada marcação na tela — uma leitura que começou antes não sobrescreve o que acabou de ser marcado.
let versao = 0;
let pararGlobal = () => {};

function normalizarAguardando(a: unknown): AguardandoPorPapel {
  const o = (a && typeof a === "object" ? a : {}) as Partial<Record<keyof AguardandoPorPapel, unknown>>;
  const n = (v: unknown) => (typeof v === "number" && Number.isFinite(v) && v > 0 ? Math.floor(v) : 0);
  return { candidaturas: n(o.candidaturas), mensagensMorador: n(o.mensagensMorador) };
}

function publicar(novo: EstadoAvisos) {
  estado = novo;
  for (const o of ouvintes) o();
}

export function lerAvisos(): Promise<void> {
  if (emCurso) return emCurso;
  const v = versao;
  emCurso = fetch(ROTA_AVISOS, { cache: "no-store", credentials: "same-origin" })
    .then(async (r) => {
      if (!r.ok) throw new Error(String(r.status));
      const j = (await r.json()) as Partial<EstadoAvisos>;
      // Estado velho: houve marcação depois que esta leitura saiu (a gravação dispara uma leitura nova).
      if (v !== versao) return;
      publicar({
        naoLidas: typeof j.naoLidas === "number" && j.naoLidas > 0 ? j.naoLidas : 0,
        maiorPrioridade: j.maiorPrioridade ?? null,
        recentes: Array.isArray(j.recentes) ? j.recentes : [],
        criticos: Array.isArray(j.criticos) ? j.criticos : [],
        aguardando: normalizarAguardando(j.aguardando),
        falhou: false,
        lido: true,
      });
    })
    .catch(() => publicar({ ...estado, falhou: true, lido: true }))
    .finally(() => {
      emCurso = null;
    });
  return emCurso;
}

function assinar(o: () => void) {
  ouvintes.add(o);
  if (ouvintes.size === 1) {
    void lerAvisos();
    let ultima = 0;
    const ler = () => {
      ultima = Date.now();
      void lerAvisos();
    };
    const aoVoltar = () => {
      if (document.visibilityState === "visible" && Date.now() - ultima > 2000) ler();
    };
    const t = setInterval(() => document.visibilityState === "visible" && ler(), INTERVALO_CONTADORES_MS);
    for (const e of EVENTOS_CONTADORES) window.addEventListener(e, ler);
    window.addEventListener("focus", aoVoltar);
    document.addEventListener("visibilitychange", aoVoltar);
    pararGlobal = () => {
      clearInterval(t);
      for (const e of EVENTOS_CONTADORES) window.removeEventListener(e, ler);
      window.removeEventListener("focus", aoVoltar);
      document.removeEventListener("visibilitychange", aoVoltar);
    };
  }
  return () => {
    ouvintes.delete(o);
    if (ouvintes.size === 0) pararGlobal();
  };
}

export function useAvisos(): EstadoAvisos {
  return useSyncExternalStore(assinar, () => estado, () => INICIAL);
}

/**
 * E1487, emenda variante A (ponto 6): o aviso com papel (o de contrato) abre no modo desse papel — a barra, a faixa e o
 * menu trocam junto, sem recarregar, e o modo fica gravado no perfil. Aviso sem papel: o modo fica.
 */
function abrirNoModoDoAviso(a: AvisoTela) {
  const loja = useAuthStore.getState();
  const alvo = trocaAoAbrir({ papel: a.papel, modoAtual: loja.activeMode === "owner" ? "owner" : "tenant", isOwner: true });
  if (!alvo) return;
  loja.setActiveMode(alvo);
  useAuthStore.setState({ papelConhecido: true });
  void salvarModo(alvo).catch(() => false);
}

/** Marca lido (sem segurar a navegação) e já tira da contagem na tela. */
export function marcarLidoEIr(a: AvisoTela, irPara: (href: string) => void) {
  abrirNoModoDoAviso(a);
  if (!a.lido_em) {
    versao++;
    fetch(ROTA_AVISOS, {
      method: "POST",
      keepalive: true,
      credentials: "same-origin",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: a.id }),
    })
      .then(() => lerAvisos())
      .catch(() => {});
    const agora = new Date().toISOString();
    const marca = (x: AvisoTela) => (x.id === a.id ? { ...x, lido_em: agora } : x);
    publicar({ ...estado, naoLidas: Math.max(0, estado.naoLidas - 1), recentes: estado.recentes.map(marca), criticos: estado.criticos.map(marca) });
  }
  irPara(destinoDoAviso(a.url));
}

/** E533: "Marcar todas como lidas" (o sino e a lista). Tira a contagem na hora; a gravação confirma com uma leitura nova. */
export function marcarTodosLidos(): Promise<boolean> {
  versao++;
  const agora = new Date().toISOString();
  const marca = (x: AvisoTela) => (x.lido_em ? x : { ...x, lido_em: agora });
  publicar({ ...estado, naoLidas: 0, aguardando: NADA_AGUARDANDO, recentes: estado.recentes.map(marca), criticos: estado.criticos.map(marca) });
  return fetch(ROTA_AVISOS, {
    method: "POST",
    credentials: "same-origin",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ todos: true }),
  })
    .then(async (r) => {
      const ok = r.ok && ((await r.json().catch(() => null)) as { ok?: boolean } | null)?.ok === true;
      versao++;
      await lerAvisos();
      return ok;
    })
    .catch(async () => {
      versao++;
      await lerAvisos();
      return false;
    });
}

/**
 * E502: lido × não lido precisam se distinguir de relance. O fundo antigo usava um verde "50" que não existe no tema e não
 * pintava nada. Não lido: fundo sage-100 com barra verde à esquerda, ponto verde e título em negrito; lido: branco,
 * título em peso normal. Vale no sino e em "Ver todas".
 */
export function classeDoAviso(lido: boolean): string {
  return lido ? "border-l-4 border-transparent bg-white" : "border-l-4 border-forest bg-sage-100";
}

/** O ponto do não lido (com "Não lido" para leitor de tela); no lido, o mesmo espaço vazio para o texto não pular. */
export function MarcaLeitura({ lido }: { lido: boolean }) {
  if (lido) return <span className="mt-1 h-2.5 w-2.5 shrink-0" aria-hidden />;
  return (
    <>
      <span className="mt-1 h-2.5 w-2.5 shrink-0 rounded-full bg-forest" aria-hidden data-testid="aviso-ponto-nao-lido" />
      <span className="sr-only">Não lido. </span>
    </>
  );
}

export function SeloPrioridade({ prioridade }: { prioridade: PrioridadeAviso }) {
  // E1391 (D7): a prioridade normal não ganha etiqueta (era o "Normal" interno à vista de quem lê).
  if (!seloDePrioridadeVisivel(prioridade)) return null;
  return (
    <span className={cn("inline-flex shrink-0 items-center rounded-full px-2 py-1 text-[11px] font-semibold", COR_PRIORIDADE[prioridade])} data-testid="aviso-prioridade" data-prioridade={prioridade}>
      {ROTULO_PRIORIDADE[prioridade]}
    </span>
  );
}

function quando(iso: string): string {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? "" : d.toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", dateStyle: "short", timeStyle: "short" });
}

/** Item 3: o sino com o número de não lidas (até "9+") na cor da maior prioridade e o painel com os últimos 8. */
/**
 * `naFaixa` (E1427): o sino da faixa do menu único — o mesmo painel dos avisos, com o desenho das capturas aprovadas
 * (ícone de 24 px, número branco no verde, à esquerda da faixa no celular).
 */
export function SinoAvisos({ px, naFaixa }: { px: string; naFaixa?: boolean }) {
  const s = useAvisos();
  const router = useRouter();
  const [aberto, setAberto] = useState(false);
  const caixa = useRef<HTMLDivElement>(null);
  const idPainel = useId();
  useEffect(() => {
    if (!aberto) return;
    const fora = (e: MouseEvent) => {
      if (!caixa.current?.contains(e.target as Node)) setAberto(false);
    };
    const esc = (e: KeyboardEvent) => {
      if (e.key === "Escape") setAberto(false);
    };
    document.addEventListener("mousedown", fora);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("mousedown", fora);
      document.removeEventListener("keydown", esc);
    };
  }, [aberto]);
  const rotulo = rotuloContagem(s.naoLidas);
  const cor = COR_PRIORIDADE[s.maiorPrioridade ?? "normal"];
  return (
    <div className={naFaixa ? "relative lg:order-1" : "relative"} ref={caixa}>
      <button
        type="button"
        aria-haspopup="dialog"
        aria-expanded={aberto}
        aria-controls={aberto ? idPainel : undefined}
        aria-label={rotulo ? `Notificações: ${s.naoLidas} não lidas` : "Notificações"}
        onClick={() => {
          setAberto((v) => !v);
          if (!aberto) void lerAvisos();
        }}
        className={naFaixa ? CLASSE_SINO_FAIXA : "relative grid h-11 w-11 place-items-center rounded-lg text-ink hover:bg-surface-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest"}
        data-testid={`sino-${px}`}
      >
        {naFaixa ? (
          // SEQ-2 (seguimento da casca, 16/12): na faixa do menu único, o sino do mockup (o círculo de 34 px com borda e o
          // contador #C2410C) — a mesma peça do protótipo. A prioridade fica no data-prioridade e no texto do painel.
          <CirculoDoSino contagem={rotulo} testIdContagem={`sino-${px}-contagem`} prioridade={s.maiorPrioridade ?? "normal"} />
        ) : (
          <>
            <Bell className="h-5 w-5" aria-hidden />
            {rotulo && (
              <span
                className={cn("absolute right-0.5 top-0.5 inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1 text-[11px] font-semibold leading-none", cor)}
                aria-hidden
                data-testid={`sino-${px}-contagem`}
                data-prioridade={s.maiorPrioridade ?? "normal"}
              >
                {rotulo}
              </span>
            )}
          </>
        )}
      </button>
      {aberto && (
        <div
          id={idPainel}
          role="dialog"
          aria-label="Avisos"
          className={cn(
            "fixed inset-x-4 top-16 z-50 max-h-[calc(100dvh-6rem)] overflow-y-auto rounded-xl border border-line bg-white shadow-flutuante sm:absolute sm:inset-x-auto sm:top-full sm:mt-2 sm:w-96",
            // Na faixa do menu único o sino fica à esquerda até ao computador (lá, à direita, ao lado da foto).
            naFaixa ? "sm:left-0 lg:left-auto lg:right-0" : "sm:right-0"
          )}
          data-testid={`sino-${px}-painel`}
        >
          <div className="flex items-center justify-between gap-2 border-b border-line px-4 py-2">
            <p className="font-title text-base font-semibold text-ink">Avisos</p>
            {s.naoLidas > 0 && (
              <button
                type="button"
                onClick={() => void marcarTodosLidos()}
                className="min-h-11 text-sm font-semibold text-forest underline underline-offset-4"
                data-testid={`sino-${px}-marcar-todas`}
              >
                Marcar todas como lidas
              </button>
            )}
          </div>
          {s.falhou && !s.recentes.length ? (
            <p role="alert" className="px-4 py-4 text-sm text-amber-900">Não foi possível carregar os avisos agora.</p>
          ) : !s.lido ? (
            <p className="px-4 py-4 text-sm text-muted">Carregando…</p>
          ) : !s.recentes.length ? (
            <p className="px-4 py-4 text-sm text-muted">Nenhum aviso por enquanto.</p>
          ) : (
            <ul className="divide-y divide-line">
              {s.recentes.map((a) => (
                <li key={a.id}>
                  <button
                    type="button"
                    onClick={() => {
                      setAberto(false);
                      marcarLidoEIr(a, (href) => router.push(href));
                    }}
                    className={cn("flex min-h-11 w-full items-start gap-3 px-4 py-3 text-left hover:bg-surface-2 focus-visible:bg-surface-2 focus-visible:outline-none", classeDoAviso(!!a.lido_em))}
                    data-testid="sino-aviso"
                    data-lido={a.lido_em ? "sim" : "nao"}
                  >
                    <MarcaLeitura lido={!!a.lido_em} />
                    <span className="min-w-0 flex-1">
                      <span className={cn("block text-sm text-ink [overflow-wrap:anywhere]", a.lido_em ? "font-normal" : "font-semibold")}>{a.titulo}</span>
                      {/* E482: a prévia da mensagem (ou outra linha de texto do aviso), em duas linhas no máximo. */}
                      {a.texto && (
                        <span className="mt-1 line-clamp-2 block text-sm text-muted [overflow-wrap:anywhere]" data-testid="aviso-texto">
                          {a.texto}
                        </span>
                      )}
                      <span className="mt-1 block text-xs text-muted">
                        {quando(a.criado_em)}
                        {/* E1487 variante A (ponto 6): o sino mostra tudo, cada aviso com o papel da pessoa nele. */}
                        {rotuloDoPapelDoItem(a.papel) && (
                          <span className="font-semibold text-forest" data-testid="sino-papel-do-item" data-papel={a.papel}>
                            {` · ${rotuloDoPapelDoItem(a.papel)}`}
                          </span>
                        )}
                      </span>
                    </span>
                    <SeloPrioridade prioridade={a.prioridade} />
                  </button>
                </li>
              ))}
            </ul>
          )}
          <Link
            href={VER_TODAS}
            onClick={() => setAberto(false)}
            className="flex min-h-11 items-center justify-center border-t border-line text-sm font-semibold text-forest underline underline-offset-4"
            data-testid={`sino-${px}-ver-todas`}
          >
            Ver todas
          </Link>
        </div>
      )}
    </div>
  );
}

/**
 * Item 4: a faixa no topo do painel para crítico não resolvido, com o botão da ação. E1467 (cura da ronda de produção):
 * só os críticos do modo em uso — o "Assinar contrato" do dono não aparece no modo morador.
 */
export function FaixaCritico({ pathname, modo }: { pathname: string; modo: "owner" | "tenant" }) {
  const s = useAvisos();
  const router = useRouter();
  const criticos = criticosDoModo(s.criticos, modo);
  const c = criticos[0];
  if (!c) return null;
  const destino = destinoDoAviso(c.url);
  // Já na tela da ação: a faixa não repete o que a tela mostra.
  if (destino.split(/[?#]/)[0] === pathname) return null;
  const mais = criticos.length - 1;
  return (
    <div role="region" aria-label="Aviso crítico" className="mb-4 flex flex-wrap items-center gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3" data-testid="faixa-critico">
      <AlertTriangle className="h-5 w-5 shrink-0 text-red-700" aria-hidden />
      <p className="min-w-0 flex-1 text-sm text-ink [overflow-wrap:anywhere]">
        <span className="font-semibold">{c.titulo}</span>
        {mais > 0 && (
          <>
            {" "}
            <Link href={`${VER_TODAS.split("#")[0]}?prioridade=critico#avisos`} className="whitespace-nowrap text-red-800 underline underline-offset-2" data-testid="faixa-critico-mais">
              e mais {mais} {mais === 1 ? "aviso crítico" : "avisos críticos"}
            </Link>
          </>
        )}
      </p>
      <button
        type="button"
        onClick={() => marcarLidoEIr(c, (href) => router.push(href))}
        className="min-h-11 shrink-0 rounded-full border border-red-700 bg-white px-4 text-sm font-semibold text-red-800 hover:bg-red-100"
        data-testid="faixa-critico-acao"
      >
        {acaoDaFaixa(c.evento, c.titulo)}
      </button>
    </div>
  );
}
