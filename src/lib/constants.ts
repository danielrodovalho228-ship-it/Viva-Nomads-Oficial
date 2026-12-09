import type { Persona } from "./types";
import { PLANOS, COMISSAO_POR_PLANO } from "@/config/planos";
import { comPortasDePrecos } from "@/config/precos-visivel";

/** Os 4 perfis de público-alvo (seção 0 do documento mestre). */
export const PERSONAS: Persona[] = [
  {
    id: "executivos",
    title: "Executivos em transferência",
    text: "Mudança de cidade, treinamento corporativo ou projeto temporário. Chegou para trabalhar — e precisa estar instalado já no primeiro dia.",
    period: "30–90 dias",
    icon: "Briefcase",
  },
  {
    id: "saude",
    title: "Médicos e profissionais de saúde",
    text: "Plantões, residência, consultorias temporárias ou acompanhamento de pacientes em tratamento prolongado.",
    period: "30–180 dias",
    icon: "Stethoscope",
  },
  {
    id: "familias",
    title: "Famílias em transição",
    text: "Mudança de casa, reforma, espera pelo imóvel próprio ou transição de carreira com a família junto.",
    period: "60–180 dias",
    icon: "Users",
  },
  {
    id: "nomades",
    title: "Nômades digitais e estudantes",
    text: "Trabalho remoto por alguns meses, especialização universitária ou intercâmbio profissional em outra cidade.",
    period: "30–90 dias",
    icon: "Laptop",
  },
];

/**
 * Navegação pública (E176, PUBLICO-A — mockups aprovados): Imóveis · Para proprietários (L-072; era "Anunciar") ·
 * Empresas, com "Fale com a Viva" em texto e "Entrar" à direita. Cada rótulo leva sempre ao mesmo destino. Como funciona, Preços e Parceiros ficam no
 * rodapé.
 */
export const PUBLIC_NAV = comPortasDePrecos([
  { href: "/buscar", label: "Imóveis" },
  // E450: o item do dono mostra primeiro o porquê (página pública do dono), como o CTA da seção de donos e o rodapé —
  // antes ia direto ao cadastro e o visitante caía na parede de login (/auth?motivo=anunciar).
  // L-072 (coordenador, 07/12): o nome passa de "Anunciar" a "Para proprietários" — o mesmo do rodapé e do mesmo destino.
  // "Anunciar meu imóvel" fica para os botões que levam ao cadastro.
  { href: "/para-proprietarios", label: "Para proprietários" },
  { href: "/empresas", label: "Empresas" },
  // E1368 (Daniel, 09/12): os parceiros de serviços saem do site público; fica só a entrada do avaliador, "Para
  // avaliadores" no padrão de "Para proprietários" (Gerente, 09/12). Antes, E458,
  // "Parceiros" levava à porta geral /parceiros.
  { href: "/parceiros/avaliadores", label: "Para avaliadores" },
  // E555 (pacote Planos): "Planos" no menu público — /planos leva à página de planos e taxas (next.config → /precos).
  // E563: suspenso enquanto a chave PRECOS_VISIVEL estiver desligada (volta sozinho ao ligar).
  { href: "/planos", label: "Planos" },
] as { href: string; label: string }[]);

/** "Fale com a Viva" em texto no topo público (a mesma página de ajuda do link da /buscar). */
// E84: "Fale com a Viva" tem página própria (a Central de ajuda é o /ajuda).
export const FALE_COM_A_VIVA = { href: "/ajuda/fale-com-a-viva", label: "Fale com a Viva" } as const;

/**
 * Cidades atendidas (com inventário) — usadas no footer e no sitemap.
 * Apenas Uberlândia por enquanto: evita "doorway pages" finas de SEO.
 * Outras cidades têm página, mas ficam noindex até haver imóveis.
 */
export const CITIES = [{ slug: "uberlandia", name: "Uberlândia", state: "MG" }];

/**
 * Condições LEGADAS (quem já estava em plano pago mantém até o fim do ciclo) — DERIVADAS da fonte única
 * `@/config/planos` (C2 do E2E). Mantém os nomes de campo usados pela /precos e
 * pela calculadora; para mudar preço/comissão/benefício, edite config/planos.ts.
 */
export const PLANS = PLANOS.map((p) => ({
  id: p.id,
  name: p.nome,
  price: p.precoMensal,
  commission: p.comissao,
  tagline: p.publico,
  featured: p.destaque,
  features: p.beneficios,
  cost: p.custoLabel,
  cta: p.cta,
}));

/**
 * Comissão de fechamento por plano — DERIVADA da fonte única (config/planos.ts).
 * Cai do Gratuito ao Gestor (zero); comissão única por contrato e por renovação, sobre o
 * valor total (aluguel × meses). Os percentuais vivem só em config/planos.ts.
 */
export const COMMISSION_BY_PLAN: Record<string, number> = COMISSAO_POR_PLANO;
