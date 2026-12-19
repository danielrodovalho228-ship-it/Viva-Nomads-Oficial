/*
  §30 (18/12) — a lista nova dos Pedidos do morador, igual ao mockup e1422-meus-pedidos.html refeito a 17/12
  (docs/mockups-pedidos/e1422-meus-pedidos-17-12.html). Módulo PURO: textos, contagem, pílula, linhas, resumo e ações de
  cada cartão. A tela (lista-pedidos-nova.tsx) só desenha o que sai daqui, atrás da flag PEDIDOS_LISTA_NOVA.

  Regras da casa que vencem o mockup (anotadas no mockup do repositório, §30):
  - o prazo do pedido é em meses (o formulário pergunta meses): o cartão diz "2 meses", não "60 dias";
  - "Encerrar" é o da tela "O meu pedido" (E1418 F2): tira o pedido do mural e da lista, com confirmação; por isso o
    cartão "Fechado" é o pedido atendido ou expirado, e só o expirado reabre (renovarPedido; o banco não reabre atendido);
  - o pedido pausado (0410) tem a sua pílula e o seu "Reativar pedido".
  Textos novos (fora do mockup) são PROPOSTA DE TEXTO para o Daniel.
*/
import { motivoLabel, PEDIDO_STATUS_LABEL } from "./pedidos.ts";
import { textoFaixaValor, textoNecessidades, textoQuartos } from "./campos.ts";

export interface PedidoDaLista {
  id: string;
  status: string;
  cidade: string;
  bairros?: string[] | null;
  data_inicio: string;
  prazo_meses: number;
  qtd_ocupantes: number;
  quartos_min?: number | null;
  orcamento_min?: number | null;
  orcamento_mensal: number;
  necessidades?: string[] | null;
  motivo: string | null;
  motivos?: string[] | null;
  expira_em: string;
  /** Imóveis que combinavam quando o pedido foi publicado ou editado (pedidos-actions recalcula ao editar). */
  compativeis_ao_publicar?: number | null;
  /** §30 (19/12): imóveis que combinam AGORA (compatibilidade_pedidos na hora da leitura); null quando a leitura falha. */
  compativeis_agora?: number | null;
}

export const TEXTOS_LISTA_PEDIDOS = {
  titulo: "Meus pedidos",
  novo: "+ Novo pedido de moradia",
  verCompativeis: "Ver imóveis compatíveis",
  verRespostas: (n: number) => `Ver respostas (${n})`,
  esconderRespostas: "Esconder respostas",
  editar: "Editar",
  encerrar: "Encerrar",
  reativar: "Reativar pedido",
  nota: "Cada pedido mostra foto, motivo, onde, quando, quanto e o estado. A ação principal da tela é publicar um pedido novo.",
  resumoCompativeis: "agora. A Viva avisou os proprietários quando você publicou e avisa de novo quando um imóvel novo combina com o pedido.",
  resumoRespostas: "Veja as respostas e continue a conversa com cada um deles.",
  // PROPOSTA DE TEXTO (§30): estados que o mockup não desenha.
  resumoSemCompativeis: "Nenhum imóvel compatível por enquanto. A Viva avisa os proprietários quando um imóvel novo combina com o pedido.",
  resumoPausado: "Pausado: os proprietários não veem este pedido até você reativar.",
  resumoAtendido: "Marcado como atendido. Ninguém mais recebe avisos deste pedido.",
  resumoExpirado: "O prazo do pedido terminou. Ninguém mais recebe avisos deste pedido até você reativar.",
  resumoRemovido: "Removido pela moderação. Os proprietários não veem este pedido.",
} as const;

export type Tom = "aberto" | "respostas" | "pausado" | "fechado";
export type Acao = "compativeis" | "respostas" | "editar" | "encerrar" | "reativar" | "renovar";

const FECHADOS = new Set(["atendido", "expirado", "removido_admin"]);

/** Fotos da casa (as do mockup são interiores de exemplo): uma por pedido, sempre a mesma. */
export const FOTOS_DO_PEDIDO = [
  "/images/imoveis/placeholder-imovel-sala.webp",
  "/images/imoveis/placeholder-imovel-quarto.webp",
  "/images/imoveis/placeholder-imovel-cozinha.webp",
  "/images/imoveis/placeholder-imovel-fachada.webp",
] as const;

export function fotoDoPedido(id: string): (typeof FOTOS_DO_PEDIDO)[number] {
  // FNV-1a: mistura todos os caracteres (o id é um uuid; pedidos diferentes espalham-se pelas fotos).
  let h = 0x811c9dc5;
  for (const c of id) h = Math.imul(h ^ c.charCodeAt(0), 0x01000193) >>> 0;
  // Os bits baixos do FNV só dependem dos bits baixos de cada letra: dobra-se o alto sobre o baixo antes do resto.
  return FOTOS_DO_PEDIDO[((h ^ (h >>> 16)) >>> 0) % FOTOS_DO_PEDIDO.length];
}

/** Um limiar só para a pílula, o resumo e a ação principal (mordida da Pista 3, L4): as três nunca divergem. */
export const temRespostas = (n: number) => n > 0;

