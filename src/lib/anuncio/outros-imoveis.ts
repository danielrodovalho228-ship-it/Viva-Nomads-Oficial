import type { Property } from "../types.ts";

/*
  E1454 fatia 1 — o fim da página: "Outros imóveis em Uberlândia" (mockup aprovado). Primeiro os da MESMA cidade; sem
  nenhum na cidade, os outros da Viva com o título de sempre ("Imóveis parecidos"), para nunca prometer a cidade sem ter.
*/
export function outrosImoveis<T extends Pick<Property, "id" | "city">>(todos: T[], atual: Pick<Property, "id" | "city">): { titulo: string; imoveis: T[] } {
  const outros = todos.filter((p) => p.id !== atual.id);
  const cidade = (atual.city ?? "").trim();
  const daCidade = cidade ? outros.filter((p) => (p.city ?? "").trim().toLowerCase() === cidade.toLowerCase()) : [];
  return daCidade.length > 0 ? { titulo: `Outros imóveis em ${cidade}`, imoveis: daCidade } : { titulo: "Imóveis parecidos", imoveis: outros };
}
