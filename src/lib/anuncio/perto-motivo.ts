/*
  E1454 fatia 3 (12/12) — "O que tem por perto" ordenado pelo motivo da estadia. Regra pura, FONTE ÚNICA da página do
  anúncio, da ação que grava o motivo no perfil e do pedido ao proprietário. Sem imports com "@/" (roda no node --test).
  • O mapa (anexo da ordem, nomes reais de MOTIVOS em pedidos.ts): cada motivo com as categorias que sobem.
  • Até 3 motivos, por ordem de importância. As categorias do 1.º motivo vêm primeiro, depois as do 2.º e do 3.º; dentro
    de cada motivo, por distância. O resto vem depois, por distância. As distâncias nunca mudam, só a ordem.
  • Sem motivo, "Prefiro não dizer" (lista vazia) ou só "Outro motivo": nada muda.
  • Saúde (Tratamento médico) é dado sensível (LGPD art. 11): só se guarda com o consentimento expresso marcado, e o dono
    nunca vê mais do que "Saúde" e as categorias.
  • O motivo só vai no pedido se o morador marcar, pedido a pedido (desmarcado por defeito).
*/
import { MOTIVOS, isMotivo, motivoPublico, type MotivoPedido } from "../pedidos/pedidos.ts";

export const MAX_MOTIVOS = 3;
export const PREFIRO_NAO_DIZER = "Prefiro não dizer";
export const TEXTO_CONSENTIMENTO_SAUDE =
  "Autorizo a Viva a guardar que venho por motivo de saúde, só para ordenar o que tem por perto. Posso tirar quando quiser.";
export const ERRO_SEM_CONSENTIMENTO = "Para guardar um motivo de saúde, marque a autorização.";
/** Chave do aparelho para quem não entrou (sem perfil, a escolha fica no navegador). */
export const CHAVE_MOTIVOS_APARELHO = "vn:motivos-estadia";

/** As categorias do mapa (as do E1434), independentes de como o lugar está gravado. */
export type CategoriaMapa =
  | "saude"
  | "farmacia"
  | "educacao"
  | "mercado"
  | "comer_beber"
  | "academia"
  | "beleza"
  | "trabalho"
  | "transporte"
  | "lazer";

export const ROTULO_MAPA: Readonly<Record<CategoriaMapa, string>> = {
  saude: "Saúde",
  farmacia: "Farmácia",
  educacao: "Educação",
  mercado: "Mercado",
  comer_beber: "Comer e beber",
  academia: "Academia e esporte",
  beleza: "Beleza",
  trabalho: "Trabalho e serviços",
  transporte: "Transporte",
  lazer: "Lazer",
};

export const CATEGORIAS_DO_MOTIVO: Readonly<Record<MotivoPedido, readonly CategoriaMapa[]>> = {
  trabalho_remoto: ["trabalho", "academia", "comer_beber", "transporte"],
  tratamento_medico: ["saude", "farmacia", "transporte", "mercado"],
  relocacao_corporativa: ["trabalho", "transporte", "educacao", "mercado"],
  intercambio_pos: ["educacao", "transporte", "mercado", "trabalho"],
  reforma_transicao: ["mercado", "educacao", "farmacia", "transporte"],
  mudanca_familiar: ["educacao", "mercado", "lazer", "saude"],
  aposentadoria_lifestyle: ["saude", "farmacia", "lazer", "mercado"],
  viagem_longa: ["lazer", "comer_beber", "academia", "beleza"],
  outro: [],
};

const FARMACIA = /farm[aá]cia|drogaria|drogasil|droga raia|pague menos|panvel|ultrafarma/i;
const DIRETAS: ReadonlySet<string> = new Set(["educacao", "mercado", "comer_beber", "trabalho", "transporte", "lazer"]);

/** A categoria do mapa de um lugar: o tipo decide (farmácia, academia, salão); sem tipo, a categoria gravada. */
export function categoriaDoMapa(i: { categoria: string; tipo: string | null; nome: string }): CategoriaMapa | null {
  if (i.tipo === "farmacia") return "farmacia";
  if (i.tipo === "academia") return "academia";
  if (i.tipo === "salao") return "beleza";
  if (i.categoria === "saude") return !i.tipo && FARMACIA.test(i.nome) ? "farmacia" : "saude";
  if (i.categoria === "bem_estar") return "academia";
  return DIRETAS.has(i.categoria) ? (i.categoria as CategoriaMapa) : null;
}

/** Os motivos que contam: os 3 primeiros, só os reais, sem repetir. */
function motivosQueContam(motivos: readonly unknown[] | null | undefined): MotivoPedido[] {
  if (!Array.isArray(motivos)) return [];
  const out: MotivoPedido[] = [];
  for (const m of motivos.slice(0, MAX_MOTIVOS)) if (typeof m === "string" && isMotivo(m) && !out.includes(m)) out.push(m);
  return out;
}

