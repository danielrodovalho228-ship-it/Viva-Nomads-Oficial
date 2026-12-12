/*
  E1454 fatia 4 (12/12) — a barreira para quem não entrou ("Deslogado: a isca" no mockup aprovado). Regra pura, FONTE
  ÚNICA dos três fechos da página do anúncio (perto, calendário, avaliações) e do cartão suave. Sem imports com "@/".
  Cercas da adenda:
  • o preço total fica sempre à vista (nada aqui toca nele);
  • junto a cada fecho vai um resumo curto e VERDADEIRO do que está atrás do login (contagens e categorias reais);
  • sem padrões enganosos: nada de urgência, contagem decrescente ou culpa; "Agora não" fecha o cartão de vez (30 dias);
  • o regresso depois do login é só para o próprio anúncio (caminho interno), na secção de onde a pessoa saiu.
*/

/** Perto: abertas as linhas até à 2.ª categoria; a partir da 3.ª, atrás do login. */
export const CATEGORIAS_ABERTAS = 2;
/** Avaliações: a mais recente aberta; da 2.ª em diante, atrás do login. */
export const AVALIACOES_ABERTAS = 1;
/** O cartão suave aparece ao 3.º anúncio diferente aberto sem sessão. */
export const ANUNCIOS_ATE_AO_CARTAO = 3;
export const DIAS_SEM_CARTAO = 30;
export const MAX_VISTOS = 20;
export const CHAVE_VISTOS = "vn:anuncios-vistos";
export const CHAVE_CARTAO_FECHADO = "vn:cartao-suave-fechado";

export const TEXTOS_ISCA = {
  volta: "É grátis. Depois de entrar, você volta exatamente aqui.",
  calendario: "Atrás do login: os dias livres e ocupados de cada mês. O preço total fica sempre à vista.",
  cartaoTitulo: "Gostou do que viu?",
  cartaoTexto: "Entre para ver tudo sem desfoque: o que tem por perto, as datas livres e as avaliações completas.",
  agoraNao: "Agora não",
} as const;

/**
 * Divide a lista no corte da barreira: abertos os itens até aparecer a (n+1).ª categoria diferente (na ordem dada);
 * dali em diante, fechados. Para as avaliações, cada uma é a sua "categoria".
 */
export function dividirIsca<T>(itens: readonly T[], categoria: (i: T, n: number) => string, n = CATEGORIAS_ABERTAS): { abertos: T[]; fechados: T[] } {
  const vistas = new Set<string>();
  let corte = itens.length;
  for (let k = 0; k < itens.length; k++) {
    vistas.add(categoria(itens[k], k));
    if (vistas.size > n) {
      corte = k;
      break;
    }
  }
  return { abertos: itens.slice(0, corte), fechados: itens.slice(corte) };
}

function lista(nomes: string[]): string {
  return nomes.length <= 1 ? (nomes[0] ?? "") : `${nomes.slice(0, -1).join(", ")} e ${nomes[nomes.length - 1]}`;
}

/** "Atrás do login: mais 3 lugares (Farmácia, Academia e esporte e Saúde)." — as categorias sem repetir. */
export function resumoPertoAtrasDoLogin(categorias: string[]): string {
  const n = categorias.length;
  const unicas = [...new Set(categorias)];
  return `Atrás do login: mais ${n} ${n === 1 ? "lugar" : "lugares"} (${lista(unicas)}).`;
}

export function resumoAvaliacoesFechadas(n: number): string {
  return `Atrás do login: mais ${n} ${n === 1 ? "avaliação" : "avaliações"}, com o texto completo.`;
}

export type SecaoDaVolta = "localizacao" | "disponibilidade" | "avaliacoes";
const SECOES: ReadonlySet<string> = new Set(["localizacao", "disponibilidade", "avaliacoes"]);

/** O /auth com a volta para o próprio anúncio (caminho interno, o id codificado) e a secção de onde a pessoa saiu. */
export function urlEntrarVoltandoAqui(propertyId: string, secao?: SecaoDaVolta): string {
  const volta = `/imoveis/${encodeURIComponent(propertyId)}`;
  const ancora = secao && SECOES.has(secao) ? `#${secao}` : "";
  return `/auth?redirect=${encodeURIComponent(volta)}${ancora}`;
}

/** Junta o anúncio aos vistos deste aparelho (sem repetir, só os últimos 20). */
export function registrarAnuncioVisto(vistos: unknown, id: string): string[] {
  const base = Array.isArray(vistos) ? vistos.filter((v): v is string => typeof v === "string" && v !== id) : [];
  return [...base, id].slice(-MAX_VISTOS);
}

/** O cartão suave: ao 3.º anúncio diferente, e nunca nos 30 dias depois de "Agora não". */
export function mostrarCartaoSuave(vistos: readonly string[], fechadoEm: number | null, agora: number): boolean {
  if (vistos.length < ANUNCIOS_ATE_AO_CARTAO) return false;
  return fechadoEm == null || agora - fechadoEm > DIAS_SEM_CARTAO * 86_400_000;
}
