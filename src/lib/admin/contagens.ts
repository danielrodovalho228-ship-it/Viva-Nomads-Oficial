/*
  ADMIN-4 — números do /admin de UMA fonte só (PURO). Cada número tem uma função; a inicial e a página de destino
  chamam a MESMA (src/lib/data/admin-contagens.ts). A regra das contas de teste é uma só (profiles.is_teste, 0181) e o
  número aparece como "N reais · M de teste" onde as duas coisas existem. Sem denominador, a razão é "—".
*/
import { plural } from "../plural.ts";
import { PAPEIS_USUARIOS } from "./usuarios-lista.ts";

export interface Contagem {
  reais: number;
  teste: number;
}

export interface NumeroDoAdmin {
  chave: "estadias" | "anuncios" | "pedidos" | "chamados";
  rotulo: string;
  href: string;
  contagem: Contagem;
}

/** Separa as linhas pela regra única das contas de teste. */
export function contarRealETeste<T>(linhas: readonly T[], ehTeste: (l: T) => boolean): Contagem {
  let teste = 0;
  for (const l of linhas) if (ehTeste(l)) teste++;
  return { reais: linhas.length - teste, teste };
}

/** "3 reais · 1 de teste"; sem teste, só "3 reais"; o singular sai certo. */
export function textoRealTeste(c: Contagem): string {
  const reais = `${c.reais} ${c.reais === 1 ? "real" : "reais"}`;
  return c.teste > 0 ? `${reais} · ${c.teste} de teste` : reais;
}

/** Razão para exibir: sem denominador (0) é "—", nunca "8 de 0" nem "0 por 100". */
export function razaoOuTraco(numerador: number, denominador: number, formatar: (x: number) => string = (x) => String(x)): string {
  if (!Number.isFinite(denominador) || denominador <= 0) return "—";
  return formatar(numerador / denominador);
}

export const ROTULOS_NUMEROS: Record<NumeroDoAdmin["chave"], { rotulo: string; href: string }> = {
  estadias: { rotulo: "Estadias ativas", href: "/admin/contratos?status=ativo" },
  anuncios: { rotulo: "Anúncios publicados", href: "/admin/imoveis?tipo=real" },
  pedidos: { rotulo: "Pedidos de moradia no ar", href: "/admin/pedidos" },
  chamados: { rotulo: "Chamados abertos", href: "/admin/atendimento" },
};

export const RODAPE_CONTAGENS = "Contas de teste não entram nestas contagens.";

/** "Precisa da sua atenção": os 5 primeiros, sem duplicata (mesma chave), na ordem que chegaram. */
export function primeirosSemDuplicata<T>(itens: readonly T[], chave: (x: T) => string, n = 5): T[] {
  const vistos = new Set<string>();
  const out: T[] = [];
  for (const i of itens) {
    const k = chave(i);
    if (vistos.has(k)) continue;
    vistos.add(k);
    out.push(i);
    if (out.length === n) break;
  }
  return out;
}

/** Base escrita de uma etapa do funil: "3 de 10." — sem base (total 0) é "Base: —." em vez de "8 de 0.". */
export function baseDoFunil(tipo: "percentual" | "horas", base: { de: number; total: number }): string {
  if (base.total <= 0) return "Base: —.";
  return tipo === "percentual" ? `${base.de} de ${base.total}.` : `${base.total} ${plural(base.total, "tempo", "tempos")}.`;
}

/**
 * E334: as contas de teste por uma regra só. "De usuários" é a mesma conta de /admin/usuarios (contarUsuarios:
 * proprietário ou inquilino, não anonimizada); o resto (admin, parceiro, anonimizada) é contado à parte. Antes, Testes
 * dizia 14 (todas as is_teste, com 1 admin) e Usuários "13 de teste", sem dizer por quê.
 */
export function resumoContasTeste(contas: readonly { role: string | null; anonymized_at?: string | null }[]): { total: number; usuarios: number; outras: number } {
  // E334 (resíduo): a MESMA lista de papéis da contagem de Usuários (contarUsuarios), não uma cópia à mão.
  const papeis: readonly string[] = PAPEIS_USUARIOS;
  const usuarios = contas.filter((c) => c.role !== null && papeis.includes(c.role) && !c.anonymized_at).length;
  return { total: contas.length, usuarios, outras: contas.length - usuarios };
}

/**
 * E475: separa as contas de teste em "de Usuários" (proprietário/inquilino não anonimizado, a regra de contarUsuarios)
 * e as outras (da equipe, como o admin observador da QA, ou anonimizadas) — a tela Testes mostra as duas à parte.
 */
export function separarContasTeste<T extends { role: string | null; anonymized_at?: string | null }>(contas: readonly T[]): { deUsuarios: T[]; outras: T[] } {
  const papeis: readonly string[] = PAPEIS_USUARIOS;
  const ehDeUsuarios = (c: T) => c.role !== null && papeis.includes(c.role) && !c.anonymized_at;
  return { deUsuarios: contas.filter(ehDeUsuarios), outras: contas.filter((c) => !ehDeUsuarios(c)) };
}

/** "14 · 13 proprietários e inquilinos (os de Usuários) · 1 da equipe ou anonimizada". */
export function textoContasTeste(r: { total: number; usuarios: number; outras: number }): string {
  if (r.outras === 0) return `${r.total}`;
  return `${r.total} · ${r.usuarios} ${r.usuarios === 1 ? "proprietário ou inquilino" : "proprietários e inquilinos"} (os de Usuários) · ${r.outras} da equipe ou ${r.outras === 1 ? "anonimizada" : "anonimizadas"}`;
}
