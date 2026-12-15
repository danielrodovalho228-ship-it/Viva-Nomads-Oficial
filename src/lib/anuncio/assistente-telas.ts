/*
  Assistente de cadastro em 10 passos — o que cada TELA mostra (mockups cadastro-imovel-01..10, aprovados em 23/10).
  O mapa de dados (que campo cada etapa grava, que item da prontidão resolve) é o da Pista B, em assistente-dez-etapas.ts.
  Vocabulário da casa: onde o desenho diz "hóspedes" ou "viajantes", aqui é "moradores". PURO.
*/
import { propertyTypeLabel } from "../amenities.ts";
import { linhaLocalizacao } from "../localizacao.ts";
import { PHOTOS } from "../media.ts";
import { ETAPAS_E1436 } from "./cadastro-e1436.ts";

export interface TelaAssistente {
  /** Rótulo curto (barra de passos, lista de conferência). */
  rotulo: string;
  /** H1 da tela. */
  titulo: string;
  subtitulo: string;
}

/**
 * Na ordem dos passos (índice = ID da etapa em etapas-ids.ts). E1436 (mockups e1436-cadastro-completo, 11/12): o rótulo
 * curto, o título e a linha do porquê de cada tela vêm do mockup (cadastro-e1436.ts), na ordem nova.
 */
export const TELAS_ASSISTENTE: readonly TelaAssistente[] = ETAPAS_E1436.map((e) => ({ rotulo: e.pilula, titulo: e.titulo, subtitulo: e.porque }));

/** "Passo 3 de 10". */
export const textoPasso = (pos: number, total = TELAS_ASSISTENTE.length) => `Passo ${pos + 1} de ${total}`;
/** Largura da barra de progresso (0–100). */
export const progressoPasso = (pos: number, total = TELAS_ASSISTENTE.length) => Math.round(((pos + 1) / total) * 100);
/**
 * E194: a Qualificação mora na MESMA moldura do assistente, antes do Passo 1. O rodapé diz onde a pessoa está e a barra
 * é contínua: sobe durante as 5 telas até chegar exatamente onde o Passo 1 começa (sem recomeçar do zero).
 */
export const textoQualificacao = (tela: number, telas = 5) => `Antes do Passo 1 · Qualificação ${Math.min(tela, telas)} de ${telas}`;
/** E382 (01/11): a 2ª linha do rodapé reflete as respostas na hora ("3 de 12 respondidas"); sem resposta, nada. */
export const textoRespondidas = (r: { feitas: number; total: number }) => (r.feitas > 0 ? `${r.feitas} de ${r.total} respondidas` : null);
/**
 * E382 (01/11): a barra sobe com as RESPOSTAS, não só com as telas vencidas — antes ficava em 0 na 1ª tela com as
 * perguntas respondidas. Vale o maior entre as telas passadas e a fração respondida; nunca passa do início do Passo 1.
 */
export const progressoQualificacao = (tela: number, telas = 5, total = TELAS_ASSISTENTE.length, fracaoRespondida = 0) => {
  const fracao = Math.max(Math.min(Math.max(tela, 0), telas) / telas, Math.min(Math.max(fracaoRespondida, 0), 1));
  const pct = fracao * progressoPasso(0, total);
  return fracaoRespondida > 0 ? Math.max(1, Math.round(pct)) : Math.round(pct);
};

/**
 * E506: a barra do /qualificar também reflete o progresso REAL do rascunho (a prontidão, fonte única do "X% completo"):
 * nunca fica abaixo dele. Rascunho vazio = o comportamento de antes (passos e respostas). Limitada a 0–100.
 */
export const progressoQualificacaoComRascunho = (tela: number, telas = 5, total = TELAS_ASSISTENTE.length, fracaoRespondida = 0, pctRascunho = 0) => {
  const doRascunho = Number.isFinite(pctRascunho) ? Math.min(100, Math.max(0, Math.round(pctRascunho))) : 0;
  return Math.max(progressoQualificacao(tela, telas, total, fracaoRespondida), doRascunho);
};

/**
 * Passo 1 (Cadastro 01-b / E87, mockup cadastro-imovel-01): os NOVE tipos, um só array. `alt` descreve o tipo da foto
 * em descrição neutra (E271: "Foto de uma casa", sem "ilustrativa").
 * MUDANÇA DECLARADA (E1328, etapa D — Passo 1): a ordem e os rótulos do desenho aprovado (capturas passo-01-*):
 * Apartamento primeiro, "Studio / kitnet", "Flat / apart-hotel" e "Quarto privativo"; e a foto de cada tipo mora aqui
 * (a mesma de PHOTOS.cadastro), para o protótipo e o assistente real lerem a mesma lista (TipoVista).
 */
