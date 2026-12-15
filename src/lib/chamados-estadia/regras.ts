/*
  E1470 — Chamados da estadia (PURO). Mockups chamados-estadia-celular (17 telas) e chamados-estadia-desktop (5 telas),
  aprovados pelo Daniel em 12/12/2026. Assenta no que já existe: a ordem de manutenção (service_orders) é o chamado do
  lado das partes, e o chamado da Central (chamados, número VN-…) é o mesmo pedido do lado da equipa (E1098).

  Regras que não mudam (ordem do Gerente):
   - emergência não é chamado: o aviso do 190/193 e do telefone da Viva vem antes do formulário;
   - quem paga, dito na tela: o desgaste é do proprietário; o dano de quem mora vai ao acerto da saída, só com o que as
     vistorias provarem; nada se cobra dentro do chamado;
   - antes da entrada não há chamados (Mensagens antes; a vistoria nas 48 horas da entrada);
   - a fila do proprietário ordena pelo prazo mais curto, urgentes primeiro;
   - contactos de fora da Viva não são precisos nem permitidos dentro do chamado.
*/
import { guardContactInfo } from "../messages/contact-guard.ts";
import { prazoDaOrdem } from "../manutencao-solicitacoes.ts";
import { PRAZO_MANUTENCAO_H } from "../../config/atendimento.ts";
import type { SOStatus } from "../service-orders.ts";

export const CATEGORIAS_CHAMADO = [
  { id: "hidraulica", rotulo: "Água e encanamento" },
  { id: "eletrica", rotulo: "Luz e elétrica" },
  { id: "eletrodomesticos", rotulo: "Eletrodomésticos" },
  { id: "chaves_acesso", rotulo: "Chaves e acesso" },
  { id: "limpeza", rotulo: "Limpeza" },
  { id: "internet", rotulo: "Internet" },
  { id: "outros", rotulo: "Outro" },
] as const;
export type CategoriaChamado = (typeof CATEGORIAS_CHAMADO)[number]["id"];

/** Normal e Urgente; a prioridade é a do banco (so_priority), e as horas são as da primeira resposta. */
export const URGENCIAS_CHAMADO = [
  { id: "normal", rotulo: "Normal", prioridade: "media", horas: 24 },
  { id: "urgente", rotulo: "Urgente", prioridade: "urgente", horas: 4 },
] as const;
export type UrgenciaChamado = (typeof URGENCIAS_CHAMADO)[number]["id"];
type Prioridade = "baixa" | "media" | "urgente";

export const DESCRICAO_MIN = 10;
export const DESCRICAO_MAX = 2000;
export const FOTOS_POR_CHAMADO = 4;

export const AVISO_EMERGENCIA_CHAMADO =
  "Emergência não é chamado. Com risco à vida ou à casa (fogo, gás, violência, alagamento), ligue já 190 (polícia) ou 193 (bombeiros) e depois o telefone da Viva, na Central de ajuda.";

export const QUEM_PAGA_CHAMADO = [
  "O desgaste do uso normal é do proprietário.",
  "Dano causado por quem mora vai ao acerto da saída, só com o que as vistorias provarem.",
  "Nada se cobra dentro do chamado.",
] as const;

export const TEXTO_ANTES_DA_ENTRADA =
  "Antes da entrada não há chamados: fale com o proprietário pelas Mensagens. O que encontrar ao chegar vai para a vistoria, nas 48 horas da entrada.";

export const MSG_CONTATO_NO_CHAMADO =
  "Telefone, e-mail e contatos de fora não são precisos nem permitidos no chamado: a conversa fica toda aqui, com a Viva acompanhando.";

export function prazoDaUrgencia(u: UrgenciaChamado): string {
  const h = URGENCIAS_CHAMADO.find((x) => x.id === u)?.horas ?? 24;
  return `Primeira resposta em até ${h} horas.`;
}

const ROTULO_ESTADO: Record<string, string> = {
  aberto: "Aberto",
  visto: "Em atendimento",
  em_andamento: "Em atendimento",
  resolvido: "Resolvido",
  encerrado: "Encerrado",
};
export function rotuloDoEstado(status: string): string {
  return ROTULO_ESTADO[status] ?? "Aberto";
}

/**
 * E1472 (9): UM estado só por cartão de chamado, no vocabulário do E1470 (tela 19: "Urgente · 4h", "Em atendimento",
 * "Resolvido"). Fechado → Resolvido/Encerrado; prazo da primeira resposta vencido → "Prazo vencido"; urgente ainda sem
 * atendimento → "Urgente · 4h"; senão, o estado (Aberto, Em atendimento). O prazo e a solução seguem no detalhe.
 */
export function estadoDoCartao(
  o: { status: string; priority: "baixa" | "media" | "urgente"; openedAt: string; firstResponseAt?: string | null },
  agora: Date,
): { rotulo: string; tom: "fechado" | "vencido" | "urgente" | "andamento" | "aberto" } {
  if (o.status === "resolvido" || o.status === "encerrado") return { rotulo: rotuloDoEstado(o.status), tom: "fechado" };
  if (prazoDaOrdem({ ...o, firstResponseAt: o.firstResponseAt ?? undefined, status: o.status as SOStatus }, agora).estado === "vencido") return { rotulo: "Prazo vencido", tom: "vencido" };
  if (o.priority === "urgente" && o.status === "aberto") return { rotulo: `Urgente · ${PRAZO_MANUTENCAO_H.urgente}h`, tom: "urgente" };
  return { rotulo: rotuloDoEstado(o.status), tom: o.status === "aberto" ? "aberto" : "andamento" };
}

