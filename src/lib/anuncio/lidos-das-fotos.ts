/*
  E1355 (ORDEM-DUET-2032, decisão do coordenador; arranque na 2060) — a regra W-3 ("nada fica marcado por causa da foto")
  vale para o pré-preenchimento da IA no assistente de anúncio. Um número lido de uma foto e não confirmado é informação
  pública errada; por isso o que a IA das fotos preencheu (tipo, quartos, banheiros, capacidade, título e descrição) fica
  marcado "Lido das suas fotos" até o dono confirmar UMA vez:
    • um toque por etapa — "Confirmar estes dados" — confirma todos os campos lidos daquela etapa; ou
    • mexer no campo confirma esse campo.
  Enquanto falta, a lista do que falta mostra "Confirmar os dados lidos das fotos" na etapa (1 Tipo, 4 Detalhes,
  7 Título e descrição), e a publicação é recusada. Título e descrição são SUGESTÃO marcada como tal (nunca vão ao ar sem
  serem tocados). A capa fica de fora: é escolha visual que se vê e se troca, não um facto do anúncio.
  A lista vai no draft_data (`lidosDasFotos`); rascunho sem a chave (anterior à regra) não tem nada a confirmar. PURO.
*/
import { ETAPA } from "./etapas-ids.ts";

/** Os campos que a IA das fotos pode preencher e que pedem confirmação. A capa NÃO está aqui (de propósito). */
export const CAMPOS_LIDOS = ["tipo", "quartos", "banheiros", "capacidade", "titulo", "descricao"] as const;
export type CampoLido = (typeof CAMPOS_LIDOS)[number];

/** As etapas do assistente onde há campo lido (Passo 1, 4 e 7). */
export const ETAPAS_DOS_LIDOS = ["tipo", "detalhes", "descricao"] as const;
export type EtapaDosLidos = (typeof ETAPAS_DOS_LIDOS)[number];

/** Textos da ordem (ORDEM-DUET-2032), à letra. */
export const MARCA_LIDO = "Lido das suas fotos";
export const BOTAO_CONFIRMAR_LIDOS = "Confirmar estes dados";
export const ROTULO_FALTA_LIDOS = "Confirmar os dados lidos das fotos";
export const RECUSA_LIDOS = `Ainda falta para publicar: ${ROTULO_FALTA_LIDOS}.`;
/** PROPOSTA DE TEXTO (E1355): a marca do título e da descrição, que são sugestão e não dado. */
export const MARCA_SUGESTAO_LIDA = "Sugestão lida das suas fotos";

const ETAPA_DO_CAMPO: Record<CampoLido, EtapaDosLidos> = {
  tipo: "tipo",
  quartos: "detalhes",
  banheiros: "detalhes",
  capacidade: "detalhes",
  titulo: "descricao",
  descricao: "descricao",
};

/** A etapa do assistente (ETAPA, 0..9) de cada grupo — para a prontidão apontar a tela. */
export const ETAPA_DOS_LIDOS: Record<EtapaDosLidos, number> = { tipo: ETAPA.tipo, detalhes: ETAPA.detalhes, descricao: ETAPA.descricao };

/** Como cada campo se chama na tela (o toque da etapa lista o que foi lido). */
export const ROTULO_DO_LIDO: Record<CampoLido, string> = {
  tipo: "Tipo do imóvel",
  quartos: "Quartos",
  banheiros: "Banheiros",
  capacidade: "Pessoas",
  titulo: "Título",
  descricao: "Descrição",
};

const ehCampoLido = (v: unknown): v is CampoLido => (CAMPOS_LIDOS as readonly unknown[]).includes(v);

/** Lê a lista do draft_data (ou de qualquer lista): só os seis campos, sem repetidos, na ordem de CAMPOS_LIDOS. */
export function lerLidosDasFotos(v: unknown): CampoLido[] {
  if (!Array.isArray(v)) return [];
  const tem = new Set(v.filter(ehCampoLido));
  return CAMPOS_LIDOS.filter((c) => tem.has(c));
}

/** Junta à lista os campos que a IA acabou de preencher (o resto — mobiliado, capa… — não entra). */
export function juntarLidos(lidos: readonly string[], novos: readonly string[]): CampoLido[] {
  return lerLidosDasFotos([...lidos, ...novos]);
}

export const etapaDoLido = (c: CampoLido): EtapaDosLidos => ETAPA_DO_CAMPO[c];

/** Os campos lidos (por confirmar) de uma etapa. */
export function lidosDaEtapa(lidos: readonly string[], etapa: EtapaDosLidos): CampoLido[] {
  return lerLidosDasFotos(lidos).filter((c) => ETAPA_DO_CAMPO[c] === etapa);
}

/** As etapas com algo por confirmar, na ordem do assistente. */
export function etapasComLidos(lidos: readonly string[]): EtapaDosLidos[] {
  const l = lerLidosDasFotos(lidos);
  return ETAPAS_DOS_LIDOS.filter((e) => l.some((c) => ETAPA_DO_CAMPO[c] === e));
}

/** O toque "Confirmar estes dados": confirma todos os campos lidos da etapa (e só os dela). */
export function confirmarEtapa(lidos: readonly string[], etapa: EtapaDosLidos): CampoLido[] {
  return lerLidosDasFotos(lidos).filter((c) => ETAPA_DO_CAMPO[c] !== etapa);
}

/** Mexer num campo confirma esse campo; um campo que não é lido não muda nada. */
export function confirmarCampo(lidos: readonly string[], campo: string): CampoLido[] {
  return lerLidosDasFotos(lidos).filter((c) => c !== campo);
}

/** "A, B e C" — a lista do que foi lido, como a tela a escreve. */
export function listaDosLidos(campos: readonly CampoLido[]): string {
  const r = campos.map((c) => ROTULO_DO_LIDO[c]);
  return r.length <= 1 ? (r[0] ?? "") : `${r.slice(0, -1).join(", ")} e ${r[r.length - 1]}`;
}

/**
 * A barreira do servidor: publicar um anúncio que nunca foi publicado com dado lido por confirmar é recusado. O pedido
 * (o estado da tela, mais novo que o rascunho gravado) vale quando vem; sem ele, vale o draft_data. O publicado não se
 * julga (a regra é do assistente do anúncio novo). null = pode.
 */
export function recusaDosLidos(i: { jaPublicado: boolean; pedido: unknown; rascunho: Record<string, unknown> | null | undefined }): string | null {
  if (i.jaPublicado) return null;
  const lista = Array.isArray(i.pedido) ? i.pedido : i.rascunho?.lidosDasFotos;
  return lerLidosDasFotos(lista).length ? RECUSA_LIDOS : null;
}