export const TIPOS_ASSISTENTE: readonly { valor: string; rotulo: string; alt: string; foto: string }[] = [
  { valor: "apartamento", rotulo: "Apartamento", alt: "Foto de um prédio de apartamentos", foto: PHOTOS.cadastro.tipoApartamento },
  { valor: "casa", rotulo: "Casa", alt: "Foto de uma casa", foto: PHOTOS.cadastro.tipoCasa },
  { valor: "studio", rotulo: "Studio / kitnet", alt: "Foto de um studio", foto: PHOTOS.cadastro.tipoStudio },
  { valor: "casa_condominio", rotulo: "Casa de condomínio", alt: "Foto de uma casa de condomínio", foto: PHOTOS.cadastro.tipoCasaCondominio },
  { valor: "cobertura", rotulo: "Cobertura", alt: "Foto de uma cobertura", foto: PHOTOS.cadastro.tipoCobertura },
  { valor: "loft", rotulo: "Loft", alt: "Foto de um loft", foto: PHOTOS.cadastro.tipoLoft },
  { valor: "flat", rotulo: "Flat / apart-hotel", alt: "Foto de um flat em apart-hotel", foto: PHOTOS.cadastro.tipoFlat },
  { valor: "quarto", rotulo: "Quarto privativo", alt: "Foto de um quarto mobiliado", foto: PHOTOS.cadastro.tipoQuarto },
  { valor: "chacara", rotulo: "Chácara/Sítio", alt: "Foto de uma chácara", foto: PHOTOS.cadastro.tipoChacara },
];

/** E630: o que o cartão mostra enquanto o dono não escreveu o título (pendente, como a Revisão aponta). */
export const TITULO_PREVIA_PENDENTE = "Título ainda não definido";

/**
 * Título da prévia: o do dono, e SÓ o do dono. Antes, sem título, o cartão inventava "Apartamento no Santa Mônica" (tipo + bairro) e
 * a prévia parecia ter título — mascarando a falta que a Revisão aponta (E613: a sugestão não entra sozinha nos campos). Agora o campo
 * vazio aparece como pendente (E630).
 */
export function tituloDaPrevia(titulo: string): { texto: string; pendente: boolean } {
  const t = titulo.trim();
  return t ? { texto: t, pendente: false } : { texto: TITULO_PREVIA_PENDENTE, pendente: true };
}

/** "2 quartos · 65 m²" (o que estiver preenchido; studio com 0 quartos não diz "0 quartos"). */
export function linhaPrevia(quartos: number, areaM2: number): string {
  const partes: string[] = [];
  if (quartos > 0) partes.push(`${quartos} ${quartos === 1 ? "quarto" : "quartos"}`);
  if (areaM2 > 0) partes.push(`${areaM2} m²`);
  return partes.join(" · ");
}

/** Revisão (mockup cadastro-imovel-10): "2 quartos · 2 banheiros · 65 m²". */
export function linhaRevisao(quartos: number, banheiros: number, areaM2: number): string {
  const partes: string[] = [];
  if (quartos > 0) partes.push(`${quartos} ${quartos === 1 ? "quarto" : "quartos"}`);
  if (banheiros > 0) partes.push(`${banheiros} ${banheiros === 1 ? "banheiro" : "banheiros"}`);
  if (areaM2 > 0) partes.push(`${areaM2} m²`);
  return partes.join(" · ");
}

/**
 * Textos da revisão (mockup cadastro-imovel-10). A linha do total troca o "Cobrado ao hóspede · Você recebe conforme
 * política de pagamento" do desenho: o vocabulário da casa é morador, e a plataforma não recebe nem repassa dinheiro.
 */
export const TEXTOS_REVISAO = {
  lista: "Lista de conferência",
  listaTudoCerto: "Tudo certo para publicar",
  linhaTotal: "Total mensal que o morador vê no anúncio",
  editarDepois: "Você poderá editar a qualquer momento após publicar",
} as const;

/**
 * E557: título da lista de conferência na Revisão. "Tudo certo para publicar" SÓ quando o "Publicar anúncio" está
 * liberado (a mesma regra do botão). Antes bastavam os itens dos Passos 1 a 9: com o documento, as declarações ou o
 * aceite faltando, a tela dizia "tudo certo" ao lado do botão travado. Travado, o título diz o que falta.
 */
export function tituloConferencia(podePublicar: boolean, motivoTravado: string | null): string {
  if (podePublicar) return TEXTOS_REVISAO.listaTudoCerto;
  return motivoTravado ?? TEXTOS_REVISAO.lista;
}

/** "Santa Mônica, Uberlândia - MG" — a mesma linha pública do anúncio (E101). */
export function localPrevia(bairro: string, cidade: string, uf: string): string {
  return linhaLocalizacao(bairro, cidade, uf);
}