const plural = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`;

export function contagemDePedidos(pedidos: readonly Pick<PedidoDaLista, "status">[]): string {
  if (pedidos.length === 0) return "";
  const fechados = pedidos.filter((p) => FECHADOS.has(p.status)).length;
  const abertos = pedidos.length - fechados;
  const partes = [
    abertos > 0 ? plural(abertos, "pedido aberto", "pedidos abertos") : null,
    fechados > 0 ? (abertos > 0 ? plural(fechados, "fechado", "fechados") : plural(fechados, "pedido fechado", "pedidos fechados")) : null,
  ].filter(Boolean);
  return `Você tem ${partes.join(" e ")}.`;
}

export function estadoDoCartao(status: string, respostas: number): { rotulo: string; tom: Tom; fechado: boolean } {
  if (status === "ativo") return temRespostas(respostas) ? { rotulo: "Com respostas", tom: "respostas", fechado: false } : { rotulo: "Aberto", tom: "aberto", fechado: false };
  if (status === "pausado") return { rotulo: "Pausado", tom: "pausado", fechado: false };
  if (status === "atendido") return { rotulo: "Fechado", tom: "fechado", fechado: true };
  return { rotulo: PEDIDO_STATUS_LABEL[status] ?? status, tom: "fechado", fechado: true };
}

export function dataCurtaDoPedido(iso: string): string {
  const d = new Date(/^\d{4}-\d{2}-\d{2}$/.test(iso) ? `${iso}T12:00:00Z` : iso);
  if (!Number.isFinite(d.getTime())) return "";
  return new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", day: "numeric", month: "short", year: "numeric" }).format(d);
}

function bairrosComOu(bairros: readonly string[] | null | undefined): string {
  const b = (bairros ?? []).filter(Boolean);
  if (b.length === 0) return "qualquer bairro";
  if (b.length === 1) return b[0];
  return `${b.slice(0, -1).join(", ")} ou ${b[b.length - 1]}`;
}

function comE(itens: string[]): string {
  if (itens.length <= 1) return itens.join("");
  return `${itens.slice(0, -1).join(", ")} e ${itens[itens.length - 1]}`;
}

export function linhasDoCartao(p: PedidoDaLista) {
  const faixa = textoFaixaValor(p.orcamento_min, p.orcamento_mensal);
  const necessidades = textoNecessidades(p.necessidades).map((n) => n.charAt(0).toLowerCase() + n.slice(1));
  return {
    onde: { cidade: p.cidade, resto: bairrosComOu(p.bairros) },
    quando: {
      data: dataCurtaDoPedido(p.data_inicio),
      prazo: plural(p.prazo_meses, "mês", "meses"),
      resto: [plural(p.qtd_ocupantes, "pessoa", "pessoas"), p.quartos_min == null ? null : textoQuartos(p.quartos_min)].filter(Boolean).join(" · "),
    },
    quanto: {
      // "Até <b>R$ 3.500 por mês</b>" (só teto) ou "<b>R$ 2.000 a R$ 3.500 por mês</b>" (faixa).
      prefixo: faixa.startsWith("até ") ? "Até" : "",
      valor: `${faixa.replace(/^até /, "")} por mês`,
      resto: necessidades.length ? `com ${comE(necessidades)}` : "",
    },
  };
}

/** As linhas compatíveis de agora (o «quase» não conta): a mesma regra do aviso aos donos (avisarCompativeisDoPedido). */
export function contarCompativeisAgora(linhas: readonly { situacao: string }[]): number {
  return linhas.filter((l) => l.situacao === "compativel").length;
}

export function resumoDoCartao(p: Pick<PedidoDaLista, "status" | "compativeis_ao_publicar" | "compativeis_agora">, respostas: number): { destaque: string; texto: string } {
  const T = TEXTOS_LISTA_PEDIDOS;
  if (p.status === "pausado") return { destaque: "", texto: T.resumoPausado };
  if (p.status === "atendido") return { destaque: "", texto: T.resumoAtendido };
  if (p.status === "expirado") return { destaque: "", texto: T.resumoExpirado };
  if (p.status === "removido_admin") return { destaque: "", texto: T.resumoRemovido };
  if (temRespostas(respostas)) return { destaque: respostas === 1 ? "1 proprietário respondeu." : `${respostas} proprietários responderam.`, texto: T.resumoRespostas };
  // O resumo diz «agora»: vale a contagem de agora; a da publicação só quando a de agora falhou (null).
  const n = Number(p.compativeis_agora ?? p.compativeis_ao_publicar ?? 0);
  if (n <= 0) return { destaque: "", texto: T.resumoSemCompativeis };
  return { destaque: plural(n, "imóvel compatível", "imóveis compatíveis"), texto: T.resumoCompativeis };
}

export function acoesDoCartao(status: string, respostas: number): Acao[] {
  if (status === "ativo") return [temRespostas(respostas) ? "respostas" : "compativeis", "editar", "encerrar"];
  if (status === "pausado") return ["reativar", "editar", "encerrar"];
  if (status === "expirado") return ["renovar"];
  if (status === "atendido") return temRespostas(respostas) ? ["respostas"] : [];
  return [];
}

/** O título do cartão: o 1.º motivo da pessoa (só ela lê a lista, E1418 F1). */
export function tituloDoCartao(p: Pick<PedidoDaLista, "motivo" | "motivos">): string {
  return motivoLabel(p.motivos?.[0] ?? p.motivo ?? "") || "Pedido de moradia";
}
