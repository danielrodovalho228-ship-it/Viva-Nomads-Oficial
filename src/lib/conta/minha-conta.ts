/*
  Minha conta F1 — conta e perfil (mockups minha-conta f8ec611c/8e8a3dcc, telas 1, 2 e 6). PURO.
  Regras: a foto e os selos são convites, nunca muros; aos outros só aparece o que estiver confirmado; o e-mail e o
  telefone nunca aparecem a ninguém. A identidade vem da fonte única (lib/identidade/estado.ts): aqui só se escreve a
  linha curta do topo da conta. Falha de leitura não vira "por confirmar" — fica sem linha.
*/
import type { ChaveIdentidade } from "../identidade/estado.ts";

export const TEXTO_FOTO_CONVITE = "Quem tem foto recebe mais respostas. É um convite, nunca uma obrigação.";
export const TEXTO_PERFIL_QUEM_VE = "O nome e a foto aparecem nas conversas e nos pedidos. O e-mail e o telefone nunca aparecem a ninguém.";
export const TEXTO_COMO_ME_VEEM = "É esta página que abre quando alguém toca no seu nome.";
export const TEXTO_SO_CONFIRMADOS = "Aparecem só os selos confirmados: identidade, e-mail e telefone. O LinkedIn e as redes aparecem se os ligar.";
export const TEXTO_NUNCA_APARECE =
  "O seu e-mail, o seu telefone, os seus documentos e os seus dados fiscais. As conversas são protegidas e os contactos são travados antes do aceite.";

/** Minha conta F2: a porta da identidade é a tela própria, "Identidade e confiança". */
export const HREF_IDENTIDADE = "/dashboard/conta/identidade";

/** Minha conta F2: o item do menu da conta. */
export const ITEM_IDENTIDADE = {
  href: HREF_IDENTIDADE,
  rotulo: "Identidade e confiança",
  descricao: "O que está confirmado e o que aparece aos outros.",
} as const;

/** O item novo do menu da conta (tela 1). */
export const ITEM_COMO_ME_VEEM = {
  href: "/dashboard/conta/perfil-publico",
  rotulo: "Como os outros me veem",
  descricao: "O perfil que moradores e proprietários abrem.",
} as const;

const FUSO = "America/Sao_Paulo";

function data(iso: string | null | undefined): Date | null {
  if (!iso) return null;
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? null : d;
}

/** "novembro de 2027", no fuso de Brasília. */
export function mesAnoBR(iso: string | null | undefined): string | null {
  const d = data(iso);
  if (!d) return null;
  const mes = new Intl.DateTimeFormat("pt-BR", { timeZone: FUSO, month: "long" }).format(d);
  const ano = new Intl.DateTimeFormat("pt-BR", { timeZone: FUSO, year: "numeric" }).format(d);
  return `${mes} de ${ano}`;
}

/** "Na Viva desde 2026" (o ano da criação da conta, em Brasília). */
export function naVivaDesde(iso: string | null | undefined): string | null {
  const d = data(iso);
  if (!d) return null;
  return `Na Viva desde ${new Intl.DateTimeFormat("pt-BR", { timeZone: FUSO, year: "numeric" }).format(d)}`;
}

export type LinhaIdentidade = { texto: string; confirmada: boolean; href: string | null };

/** A linha curta do topo da conta. Confirmada afirma; a leitura que falhou não diz nada; o resto é convite. */
export function linhaIdentidadeDoTopo(e: { estado: ChaveIdentidade; validoAte: string | null } | null): LinhaIdentidade | null {
  if (!e || e.estado === "indisponivel") return null;
  if (e.estado === "confirmada") {
    const ate = mesAnoBR(e.validoAte);
    return { texto: ate ? `Identidade confirmada · até ${ate}` : "Identidade confirmada", confirmada: true, href: null };
  }
  return { texto: "Identidade por confirmar · quando quiser", confirmada: false, href: HREF_IDENTIDADE };
}

/** "marina@exemplo.com · verificado" / "· por verificar"; vazio → "Não informado". */
export function linhaContato(valor: string | null | undefined, verificado: boolean): string {
  const v = (valor ?? "").trim();
  if (!v) return "Não informado";
  return `${v} · ${verificado ? "verificado" : "por verificar"}`;
}

/** "5,0 · de 1 estadia"; sem avaliações, dito. */
export function textoAvaliacao(a: { media: number; n: number }): string {
  if (!a.n) return "Ainda sem avaliações";
  const media = (Math.round(a.media * 10) / 10).toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  return `${media} · de ${a.n} ${a.n === 1 ? "estadia" : "estadias"}`;
}

/** As linhas de "Como os outros me veem" (tela 6): só o que existe e está confirmado. */
export function linhasComoMeVeem(p: {
  identidadeConfirmada: boolean;
  resposta: { taxa: number; tempo: string } | null;
  avaliacoes: { media: number; n: number };
}): { rotulo: string; valor: string }[] {
  const linhas: { rotulo: string; valor: string }[] = [];
  if (p.identidadeConfirmada) linhas.push({ rotulo: "Identidade", valor: "Confirmada" });
  // O tempo vem pronto de perfil-publico.ts ("em cerca de 2 horas"); sem respostas ainda, a linha não aparece.
  if (p.resposta && !p.resposta.tempo.startsWith("sem ")) linhas.push({ rotulo: "Responde", valor: p.resposta.tempo });
  linhas.push({ rotulo: "Avaliação", valor: textoAvaliacao(p.avaliacoes) });
  return linhas;
}
