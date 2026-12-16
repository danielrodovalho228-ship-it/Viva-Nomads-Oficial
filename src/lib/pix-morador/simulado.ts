/*
  E1458 · A. O Pix SIMULADO — só laboratório (integracoesSimuladas(): INTEGRACOES_SIMULADAS=on e nunca em produção).
  Guarda a cobrança em memória do processo, numa chave do globalThis (as ações e a rota do laboratório podem ficar em
  pedaços diferentes do bundle, e o mapa tem de ser um só). Nenhum dinheiro, nenhum banco, nenhum dado do morador.
*/
import { VALIDADE_PIX_MIN, type CobrancaPix } from "./pix.ts";

const CHAVE = Symbol.for("viva.pix-morador.simulado");
type Mapa = Map<string, CobrancaPix>;
const mapa = (): Mapa => {
  const g = globalThis as unknown as Record<symbol, Mapa | undefined>;
  return (g[CHAVE] ??= new Map());
};

export function payloadSimulado(total: number): string {
  return `00020126br.gov.bcb.pix.simulado.vivanomads.${Math.round(total * 100)}`;
}

/** Um código novo substitui o anterior (o antigo deixa de valer, como no banco). */
export function gerarSimulado(contratoId: string, total: number, agoraMs: number, qr: string | null): CobrancaPix {
  const c: CobrancaPix = {
    id: `sim_${contratoId.slice(0, 8)}_${agoraMs}`,
    payload: payloadSimulado(total),
    qr,
    expiraEm: new Date(agoraMs + VALIDADE_PIX_MIN * 60_000).toISOString(),
    status: "pendente",
    copiadoEm: null,
    pagoEm: null,
  };
  mapa().set(contratoId, c);
  return c;
}

export function lerSimulado(contratoId: string): CobrancaPix | null {
  return mapa().get(contratoId) ?? null;
}

export function marcarCopiadoSimulado(contratoId: string, agoraMs: number): CobrancaPix | null {
  const c = mapa().get(contratoId);
  if (!c || c.status !== "pendente") return c ?? null;
  const novo = { ...c, copiadoEm: c.copiadoEm ?? new Date(agoraMs).toISOString() };
  mapa().set(contratoId, novo);
  return novo;
}

export type EventoSimulado = "aguardando" | "pago" | "expirado";

/** O aviso do "banco" no laboratório. Pago não volta atrás; o expirado só vale para o que ainda não foi pago. */
export function eventoSimulado(contratoId: string, evento: EventoSimulado, agoraMs: number): CobrancaPix | null {
  const c = mapa().get(contratoId);
  if (!c || c.status === "paga") return c ?? null;
  const novo: CobrancaPix =
    evento === "pago"
      ? { ...c, status: "paga", pagoEm: new Date(agoraMs).toISOString() }
      : evento === "expirado"
        ? { ...c, status: "expirada" }
        : { ...c, status: "aguardando_banco" };
  mapa().set(contratoId, novo);
  return novo;
}

/** Só para os testes. */
export function limparSimulado(): void {
  mapa().clear();
}
