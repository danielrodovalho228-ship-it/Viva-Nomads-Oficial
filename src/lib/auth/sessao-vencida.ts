import { destinoAposLogin } from "../destino-login.ts";
import { rotaProtegida } from "./rota-protegida.ts";

/**
 * E1315 (especificação do coordenador, ORDEM-DUET-1820) — a sessão de 24 horas que vence.
 * A sessão acaba sempre (em qualquer página). O que muda é para onde a pessoa vai:
 *  - área protegida → /auth?expired=1 com o destino guardado;
 *  - página pública → fica onde está, já como visitante (a página atualiza-se) e fica uma marca de uso único;
 *  - a própria entrada (/auth) → só se atualiza.
 * O aviso das 24h aparece uma vez: no ?expired=1, ou quando quem saiu em silêncio chega à entrada vindo de uma área
 * protegida (a marca gasta-se e apaga-se). Sem sessionStorage nada rebenta; só falta o aviso.
 */
export const SESSAO_MAX_MS = 24 * 60 * 60 * 1000;

export const CHAVE_SESSAO_VENCIDA = "vn-sessao-vencida";

/** A fronteira das 24 horas, num sítio só: às 24h00 em ponto a sessão já venceu (E1320, V1). */
export function passouDoLimite(inicio: number, agora: number): boolean {
  return agora - inicio >= SESSAO_MAX_MS;
}

/**
 * O vigia do navegador (E1315/E1319): a âncora dele é o carimbo local da entrada (sessionStartedAt). Sem carimbo não
 * sai — o vigia inicia o relógio. A fronteira é a mesma do servidor.
 */
export function relogioDoNavegadorVencido(inicio: number | null | undefined, agora: number): boolean {
  if (!inicio) return false;
  return passouDoLimite(inicio, agora);
}

/** O que o servidor lê do token (claims) e do usuário conferido — só o que a regra usa. */
export type ClaimsDaSessao = { amr?: unknown } | null | undefined;
export type UsuarioDaSessao = { last_sign_in_at?: string | null } | null | undefined;
export type AncoraDaSessao = { inicio: number | null; fonte: "amr" | "reserva" | "nenhuma" };

/**
 * E1320 — o momento da entrada DESTA sessão. O amr do token traz a hora de cada fator: conta o primeiro (o mais antigo),
 * para o segundo fator da equipe não rejuvenescer a sessão. O last_sign_in_at NÃO é a âncora (uma entrada noutro
 * aparelho atualiza-o): é só a reserva quando o token não traz amr com hora.
 */
export function ancoraDaSessao(claims: ClaimsDaSessao, usuario: UsuarioDaSessao): AncoraDaSessao {
  const amr = Array.isArray(claims?.amr) ? claims.amr : [];
  const horas = amr
    .map((e) => (e && typeof e === "object" ? (e as { timestamp?: unknown }).timestamp : undefined))
    .filter((t): t is number => typeof t === "number" && Number.isFinite(t) && t > 0);
  if (horas.length > 0) return { inicio: Math.min(...horas) * 1000, fonte: "amr" };
  const reserva = Date.parse(usuario?.last_sign_in_at ?? "");
  if (Number.isFinite(reserva)) return { inicio: reserva, fonte: "reserva" };
  return { inicio: null, fonte: "nenhuma" };
}

/** E1320 — a sessão vencida é, para o servidor, uma sessão que não existe. Sem âncora nenhuma, vence. */
export function sessaoVencida(claims: ClaimsDaSessao, usuario: UsuarioDaSessao, agora: number): boolean {
  const { inicio } = ancoraDaSessao(claims, usuario);
  if (inicio === null) return true;
  return passouDoLimite(inicio, agora);
}

/**
 * ORDEM-DUET-2312 — o limite de 24 h do próprio Auth (timebox): quem volta depois de o token de acesso vencer pede uma
 * renovação, e o Auth recusa-a com o código session_expired. Para a regra única, é a mesma sessão vencida: numa área
 * protegida, a entrada com o aviso e o destino guardado (não a entrada simples).
 */
export function recusaPorTempoNoAuth(erro: { code?: unknown } | null | undefined): boolean {
  return erro?.code === "session_expired";
}

export type SaidaPorTempo = { navegar: string | null; atualizar: boolean; marcar: boolean };

export function saidaPorTempo({ protegida, pathname, search }: { protegida: boolean; pathname: string; search: string }): SaidaPorTempo {
  if (protegida) {
    return { navegar: `/auth?expired=1&redirect=${encodeURIComponent(destinoAposLogin(pathname, search))}`, atualizar: false, marcar: false };
  }
  if (pathname === "/auth" || pathname.startsWith("/auth/")) return { navegar: null, atualizar: true, marcar: false };
  return { navegar: null, atualizar: true, marcar: true };
}

type Armazenamento = { getItem(k: string): string | null; setItem(k: string, v: string): void; removeItem(k: string): void } | null;

function armazenamentoDaAba(): Armazenamento {
  try {
    return typeof window === "undefined" ? null : window.sessionStorage;
  } catch {
    return null;
  }
}

export function marcarSessaoVencida(arm: Armazenamento = armazenamentoDaAba()): void {
  try {
    arm?.setItem(CHAVE_SESSAO_VENCIDA, "1");
  } catch {
    /* sem armazenamento: só falta o aviso */
  }
}

/** Mostra o aviso? Lê (e gasta) a marca só quando a entrada veio de uma área protegida. */
export function avisarSessaoVencida(params: URLSearchParams, arm: Armazenamento = armazenamentoDaAba()): boolean {
  if (params.get("expired") === "1") {
    try {
      arm?.removeItem(CHAVE_SESSAO_VENCIDA);
    } catch {
      /* nada */
    }
    return true;
  }
  const destino = params.get("redirect");
  if (!destino || !rotaProtegida(destino)) return false;
  try {
    if (!arm || arm.getItem(CHAVE_SESSAO_VENCIDA) === null) return false;
    arm.removeItem(CHAVE_SESSAO_VENCIDA);
    return true;
  } catch {
    return false;
  }
}