export interface PertoPorMotivo<T> {
  doMotivo: T[];
  tambem: T[];
}

/** Os dois grupos do bloco; null quando nada muda (sem motivo, "Prefiro não dizer", "Outro" ou nenhum lugar do motivo). */
export function ordenarPertoPorMotivos<T extends { categoria: string; tipo: string | null; nome: string; distanciaM: number }>(
  itens: readonly T[],
  motivos: readonly unknown[] | null | undefined,
): PertoPorMotivo<T> | null {
  const prioridade = new Map<CategoriaMapa, number>();
  motivosQueContam(motivos).forEach((m, n) => {
    for (const c of CATEGORIAS_DO_MOTIVO[m]) if (!prioridade.has(c)) prioridade.set(c, n);
  });
  const peso = (i: T) => {
    const c = categoriaDoMapa(i);
    return c && prioridade.has(c) ? prioridade.get(c)! : null;
  };
  const doMotivo = itens.filter((i) => peso(i) !== null).sort((a, b) => peso(a)! - peso(b)! || a.distanciaM - b.distanciaM);
  if (doMotivo.length === 0) return null;
  const tambem = itens.filter((i) => peso(i) === null).sort((a, b) => a.distanciaM - b.distanciaM);
  return { doMotivo, tambem };
}

/** "Tratamento de saúde", "Trabalho remoto, Viagem longa"; lista vazia = "Prefiro não dizer"; null = "". */
export function rotuloDosMotivos(motivos: readonly unknown[] | null | undefined): string {
  if (motivos == null) return "";
  const m = motivosQueContam(motivos);
  return m.length ? m.map(motivoPublico).join(", ") : PREFIRO_NAO_DIZER;
}

export type ResultadoMotivos =
  | { ok: true; valor: { motivos_estadia: MotivoPedido[]; motivo_estadia: MotivoPedido | null; saude: boolean } }
  | { ok: false; erro: string };

/** A regra única do que se guarda (ação do servidor e aparelho de quem não entrou). */
export function validarMotivosEstadia(input: { motivos: unknown; consentimentoSaude: unknown }): ResultadoMotivos {
  const lista = input.motivos;
  if (!Array.isArray(lista)) return { ok: false, erro: "Escolha o motivo da estadia." };
  if (lista.length > MAX_MOTIVOS) return { ok: false, erro: `Escolha até ${MAX_MOTIVOS} motivos.` };
  if (lista.some((m) => typeof m !== "string" || !isMotivo(m))) return { ok: false, erro: "Escolha um motivo da lista." };
  if (new Set(lista).size !== lista.length) return { ok: false, erro: "Cada motivo entra uma vez só." };
  const motivos = lista as MotivoPedido[];
  const saude = motivos.includes("tratamento_medico");
  if (saude && input.consentimentoSaude !== true) return { ok: false, erro: ERRO_SEM_CONSENTIMENTO };
  return { ok: true, valor: { motivos_estadia: motivos, motivo_estadia: motivos[0] ?? null, saude } };
}

/** O que se lê do perfil: a lista (0412) ou o motivo antigo (0141); saúde sem consentimento guardado não conta. */
export function motivosGuardados(
  linha: { motivos_estadia: unknown; motivo_saude_consentido_em: unknown; motivo_estadia: unknown } | null | undefined,
): MotivoPedido[] | null {
  if (!linha) return null;
  const consentiu = typeof linha.motivo_saude_consentido_em === "string" && linha.motivo_saude_consentido_em !== "";
  const base = Array.isArray(linha.motivos_estadia)
    ? linha.motivos_estadia
    : typeof linha.motivo_estadia === "string" && isMotivo(linha.motivo_estadia)
      ? [linha.motivo_estadia]
      : null;
  if (base === null) return null;
  return motivosQueContam(base).filter((m) => m !== "tratamento_medico" || consentiu);
}

/** O motivo que vai no pedido: só com a marca do morador (true), e só se for real. */
export function motivoDoPedido(motivo: unknown, enviar: unknown): MotivoPedido | null {
  return enviar === true && typeof motivo === "string" && isMotivo(motivo) ? motivo : null;
}

/** O que importa para quem pede (até 3 categorias do motivo), para o dono responder com o que interessa. */
export function oQueImportaParaDono(motivo: unknown): string[] {
  if (typeof motivo !== "string" || !isMotivo(motivo)) return [];
  return CATEGORIAS_DO_MOTIVO[motivo].slice(0, 3).map((c) => ROTULO_MAPA[c]);
}

/** As opções do seletor (os 9 motivos reais, rótulo do morador). */
export const OPCOES_MOTIVO = MOTIVOS.map((m) => ({ valor: m.key, rotulo: m.label }));
