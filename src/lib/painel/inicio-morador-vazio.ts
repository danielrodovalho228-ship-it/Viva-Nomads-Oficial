/*
  E1486 peça 5 (mockup mockups-onboarding-passos-seguintes.html, 4A/4B): o primeiro Início do morador, ainda vazio.
  Nunca uma página vazia: a cena da família, uma frase e os dois caminhos. PURO.
  O vazio só é afirmado com leitura: o checklist do morador (que nasce dos fatos da conta no servidor) sem favorito,
  busca salva nem pedido enviado, e zero decisões, estadias, candidaturas e conversas. Sem leitura, não afirma.
*/
import type { ChecklistAtivacao } from "../onboarding/ativacao.ts";

export const INICIO_VAZIO_MORADOR = {
  lead: "A sua Viva começa aqui.",
  titulo: "Ainda não tem nada por aqui",
  texto: "Sem favoritos, sem pedidos e sem candidaturas, por enquanto. Encontre a sua próxima moradia ou publique o que procura.",
  buscar: { rotulo: "Procurar imóveis", href: "/buscar" },
  pedido: { rotulo: "Publicar pedido de moradia", href: "/pedidos/novo" },
} as const;

export function inicioMoradorVazio(e: {
  checklists: readonly Pick<ChecklistAtivacao, "papel" | "itens">[];
  decisoes: number;
  estadias: number;
  candidaturas: number | null;
  conversas: number | null;
}): boolean {
  const morador = e.checklists.find((c) => c.papel === "morador");
  if (!morador) return false;
  const feito = (id: string) => morador.itens.find((i) => i.id === id)?.feito !== false;
  if (feito("salvar") || feito("pedido")) return false;
  return e.decisoes === 0 && e.estadias === 0 && e.candidaturas === 0 && e.conversas === 0;
}
