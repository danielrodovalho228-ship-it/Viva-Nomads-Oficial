/*
  Etapa 10 do cadastro (Revisão) — pacote de defeitos, decisão do coordenador de 11/12. PURO.
  1. "O seu imóvel", no topo: o tipo (a lista do "Alterar" é PROPERTY_TYPES, a fonte única) e os dados de base, cada um
     com a etapa onde se altera; o aviso quando as fotos parecem de outro tipo (nada muda sem o toque do dono).
  2. Uma só lista do que impede publicar (pendenciasParaPublicar) e, separada, "Pode melhorar depois": nenhum item nas
     duas; o documento uma vez só.
  3. A frase de publicar com pendências que não bloqueiam — só quando a regra deixa publicar.
  4. O "Não sei" da convenção diz o que a plataforma faz hoje: publica (isEligible só barra o "Não") e nada confere a
     convenção depois (nem ao aceitar um morador, nem no contrato).
  5. Um só botão de guardar: "Salvar e sair".
*/
import { PROPERTY_TYPES, propertyTypeLabel } from "../amenities.ts";
import { ETAPA } from "./etapas-ids.ts";
import type { ItemProntidao, Prontidao } from "./prontidao.ts";
import { PARA_PUBLICAR_FALTA } from "../cadastro-v2/moldura.ts";

export const TITULO_SEU_IMOVEL = "O seu imóvel";
export const ROTULO_ALTERAR = "Alterar";
export const TITULO_PODE_MELHORAR = "Pode melhorar depois (não impede publicar)";
export const SALVAR_E_SAIR = "Salvar e sair";
/** Pacote 2 (11/12): o grupo do meio da revisão — publica, mas com alcance limitado. */
export const TITULO_ALCANCE_LIMITADO = "Publica, mas com alcance limitado";
/**
 * As chaves que publicam mas limitam o alcance. VAZIO HOJE: o documento aprovado é exigido para publicar (servidor e banco,
 * 0056) e os avisos de pedidos saem a cada publicação. Quando a regra mudar, a chave entra aqui e muda de grupo sozinha.
 */
export const ITENS_QUE_LIMITAM_ALCANCE: ReadonlySet<string> = new Set<string>();
/** O título da secção da caução e da taxa na revisão. */
export const TITULO_CAUCAO_TAXA = "Caução e taxa";
export const FRASE_PUBLICAR_COM_PENDENCIAS = "Você pode publicar agora. O anúncio entra no ar e você conclui o que falta quando puder.";
/** O item 4: a consequência verdadeira do "Não sei" (a regra de hoje: publica; nada confere a convenção depois). */
export const TEXTO_CONVENCAO_NAO_SEI =
  "Com “Não sei”, o anúncio pode ser publicado. A plataforma não confere a convenção depois: antes de aceitar um morador, confirme com o síndico ou a administradora e atualize esta resposta.";
/** O item de "Pode melhorar depois" quando a convenção ficou em "Não sei". */
export const ROTULO_CONFIRMAR_CONVENCAO = "Confirmar a convenção com o síndico ou a administradora";

/** O título da lista do que impede publicar. */
export const tituloParaPublicar = (n: number) => `${PARA_PUBLICAR_FALTA} ${n}`;

/** A lista do "Alterar" do tipo: a fonte única, sem cópia. */
export const TIPOS_DA_REVISAO: readonly { value: string; label: string }[] = PROPERTY_TYPES;

/** Como o aviso das fotos nomeia cada tipo ("As fotos parecem de uma casa."). */
export const TIPO_NO_AVISO: Readonly<Record<string, string>> = {
  apartamento: "um apartamento",
  studio: "um studio ou kitnet",
  loft: "um loft",
  cobertura: "uma cobertura",
  casa: "uma casa",
  casa_condominio: "uma casa de condomínio",
  flat: "um flat ou apart-hotel",
  quarto: "um quarto privativo",
  chacara: "uma chácara ou sítio",
};

/** O aviso quando as fotos sugerem outro tipo; null quando não há sugestão, é o mesmo tipo ou o tipo está vazio. */
export function avisoTipoDasFotos(atual: string, dasFotos: string | null | undefined): string | null {
  if (!atual || !dasFotos || dasFotos === atual || !TIPOS_DA_REVISAO.some((t) => t.value === dasFotos)) return null;
  return `As fotos parecem de ${TIPO_NO_AVISO[dasFotos] ?? propertyTypeLabel(dasFotos).toLowerCase()}. Confira o tipo.`;
}

export interface LinhaDoImovel {
  chave: "endereco" | "quartos" | "camas" | "banheiros" | "pessoas" | "mobiliado";
  rotulo: string;
  valor: string;
  /** A etapa onde o dado se altera (índice do assistente, ETAPA). */
  etapa: number;
  /** Na etapa Comodidades, a parte (1 = quartos e camas, 3 = extras, onde mora o mobiliado). */
  parte?: 1 | 2 | 3;
}

