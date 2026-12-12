/*
  E1436 — a rodada da conferência do conjunto (PURO: banco, bucket, limite e modelo entram por dependência, para o
  teste provar as regras sem rede). Só no servidor (node:crypto).
  • Desligada: devolve na hora, sem ler nada.
  • A impressão do conjunto (sha256 dos caminhos, na ordem da galeria) é a chave do veredito: o mesmo conjunto não
    volta ao modelo; qualquer troca, retirada ou mudança de ordem é outro conjunto (e pede outro juízo e outra
    confirmação — a confirmação vale para o conjunto que o dono viu).
  • Limite contado ANTES do modelo. Miniatura que falha, API que falha ou resposta inválida: nada é gravado e a tela
    segue sem aviso (a conferência ajuda; nunca trava sem explicação).
*/
import { createHash } from "node:crypto";
import { COERENCIA_MAX_FOTOS, validarCoerencia, type CoerenciaGravada, type VereditoCoerencia } from "./coerencia.ts";

export function impressaoDoConjunto(caminhos: readonly string[]): string {
  return createHash("sha256").update(caminhos.join("\n")).digest("hex");
}

export interface DepsCoerencia {
  ligada: boolean;
  /** Os caminhos das fotos do anúncio (só a pasta do dono), na ordem da galeria. */
  caminhos: string[];
  lerVeredito: (impressao: string) => Promise<CoerenciaGravada | null>;
  /** Consome uma conferência da cota do dono; false = acabou a de hoje. */
  limite: () => Promise<boolean>;
  /** A miniatura JPEG (base64) da foto; null = não deu para ler. */
  miniatura: (caminho: string) => Promise<string | null>;
  /** Chama o modelo com as miniaturas numeradas e devolve o JSON cru (lança se a API falhar). */
  modelo: (miniaturas: string[]) => Promise<unknown>;
  gravar: (impressao: string, v: VereditoCoerencia) => Promise<void>;
}

export type ResultadoCoerencia =
  | { estado: "desligada" | "poucas" | "limite" | "falhou" }
  | { estado: "feita"; veredito: VereditoCoerencia; confirmadoEm: string | null };

/** Menos de 2 fotos não há conjunto a comparar. */
export const COERENCIA_MIN_FOTOS = 2;

export async function conferirCoerencia(d: DepsCoerencia): Promise<ResultadoCoerencia> {
  if (!d.ligada) return { estado: "desligada" };
  const caminhos = d.caminhos.slice(0, COERENCIA_MAX_FOTOS);
  if (caminhos.length < COERENCIA_MIN_FOTOS) return { estado: "poucas" };
  const impressao = impressaoDoConjunto(caminhos);
  const ja = await d.lerVeredito(impressao);
  if (ja) return { estado: "feita", veredito: ja.veredito, confirmadoEm: ja.confirmadoEm };
  if (!(await d.limite())) return { estado: "limite" };
  const miniaturas = await Promise.all(caminhos.map((c) => d.miniatura(c)));
  if (miniaturas.some((m) => !m)) return { estado: "falhou" };
  let cru: unknown;
  try {
    cru = await d.modelo(miniaturas as string[]);
  } catch {
    return { estado: "falhou" };
  }
  const v = validarCoerencia(cru, caminhos.length);
  if (!v) return { estado: "falhou" };
  await d.gravar(impressao, v);
  return { estado: "feita", veredito: v, confirmadoEm: null };
}

export interface DepsConfirmacao {
  caminhos: string[];
  lerVeredito: (impressao: string) => Promise<CoerenciaGravada | null>;
  registrar: (impressao: string) => Promise<boolean>;
}

/**
 * "Confirmo que todas as fotos são do mesmo imóvel": vale para o conjunto ATUAL, e só se ele foi julgado misturado
 * (o coerente não precisa). Conjunto mudou desde o aviso (outra impressão, sem veredito) → pede para conferir de novo.
 */
export async function confirmarCoerencia(d: DepsConfirmacao): Promise<{ ok: true } | { ok: false; erro: string }> {
  const impressao = impressaoDoConjunto(d.caminhos.slice(0, COERENCIA_MAX_FOTOS));
  const g = await d.lerVeredito(impressao);
  if (!g) return { ok: false, erro: "As fotos mudaram desde o aviso. Aguarde a nova conferência e confirme de novo." };
  if (!g.veredito.misturado || g.confirmadoEm) return { ok: true };
  if (!(await d.registrar(impressao))) return { ok: false, erro: "Não foi possível registrar a sua confirmação. Tente novamente." };
  return { ok: true };
}
