/*
  E1309 — as abas do mesmo navegador sabem umas das outras na tela do código. PURO (o ambiente entra por parâmetro).
  Cada envio de código anuncia a hora e o e-mail de destino: pelo BroadcastChannel e, de reserva, no armazenamento
  local (o evento "storage" chega às outras abas). Uma aba antiga que vê um envio mais novo para o mesmo e-mail mostra
  o aviso de código mais novo. Tudo com try/catch: sem canal nem armazenamento, a tela funciona na mesma, só sem aviso.
  Entre aparelhos não há aviso; "Entrar" numa aba antiga confere sempre no servidor e nunca mata o código novo.
*/
import { mesmaConta } from "./sessao-entre-abas.ts";

export const CHAVE_ULTIMO_ENVIO_CODIGO = "vn-codigo-ultimo-envio";
export const CANAL_ENVIOS_CODIGO = "vn-codigo-envios";

/** Um envio de código: quando (ms), para que e-mail e de que aba. */
export type EnvioDeCodigo = { em: number; email: string; aba: string };

type CanalLike = { postMessage(dado: unknown): void; onmessage: ((e: { data?: unknown }) => void) | null; close(): void };
type ArmazenamentoLike = {
  getItem(chave: string): string | null;
  setItem(chave: string, valor: string): void;
  removeItem?(chave: string): void;
};
type EventoArmazenamento = { key?: string | null; newValue?: string | null };
type JanelaLike = {
  addEventListener(tipo: "storage", f: (e: EventoArmazenamento) => void): void;
  removeEventListener(tipo: "storage", f: (e: EventoArmazenamento) => void): void;
};

/** O que a aba tem à mão. Cada peça pode faltar ou rebentar (modo privado, navegador antigo, servidor). */
export type AmbienteEntreAbas = {
  criarCanal?: (nome: string) => CanalLike | null;
  armazenamento?: () => ArmazenamentoLike | null;
  janela?: JanelaLike | null;
};

/** Lê um envio vindo do canal ou do armazenamento; qualquer outra forma é ignorada. */
export function lerEnvio(bruto: unknown): EnvioDeCodigo | null {
  let v: unknown = bruto;
  if (typeof bruto === "string") {
    try {
      v = JSON.parse(bruto);
    } catch {
      return null;
    }
  }
  if (!v || typeof v !== "object") return null;
  const { em, email, aba } = v as Record<string, unknown>;
  if (typeof em !== "number" || !Number.isFinite(em) || typeof email !== "string" || typeof aba !== "string") return null;
  return { em, email, aba };
}

/** O envio visto é de OUTRA aba, para o mesmo e-mail, e mais novo do que o último envio desta aba. */
export function envioMaisNovo(visto: EnvioDeCodigo | null, minha: { aba: string; email: string; enviadoEm: number | null }): boolean {
  return !!visto && visto.aba !== minha.aba && minha.enviadoEm != null && visto.em > minha.enviadoEm && mesmaConta(visto.email, minha.email);
}

function abrirCanal(amb: AmbienteEntreAbas): CanalLike | null {
  try {
    return amb.criarCanal?.(CANAL_ENVIOS_CODIGO) ?? null;
  } catch {
    return null;
  }
}

function lerArmazenamento(amb: AmbienteEntreAbas): ArmazenamentoLike | null {
  try {
    return amb.armazenamento?.() ?? null;
  } catch {
    return null;
  }
}

/** Anuncia um envio desta aba às outras. Nunca lança. */
export function anunciarEnvio(envio: EnvioDeCodigo, amb: AmbienteEntreAbas): void {
  const canal = abrirCanal(amb);
  if (canal) {
    try {
      canal.postMessage(envio);
    } catch {
      /* canal fechado: fica o armazenamento */
    }
    try {
      canal.close();
    } catch {
      /* nada a fazer */
    }
  }
  const arm = lerArmazenamento(amb);
  if (arm) {
    try {
      arm.setItem(CHAVE_ULTIMO_ENVIO_CODIGO, JSON.stringify(envio));
    } catch {
      /* armazenamento cheio ou bloqueado: fica o canal */
    }
  }
}

/**
 * Apaga o último envio do armazenamento (e o e-mail com ele): ao entrar e ao trocar de e-mail (ORDEM-1753). As outras
 * abas recebem um evento sem valor, que lerEnvio ignora: apagar nunca conta como envio. Nunca lança.
 */
export function esquecerEnvio(amb: AmbienteEntreAbas): void {
  const arm = lerArmazenamento(amb);
  if (!arm) return;
  try {
    arm.removeItem?.(CHAVE_ULTIMO_ENVIO_CODIGO);
  } catch {
    /* armazenamento bloqueado: nada guardado a apagar */
  }
}

/** Escuta os envios das outras abas. Devolve a função que para de escutar. Nunca lança. */
export function escutarEnvios(aoVer: (envio: EnvioDeCodigo) => void, amb: AmbienteEntreAbas): () => void {
  // O mesmo envio chega pelo canal e pelo armazenamento: conta uma vez.
  let ultimo = "";
  const visto = (bruto: unknown) => {
    const envio = lerEnvio(bruto);
    if (!envio) return;
    const chave = `${envio.aba}:${envio.em}`;
    if (chave === ultimo) return;
    ultimo = chave;
    aoVer(envio);
  };
  const canal = abrirCanal(amb);
  if (canal) {
    try {
      canal.onmessage = (e) => visto(e?.data);
    } catch {
      /* sem canal: fica o armazenamento */
    }
  }
  const aoArmazenar = (e: EventoArmazenamento) => {
    if (e?.key === CHAVE_ULTIMO_ENVIO_CODIGO) visto(e.newValue);
  };
  let escutaJanela = false;
  try {
    if (amb.janela) {
      amb.janela.addEventListener("storage", aoArmazenar);
      escutaJanela = true;
    }
  } catch {
    /* sem eventos de armazenamento */
  }
  return () => {
    try {
      if (canal) {
        canal.onmessage = null;
        canal.close();
      }
    } catch {
      /* nada a fazer */
    }
    try {
      if (escutaJanela) amb.janela?.removeEventListener("storage", aoArmazenar);
    } catch {
      /* nada a fazer */
    }
  };
}

/** O ambiente real do navegador, com cada peça protegida. */
export function ambienteDoNavegador(): AmbienteEntreAbas {
  const g = globalThis as unknown as {
    BroadcastChannel?: new (nome: string) => CanalLike;
    localStorage?: ArmazenamentoLike;
    window?: JanelaLike;
  };
  return {
    criarCanal: (nome) => (typeof g.BroadcastChannel === "function" ? new g.BroadcastChannel(nome) : null),
    armazenamento: () => g.localStorage ?? null,
    janela: typeof g.window === "object" ? g.window : null,
  };
}
