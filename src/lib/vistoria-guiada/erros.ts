/**
 * E1387 F2 — os erros da vistoria guiada no corpo do contrato f2-servidor.2 (§2). As funções da base levantam
 * `vg:<codigo>` (e, em `incompleta`, o que falta no detalhe, em JSON); tudo o resto é `indisponivel`, e nenhum texto da
 * base, caminho ou link chega à resposta. Puro.
 */
import { CODIGOS, type CodigoDeErro, type FaltaParaEnviar, type RespostaDeErro } from "./contrato-f2.ts";

export function codigoDaBase(e: { message?: string | null; details?: string | null } | null): { codigo: CodigoDeErro; faltam?: FaltaParaEnviar[] } {
  const m = /^vg:([a-z_]+)$/.exec(e?.message ?? "");
  if (!m || !(m[1] in CODIGOS)) return { codigo: "indisponivel" };
  const codigo = m[1] as CodigoDeErro;
  if (codigo !== "incompleta") return { codigo };
  try {
    const faltam = JSON.parse(e?.details ?? "");
    return { codigo, faltam: Array.isArray(faltam) ? faltam : [] };
  } catch {
    return { codigo, faltam: [] };
  }
}

export function corpoDeErro(codigo: CodigoDeErro, faltam?: FaltaParaEnviar[]): RespostaDeErro {
  return { error: CODIGOS[codigo].texto, codigo, ...(codigo === "incompleta" ? { faltam: faltam ?? [] } : {}) };
}
