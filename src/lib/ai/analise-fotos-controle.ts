/*
  E1431 — o controlo da análise das fotos do cadastro (a IA que lê as fotos e sugere o anúncio). PURO: sem React, sem
  rede; a página liga-o ao estado da tela e à chamada da rota (/api/ai/fotos).
  A regra: "analisando" termina SEMPRE — em "feita", em "erro" (com o motivo e o "Tentar de novo" da tela) ou, quando as
  fotos ficam abaixo do mínimo, em "parada" (a tela diz quantas faltam). Nunca a girar sem fim:
  • fotos que mudam a meio: até 3 trocas, a análise em curso continua e termina (a tolerância de precisaReanalisar);
    mais do que isso, ela é cancelada e recomeça com o conjunto atual;
  • só a análise mais recente muda a tela: a resposta de uma análise substituída, cancelada ou de depois de sair da
    página é descartada — e a mais recente termina sempre, porque…
  • …cada análise tem um tempo máximo (TEMPO_MAX_ANALISE_MS): sem resposta até lá, cancela o pedido e mostra o erro.
  (Antes, page.tsx saía do efeito com "iaEstado === 'analisando'" e a limpeza calava a análise em curso: com uma foto a
  chegar a meio, ninguém terminava a análise e a tela ficava presa.)
*/
import { precisaReanalisar } from "./fotos-prompt.ts";

export type EstadoAnalise = "parada" | "analisando" | "feita" | "sem_sugestoes" | "erro";
export type MotivoFalhaAnalise = "desligada" | "limite" | "arquivo_grande" | "ilegivel" | "indisponivel";
export interface FalhaAnalise {
  motivo: MotivoFalhaAnalise;
  texto: string;
}
export type ResultadoAnalise<S> = { ok: true; sugestao: S; escolhidas: string[] } | { ok: false; motivo: MotivoFalhaAnalise; texto?: string };

/** A rota responde em segundos; a função da Vercel morre antes disto. Passou, a tela mostra o erro e o "Tentar de novo". */
export const TEMPO_MAX_ANALISE_MS = 90_000;
export const TEXTO_ANALISE_DEMOROU = "A análise das fotos demorou demais. Tente de novo.";
export const TEXTO_SEM_CONEXAO_ANALISE = "Sem conexão com a análise das fotos agora. Confira a internet e tente de novo.";
/** Os textos das falhas (os mesmos de MENSAGEM_FALHA_IA, src/lib/ai/falha-ia.ts, que puxa o SDK e não entra aqui). */
export const TEXTOS_FALHA_ANALISE: Record<MotivoFalhaAnalise, string> = {
  desligada: "A IA do cadastro está desligada no momento. Você preenche os campos na próxima etapa.",
  limite: "Limite de análises por hoje atingido. Tente de novo amanhã ou preencha os campos na próxima etapa.",
  arquivo_grande: "Arquivo grande demais para a leitura automática. Envie um PDF ou uma foto menor.",
  ilegivel: "Imagem ilegível. Envie uma foto mais nítida, com o documento inteiro e boa luz.",
  indisponivel: "Leitura indisponível agora — tente de novo em alguns minutos.",
};

export interface Relogio {
  definir: (fn: () => void, ms: number) => unknown;
  limpar: (id: unknown) => void;
}
const RELOGIO_REAL: Relogio = { definir: (fn, ms) => setTimeout(fn, ms), limpar: (id) => clearTimeout(id as ReturnType<typeof setTimeout>) };

export interface LigacoesAnalise<S> {
  /** A análise de verdade (miniaturas + rota). O sinal cancela o pedido. */
  analisar: (urls: string[], sinal: AbortSignal) => Promise<ResultadoAnalise<S>>;
  /** As fotos já analisadas (o rascunho guarda-as: reabrir não chama a IA de novo). */
  lerAnalisadas: () => readonly string[];
  aoAnalisadas: (urls: string[]) => void;
  aoSugestao: (sugestao: S, escolhidas: string[]) => void;
  aoEstado: (estado: EstadoAnalise, falha: FalhaAnalise | null) => void;
  relogio?: Relogio;
}

/** liberada: há o mínimo de fotos; ligada: a IA está ligada no servidor (null = ainda não se sabe). */
export interface CondicoesAnalise {
  liberada: boolean;
  ligada: boolean | null;
}

export interface ControleAnalise {
  /** As fotos mudaram (ou a tela abriu): analisa se for preciso. */
  pedir: (urls: string[], c: CondicoesAnalise) => void;
  /** "Tentar de novo": analisa o conjunto atual, já. */
  tentarDeNovo: (urls: string[], c: CondicoesAnalise) => void;
  /** A página saiu: cancela e não muda mais nada. */
  desligar: () => void;
}

export function criarControleAnalise<S>(l: LigacoesAnalise<S>, opcoes: { tempoMaxMs?: number } = {}): ControleAnalise {
  const relogio = l.relogio ?? RELOGIO_REAL;
  const tempoMax = opcoes.tempoMaxMs ?? TEMPO_MAX_ANALISE_MS;
  let vez = 0;
  let emCurso: { urls: string[]; ctrl: AbortController } | null = null;
  let desligado = false;

  function cancelar() {
    vez++;
    if (emCurso) emCurso.ctrl.abort();
    emCurso = null;
  }

  function falhar(motivo: MotivoFalhaAnalise, texto?: string) {
    l.aoAnalisadas([]);
    l.aoEstado("erro", { motivo, texto: texto || TEXTOS_FALHA_ANALISE[motivo] });
  }

  async function rodar(urls: string[]) {
    cancelar();
    const minha = vez;
    const ctrl = new AbortController();
    emCurso = { urls, ctrl };
    l.aoEstado("analisando", null);
    let timer: unknown = null;
    const esgotou = new Promise<ResultadoAnalise<S>>((r) => {
      timer = relogio.definir(() => {
        ctrl.abort();
        r({ ok: false, motivo: "indisponivel", texto: TEXTO_ANALISE_DEMOROU });
      }, tempoMax);
    });
    let res: ResultadoAnalise<S>;
    try {
      res = await Promise.race([l.analisar(urls, ctrl.signal), esgotou]);
    } catch {
      res = { ok: false, motivo: "indisponivel", texto: TEXTO_SEM_CONEXAO_ANALISE };
    } finally {
      relogio.limpar(timer);
    }
    if (desligado || minha !== vez) return; // substituída, cancelada ou a página saiu: a mais recente é que manda
    emCurso = null;
    if (!res.ok) return falhar(res.motivo, res.texto);
    l.aoAnalisadas(urls);
    l.aoSugestao(res.sugestao, res.escolhidas);
    l.aoEstado("feita", null);
  }

  function comecar(urls: string[], c: CondicoesAnalise) {
    if (c.ligada === false) {
      cancelar();
      return falhar("desligada");
    }
    void rodar(urls);
  }

  return {
    pedir(urls, c) {
      if (desligado) return;
      if (!c.liberada) {
        if (emCurso) {
          cancelar();
          l.aoEstado("parada", null);
        }
        return;
      }
      const base = emCurso ? emCurso.urls : l.lerAnalisadas();
      if (!precisaReanalisar(base, urls)) return;
      comecar(urls, c);
    },
    tentarDeNovo(urls, c) {
      if (desligado) return;
      if (!c.liberada) {
        cancelar();
        l.aoEstado("parada", null);
        return;
      }
      comecar(urls, c);
    },
    desligar() {
      desligado = true;
      cancelar();
    },
  };
}