const contagem = (v: string | number | null | undefined) => {
  const n = typeof v === "number" ? v : Number(String(v ?? "").trim());
  return String(v ?? "").trim() === "" || !Number.isFinite(n) ? null : n;
};
const POR_PREENCHER = "Por preencher";

/** Quantas camas a ficha "o que tem dentro" tem, somando os quartos. */
export function totalDeCamas(f: { quartos: readonly { camas: readonly { qtd: number }[] }[] } | null | undefined): number {
  return (f?.quartos ?? []).reduce((n, q) => n + q.camas.reduce((m, c) => m + (Number.isFinite(c.qtd) && c.qtd > 0 ? c.qtd : 0), 0), 0);
}

/** Os dados de base para conferir de relance, cada um com a etapa onde se altera. */
export function linhasDoImovel(f: {
  bairro: string;
  cidade: string;
  quartos: string | number | null;
  camas: number;
  banheiros: string | number | null;
  pessoas: string | number | null;
  mobiliado: boolean;
}): LinhaDoImovel[] {
  const lugar = [f.bairro.trim(), f.cidade.trim()].filter(Boolean).join(", ");
  const n = (v: string | number | null) => {
    const c = contagem(v);
    return c === null ? POR_PREENCHER : String(c);
  };
  return [
    { chave: "endereco", rotulo: "Endereço", valor: lugar || POR_PREENCHER, etapa: ETAPA.endereco },
    { chave: "quartos", rotulo: "Quartos", valor: n(f.quartos), etapa: ETAPA.detalhes },
    { chave: "camas", rotulo: "Camas", valor: f.camas > 0 ? String(f.camas) : POR_PREENCHER, etapa: ETAPA.comodidades, parte: 1 },
    { chave: "banheiros", rotulo: "Banheiros", valor: n(f.banheiros), etapa: ETAPA.detalhes },
    { chave: "pessoas", rotulo: "Pessoas", valor: n(f.pessoas), etapa: ETAPA.detalhes },
    { chave: "mobiliado", rotulo: "Mobiliado", valor: f.mobiliado ? "Sim" : "Não", etapa: ETAPA.comodidades, parte: 3 },
  ];
}

export interface ListasDaRevisao {
  /** O que impede publicar (os obrigatórios que faltam, o padrão mínimo incluído), cada chave uma vez. */
  impede: ItemProntidao[];
  /** O que falta mas deixa publicar com alcance limitado (ITENS_QUE_LIMITAM_ALCANCE). */
  alcance: ItemProntidao[];
  /** O que pode melhorar depois (não impede publicar): fora do "impede", cada chave uma vez. */
  depois: ItemProntidao[];
}

/**
 * As duas listas da revisão, da mesma prontidão que pendenciasParaPublicar lê. Nenhuma chave nas duas (a matrícula, por
 * exemplo, é obrigatória ou opcional conforme o caso: fica só onde impede); nenhuma chave repetida (o documento uma vez).
 * Com a convenção em "Não sei", "confirmar a convenção" entra em "depois" (a regra deixa publicar).
 */
export function listasDaRevisao(p: Prontidao, o: { convencaoNaoSei?: boolean; limitamAlcance?: Iterable<string> } = {}): ListasDaRevisao {
  const limitam = new Set(o.limitamAlcance ?? ITENS_QUE_LIMITAM_ALCANCE);
  const vistas = new Set<string>();
  const impede: ItemProntidao[] = [];
  const alcance: ItemProntidao[] = [];
  for (const i of p.obrigatorios) {
    if (i.ok || vistas.has(i.key)) continue;
    vistas.add(i.key);
    (limitam.has(i.key) ? alcance : impede).push(i);
  }
  const depois: ItemProntidao[] = [];
  for (const i of p.opcionais) {
    if (i.ok || vistas.has(i.key)) continue;
    vistas.add(i.key);
    depois.push(i);
  }
  if (o.convencaoNaoSei && !vistas.has("convencao")) depois.push({ key: "convencao", label: ROTULO_CONFIRMAR_CONVENCAO, ok: false, etapa: ETAPA.revisao });
  return { impede, alcance, depois };
}

/**
 * Item 3: a frase de publicar com pendências que não bloqueiam. Só quando a regra deixa publicar agora (nenhum motivo de
 * travado — o mesmo do botão — e nada que impeça) E há o que fazer depois; sem isso, nada (a frase sai sem substituto).
 */
export function fraseDePublicar(p: { travado: string | null; impede: number; naoBloqueiam: number }): string | null {
  return p.travado === null && p.impede === 0 && p.naoBloqueiam > 0 ? FRASE_PUBLICAR_COM_PENDENCIAS : null;
}

/**
 * Ao ir para uma etapa, a página sobe ao topo — menos no "Resolver" de um item da própria revisão, estando nela: aí a
 * página desce até o bloco do item (subir ao topo deixava o dono longe do que tocou).
 */
export function sobeAoTopo(destino: number, atual: number): boolean {
  return !(destino === atual && destino === ETAPA.revisao);
}
