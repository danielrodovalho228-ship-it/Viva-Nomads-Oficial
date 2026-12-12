/*
  E1415 (ORDEM-DUET-2370, com a adenda 2374) — QUEM o pedido de moradia avisa e O QUE o aviso diz. PURO.
  A regra da combinação mora no banco (compatibilidade_pedidos, 0388): cidade, período (a ocupação de uma só função, a
  do E1298), orçamento (o total por mês do cartão), os critérios que a pessoa preencheu, só imóveis publicados, contas
  apagadas fora e teste nunca com real. Aqui, a porta do aviso, por cima da linha do banco:
    • só a situação 'compativel' avisa ('quase' fica no mural, sem aviso);
    • o orçamento corta a 100%: o total por mês é o do CARTÃO (totalMesDaLinha → calcularTudoIncluido: aluguel +
      condomínio + contas fixas + limpeza durante a estadia; sem caução e sem as limpezas avulsas). Sem o total lido,
      o imóvel fica fora (falha fechada);
    • o dono com a categoria dos avisos de pedidos desligada não é avisado (nem entra na conta do sino);
    • UM aviso por dono por pedido, que LISTA todos os imóveis dele que combinam: até 3 pelo nome e depois "e mais N"
      (2374: antes só "o melhor", e o de R$ 2.800 ficava escondido atrás do de R$ 3.100 do mesmo dono).
  Roda: node --test src/lib/pedidos/e1415-aviso-pedido.test.ts
*/
import { ordenarPares, type ParCompat } from "./compatibilidade.ts";

/** Quantos imóveis o aviso nomeia; os outros entram em "e mais N". */
export const MAX_IMOVEIS_NO_AVISO = 3;

export interface ImovelNoAviso {
  imovel_id: string;
  titulo: string;
  total: number;
  nota: number;
}

export interface AvisoAoDono {
  dono_id: string;
  /** Todos os imóveis do dono que combinam, o de maior nota primeiro (o primeiro vai para pedido_avisos.imovel_id). */
  imoveis: ImovelNoAviso[];
}

export interface PortaDoAviso {
  /** Total por mês do CARTÃO de cada imóvel (totalMesDaLinha); um imóvel sem total lido fica fora. */
  totalDoCartao: ReadonlyMap<string, number>;
  /** Donos com a categoria dos avisos de pedidos desligada. */
  donosDesligados: ReadonlySet<string>;
}

/** O imóvel cabe no orçamento do pedido? Até 100%, pelo total do cartão. */
export function cabeNoOrcamento(total: number | undefined, orcamento: number): boolean {
  return typeof total === "number" && Number.isFinite(total) && orcamento > 0 && total <= orcamento;
}

/** Os avisos de um pedido: um por dono, com a lista dos imóveis dele que passam a porta. */
export function avisosDoPedido(pares: readonly ParCompat[], porta: PortaDoAviso): AvisoAoDono[] {
  const porDono = new Map<string, ImovelNoAviso[]>();
  for (const p of ordenarPares(pares.filter((x) => x.situacao === "compativel"))) {
    if (porta.donosDesligados.has(p.dono_id)) continue;
    const total = porta.totalDoCartao.get(p.imovel_id);
    if (!cabeNoOrcamento(total, p.orcamento)) continue;
    const lista = porDono.get(p.dono_id) ?? [];
    if (!lista.some((i) => i.imovel_id === p.imovel_id)) lista.push({ imovel_id: p.imovel_id, titulo: p.titulo, total: total as number, nota: p.nota });
    porDono.set(p.dono_id, lista);
  }
  return [...porDono].map(([dono_id, imoveis]) => ({ dono_id, imoveis }));
}

/** “A”, “B” e “C” — e, passando de 3, “A”, “B”, “C” e mais 2. */
export function listaDosImoveis(titulos: readonly string[]): string {
  const nomes = titulos.map((t) => `“${(t || "Seu imóvel").trim()}”`);
  const mostrados = nomes.slice(0, MAX_IMOVEIS_NO_AVISO);
  const resto = nomes.length - mostrados.length;
  if (resto > 0) return `${mostrados.join(", ")} e mais ${resto}`;
  if (mostrados.length <= 1) return mostrados[0] ?? "";
  return `${mostrados.slice(0, -1).join(", ")} e ${mostrados[mostrados.length - 1]}`;
}

/** A linha do aviso (sino e cartão do e-mail): "Combina com “A” e “B”". */
export function textoDoAviso(titulos: readonly string[]): string {
  return titulos.length ? `Combina com ${listaDosImoveis(titulos)}` : "Combina com um imóvel seu";
}
