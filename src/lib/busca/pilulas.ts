import { OPCOES_ESTADIA, OPCOES_PRECO, OPCOES_TIPO, type FiltrosPainel } from "./painel-filtros.ts";
import { ROTULO_NIVEL } from "../../config/niveis.ts";

export type IdPilula = "datas" | "local" | "tipo" | "preco" | "nivel" | "ordenar";

/** E82-A: a ordem do mockup BUSCA-CARD — uma linha só. */
export const ORDEM_PILULAS = ["datas", "local", "tipo", "preco", "nivel", "mais", "ordenar", "mapa"] as const;

export const ROTULO_PILULA: Record<IdPilula, string> = { datas: "Datas", local: "Local", tipo: "Tipo", preco: "Preço", nivel: "Nível", ordenar: "Ordenar" };

/** O valor de cada pílula quando ativa ("Até R$ 3.500", "Conforto+", "Por tempo até HC-UFU"); null = rótulo neutro. */
export function valorDaPilula(id: IdPilula, f: FiltrosPainel, extra: { local?: string; perto?: string | null; ateMin?: number; ordem?: string | null }): string | null {
  // I1: a pílula Datas diz o período inteiro — a entrada e, quando escolhida, a duração (o mesmo filtro Estadia).
  if (id === "datas") {
    const entrada = f.entrada ? `Entrada ${f.entrada.split("-").reverse().slice(0, 2).join("/")}` : null;
    const duracao = f.periodo ? (OPCOES_ESTADIA.find((o) => o.valor === f.periodo)?.rotulo ?? null) : null;
    return [entrada, duracao].filter(Boolean).join(" · ") || null;
  }
  // E921: o destino sozinho só ORDENA a lista (por tempo até lá); com "até N min" ele filtra. O rótulo diz qual dos dois.
  if (id === "local") return extra.perto ? (extra.ateMin ? `Até ${extra.ateMin} min de ${extra.perto}` : `Por tempo até ${extra.perto}`) : extra.local?.trim() || null;
  if (id === "tipo") return OPCOES_TIPO.find((o) => o.valor === f.tipo)?.rotulo ?? null;
  if (id === "preco") return OPCOES_PRECO.find((o) => o.valor === f.maxPrice)?.rotulo ?? (f.maxPrice ? `Até R$ ${f.maxPrice.toLocaleString("pt-BR")}` : null);
  if (id === "nivel") return f.nivelMin ? (f.nivelMin === "premium" ? ROTULO_NIVEL.premium : `${ROTULO_NIVEL[f.nivelMin]}+`) : null;
  return extra.ordem ?? null;
}