export type FaseDaEstadia = "antes" | "durante" | "encerrada";
/** A porta dos chamados na Estadia: só com a estadia a decorrer; só quem mora abre. */
export function portaDosChamados(i: { fase: FaseDaEstadia; papel: "inquilino" | "proprietario" }): {
  aberta: boolean;
  podeAbrir: boolean;
  texto: string | null;
} {
  if (i.fase === "durante") return { aberta: true, podeAbrir: i.papel === "inquilino", texto: null };
  return { aberta: false, podeAbrir: false, texto: i.fase === "antes" ? TEXTO_ANTES_DA_ENTRADA : null };
}

export type ResultadoChamado =
  | { ok: true; valor: { categoria: CategoriaChamado; prioridade: Prioridade; descricao: string } }
  | { ok: false; campo: "categoria" | "urgencia" | "descricao" | "fotos"; erro: string };

export function validarChamado(i: { categoria?: unknown; urgencia?: unknown; descricao?: unknown; fotos?: unknown }): ResultadoChamado {
  const cat = CATEGORIAS_CHAMADO.find((c) => c.id === i.categoria);
  if (!cat) return { ok: false, campo: "categoria", erro: "Escolha o que é o problema." };
  const urg = URGENCIAS_CHAMADO.find((u) => u.id === i.urgencia);
  if (!urg) return { ok: false, campo: "urgencia", erro: "Diga se é normal ou urgente." };
  if (typeof i.descricao !== "string") return { ok: false, campo: "descricao", erro: "Conte o que está acontecendo." };
  const descricao = i.descricao.trim();
  if (descricao.length < DESCRICAO_MIN) return { ok: false, campo: "descricao", erro: `Conte o que está acontecendo (pelo menos ${DESCRICAO_MIN} letras).` };
  if (descricao.length > DESCRICAO_MAX) return { ok: false, campo: "descricao", erro: `A descrição passa de ${DESCRICAO_MAX} caracteres.` };
  const g = guardContactInfo(descricao);
  if (g.masked || g.documento) return { ok: false, campo: "descricao", erro: MSG_CONTATO_NO_CHAMADO };
  const fotos = i.fotos ?? 0;
  if (typeof fotos !== "number" || !Number.isInteger(fotos) || fotos < 0 || fotos > FOTOS_POR_CHAMADO) {
    return { ok: false, campo: "fotos", erro: `Até ${FOTOS_POR_CHAMADO} fotos por chamado.` };
  }
  return { ok: true, valor: { categoria: cat.id, prioridade: urg.prioridade, descricao } };
}

/** "Chamado VN-000123": o número público da Central (o mesmo que a equipa vê). */
export function numeroDoChamado(numeroPublico: string | null | undefined): string | null {
  const n = String(numeroPublico ?? "").trim().toUpperCase();
  return /^VN-\d{6,}$/.test(n) ? `Chamado ${n}` : null;
}

const HORAS_PRIMEIRA_RESPOSTA: Record<Prioridade, number> = { urgente: 4, media: 24, baixa: 72 };
const FECHADO = new Set(["resolvido", "encerrado"]);

/** A fila do proprietário: abertos antes dos fechados; urgentes primeiro; depois o prazo da 1ª resposta mais curto. */
export function ordenarFilaDoProprietario<T extends { priority: Prioridade; openedAt: string; status: string }>(ordens: readonly T[]): T[] {
  const prazo = (o: T) => +new Date(o.openedAt) + (HORAS_PRIMEIRA_RESPOSTA[o.priority] ?? 24) * 3_600_000;
  return [...ordens].sort((a, b) => {
    const fa = FECHADO.has(a.status) ? 1 : 0;
    const fb = FECHADO.has(b.status) ? 1 : 0;
    if (fa !== fb) return fa - fb;
    const ua = a.priority === "urgente" ? 0 : 1;
    const ub = b.priority === "urgente" ? 0 : 1;
    if (ua !== ub) return ua - ub;
    return prazo(a) - prazo(b);
  });
}

// ── As fotos do chamado (0406: bucket privado; entram e saem só pelo servidor) ────────────────────────────────────
export const BUCKET_FOTOS_CHAMADO = "chamados-fotos";
export const FOTO_CHAMADO_MAX_BYTES = 10 * 1024 * 1024;
export type TipoFotoChamado = "image/jpeg" | "image/png" | "image/webp";
const EXT_FOTO: Record<TipoFotoChamado, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };

/** Só foto (o tipo real, pelos primeiros bytes, vem de tipoDoAnexo); PDF e o resto ficam de fora. */
export function erroDaFotoDoChamado(tamanho: number, tipo: string | null, jaTem: number): string | null {
  if (jaTem >= FOTOS_POR_CHAMADO) return `Até ${FOTOS_POR_CHAMADO} fotos por chamado.`;
  if (!(tamanho > 0)) return "A foto está vazia.";
  if (tamanho > FOTO_CHAMADO_MAX_BYTES) return "Foto grande demais (máx. 10 MB).";
  if (!tipo || !(tipo in EXT_FOTO)) return "Envie uma foto (JPG, PNG ou WebP).";
  return null;
}

export function caminhoFotoChamado(ordemId: string, fotoId: string, tipo: TipoFotoChamado): string {
  return `${ordemId}/${fotoId}.${EXT_FOTO[tipo]}`;
}

// ── A porta na página da Estadia ──────────────────────────────────────────────────────────────────────────────────
export const HREF_CHAMADOS = (contratoId: string) => `/dashboard/estadia/${contratoId}/chamados`;
export const TEXTO_PORTA: Record<"inquilino" | "proprietario", string> = {
  inquilino: "Algo na casa precisa de conserto? Abra um chamado: o proprietário responde aqui, com prazo.",
  proprietario: "Os chamados de quem mora, com o prazo para a primeira resposta. Urgentes primeiro.",
};
