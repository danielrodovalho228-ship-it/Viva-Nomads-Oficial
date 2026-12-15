/*
  Vistoria de entrada e de saída (ordem 404cd213, item 1) — regras puras, sem banco.
  As duas partes (proprietário e inquilino) registram cômodos, itens e fotos; cada uma
  confirma ou contesta uma vez. Os itens de cada parte congelam quando ela responde; tudo
  congela quando as duas respondem. Confirmar = responder ao registro da OUTRA parte (Prompt 35B, Opção B):
  os itens próprios são opcionais; só se responde depois que a outra parte registrou ao menos 1 item
  (ou, na entrada, depois do prazo) — ordem 99c7c1e0.
  O banco repete as regras de imutabilidade (migração 0110); aqui ficam testáveis.
*/
import { ETIQUETA_BRASILIA, horaBRT, instanteBRT, dataBRT } from "./datas-brasilia.ts";
import { saidaPeloFim } from "./texto-do-periodo.ts";

export type TipoConferencia = "entrada" | "saida";
export type ParteConferencia = "proprietario" | "inquilino";
export type EstadoConferencia = "em_andamento" | "aguardando_outra_parte" | "confirmada" | "contestada";

export interface RespostaConferencia {
  parte: ParteConferencia;
  decisao: "confirmou" | "contestou";
  motivo: string | null;
}

/** A conferência de entrada vale até 48 h depois da entrada (dia de início + horário de entrada do imóvel). */
export const JANELA_ENTRADA_HORAS = 48;
export const DESCRICAO_MAX = 300;
export const MOTIVO_MAX = 1000;

/**
 * Datas da conferência: dia de início (AAAA-MM-DD, 1º bloco) e horário de entrada ("15:00"; vazio = 23:59, E1238);
 * para a saída, o último dia do contrato e o horário de saída do imóvel (Prompt 56, correção do coordenador).
 */
export interface EntradaDoContrato {
  inicio: string | null;
  checkinAfter?: string | null;
  fim?: string | null;
  checkoutBefore?: string | null;
}

/** A conferência de saída vale até 48 h depois da saída (último dia + horário de saída do imóvel), como a de entrada. */
export const JANELA_SAIDA_HORAS = 48;

const HORA_ENTRADA = /^([01]\d|2[0-3]):[0-5]\d$/;

/**
 * E1238 (ORDEM-DUET 1269, decisão do coordenador): sem hora, a âncora é o FIM do dia — 23:59 — na entrada e na saída.
 * Contar a entrada da meia-noite dava a janela de 34 h a quem chega à tarde.
 */
export const HORA_SEM_HORARIO = "23:59";

/** A âncora da conferência: o instante de Brasília do dia da entrada (ou da saída) na hora das instruções, ou 23:59. */
export function ancoraConferencia(tipo: TipoConferencia, datas: EntradaDoContrato | null): Date | null {
  if (!datas) return null;
  const dia = tipo === "entrada" ? (datas.inicio ?? "").slice(0, 10) : saidaPeloFim(datas.fim);
  const hora = ((tipo === "entrada" ? datas.checkinAfter : datas.checkoutBefore) ?? "").trim();
  return instanteBRT(dia, HORA_ENTRADA.test(hora) ? hora : HORA_SEM_HORARIO);
}

/**
 * FONTE ÚNICA do prazo da conferência de entrada (Prompt 35B, F2): o INSTANTE em que o relógio de Brasília marca
 * o dia de início no horário de entrada das instruções (23:59 sem horário, E1238), mais 48 h. A seção da conferência, a linha
 * do tempo, o bloqueio do servidor e `janelaEncerrada` usam esta função — nunca outra conta.
 */
export function prazoConferenciaEntrada(p: EntradaDoContrato): Date | null {
  const base = ancoraConferencia("entrada", p);
  return base ? new Date(base.getTime() + JANELA_ENTRADA_HORAS * 3600_000) : null;
}

/**
 * FONTE ÚNICA do prazo da conferência de SAÍDA (Prompt 56): o instante em que o relógio de Brasília marca o dia da
 * SAÍDA (o dia seguinte à última noite do contrato; E1089) no horário de saída (23:59 sem horário, E1238), mais 48 h. Irmã de prazoConferenciaEntrada; a tela, a
 * linha do tempo, o servidor e a rotina diária usam esta função. Sem prazo, a saída normal ficaria aberta para sempre.
 */
export function prazoConferenciaSaida(p: Pick<EntradaDoContrato, "fim" | "checkoutBefore">): Date | null {
  // E1089 (coordenador): `fim` é a ÚLTIMA NOITE gravada nos blocos; a pessoa sai no dia seguinte (entrada + dias), e é
  // desse dia, na hora de saída, que as 48 h contam. Antes contavam da última noite: um dia a menos.
  // E1238 (ORDENS-DUET 1207, 1233 e 1269): sem hora de saída, a janela conta das 23:59 do dia da saída (antes, das
  // 00:00) — a mesma constante da entrada. A hora de saída das instruções é o E1240.
  const base = ancoraConferencia("saida", { inicio: null, ...p });
  return base ? new Date(base.getTime() + JANELA_SAIDA_HORAS * 3600_000) : null;
}

/** O prazo da conferência do tipo pedido (entrada ou saída), pelas duas fontes únicas. */
export function prazoConferencia(tipo: TipoConferencia, datas: EntradaDoContrato | null): Date | null {
  if (!datas) return null;
  return tipo === "entrada" ? prazoConferenciaEntrada(datas) : prazoConferenciaSaida(datas);
}

/**
 * E1238 (ORDENS-DUET 1231 e 1269): o prazo de UMA janela. Com prazo_em gravado (congelado no momento da entrada),
 * vale o gravado; sem ele, o cálculo vivo pela hora ACTUAL das instruções (contratos_checkin.horario), nunca a coluna
 * do anúncio.
 */
export function prazoDaJanela(tipo: TipoConferencia, datas: EntradaDoContrato | null, gravado?: string | null): Date | null {
  const g = gravado ? new Date(gravado) : null;
  if (g && !Number.isNaN(g.getTime())) return g;
  return prazoConferencia(tipo, datas);
}

/**
 * E1238 (ORDEM-DUET 1269): o prazo a CONGELAR agora — só quando ainda não há prazo gravado e agora já passou a âncora
 * calculada com a hora vigente das instruções; antes disso (ou já gravado), null: o prazo acompanha a hora vigente.
 */
export function prazoACongelar(tipo: TipoConferencia, datas: EntradaDoContrato | null, gravado: string | null, agora: Date): Date | null {
  if (gravado) return null;
  const ancora = ancoraConferencia(tipo, datas);
  if (!ancora || agora.getTime() < ancora.getTime()) return null;
  return prazoConferencia(tipo, datas);
}

/**
 * A conferência sem nenhum item: diz o que falta e o que fazer, conforme a vez de quem lê. Antes era sempre
 * "Nenhum item registrado ainda." — a mesma frase para quem ainda pode registrar e para a conferência já fechada.
 */
export function textoConferenciaVazia(o: { tipo: TipoConferencia; parte: ParteConferencia | null; travada: boolean }): string {
  const qual = o.tipo === "entrada" ? "de entrada" : "de saída";
  // Travada (as duas partes responderam, ou quem lê já respondeu): não há mais o que registrar desta vez.
  if (o.travada) return `Nenhum cômodo foi registrado nesta vistoria ${qual}.`;
  if (!o.parte) return `Nenhum cômodo registrado ainda na vistoria ${qual}.`;
  return `Ninguém registrou cômodos ainda. Registre abaixo o estado de cada cômodo, com foto, em "Adicionar item": a outra parte confere e confirma ou contesta.`;
}

/** "até 20/10 às 15:00, horário de Brasília" — o mesmo texto na seção e na linha do tempo. */
export function textoPrazoConferencia(prazo: Date | string | null): string {
  if (!prazo) return "";
  const ddmm = dataBRT(prazo).slice(0, 5);
  return `até ${ddmm} às ${horaBRT(prazo)}, ${ETIQUETA_BRASILIA}`;
}

export function estadoConferencia(respostas: RespostaConferencia[]): EstadoConferencia {
  if (respostas.some((r) => r.decisao === "contestou")) return "contestada";
  if (respostas.length === 0) return "em_andamento";
  return new Set(respostas.map((r) => r.parte)).size >= 2 ? "confirmada" : "aguardando_outra_parte";
}

/** Os itens de uma parte mudam até ela responder; quando as duas respondem, nada mais muda. */
export function podeEditarItens(respostas: RespostaConferencia[], parte: ParteConferencia): boolean {
  const partes = new Set(respostas.map((r) => r.parte));
  return !partes.has(parte) && partes.size < 2;
}

/**
 * A janela de 48 h encerrou? Entrada: 48 h depois da entrada (35B). Saída: 48 h depois da saída (Prompt 56) — sem o
 * último dia do contrato, a saída não tem prazo ainda.
 */
export function janelaEncerrada(tipo: TipoConferencia, datas: EntradaDoContrato | null, agora: Date = new Date(), gravado?: string | null): boolean {
  // E1238 (ORDEM-DUET 1207): nenhum encerramento antes da data da entrada, seja qual for o prazo lido.
  const entrada = instanteBRT((datas?.inicio ?? "").slice(0, 10), "00:00");
  if (entrada && agora.getTime() < entrada.getTime()) return false;
  const prazo = prazoDaJanela(tipo, datas, gravado);
  return prazo !== null && agora.getTime() > prazo.getTime();
}

/** A outra parte da conferência. */
export function outraParte(parte: ParteConferencia): ParteConferencia {
  return parte === "inquilino" ? "proprietario" : "inquilino";
}

const DA_PARTE: Record<ParteConferencia, string> = { proprietario: "do proprietário", inquilino: "do inquilino" };

/** Texto do botão: "Confirmar o registro do proprietário". */
export function rotuloConfirmar(minhaParte: ParteConferencia): string {
  return `Confirmar o registro ${DA_PARTE[outraParte(minhaParte)]}`;
}

/** Ajuda ao lado do botão (F1): confirmar responde ao registro da outra parte; os próprios itens são opcionais. */
export function ajudaConfirmar(minhaParte: ParteConferencia): string {
  return `${rotuloConfirmar(minhaParte)}. Seus próprios itens são opcionais.`;
}

export const ERRO_ANTES_DA_OUTRA_PARTE = "Você só pode responder depois que a outra parte registrar ao menos um item.";

/**
 * A parte já pode responder? Depois de a outra registrar ao menos 1 item, ou com a janela de entrada encerrada.
 * Também quando a outra parte JÁ respondeu: os itens dela congelaram (podeEditarItens), então esperar por eles
 * travaria a conferência — na saída, que não tem prazo, para sempre.
 */
export function podeResponder(p: {
  parte: ParteConferencia;
  itensPorParte: Record<ParteConferencia, number>;
  janelaEncerrada?: boolean;
  respostas?: RespostaConferencia[];
}): boolean {
  const outra = outraParte(p.parte);
  return !!p.janelaEncerrada || p.itensPorParte[outra] >= 1 || (p.respostas ?? []).some((r) => r.parte === outra);
}

export type EstadoConferenciaLista = EstadoConferencia | "nao_aberta";

/** Rótulo único do estado (seção da conferência, admin do contrato e coluna da lista do admin). */
export const ROTULO_ESTADO_CONFERENCIA: Record<EstadoConferenciaLista, string> = {
  nao_aberta: "Não aberta",
  em_andamento: "Em andamento",
  aguardando_outra_parte: "Aguardando a outra parte",
  confirmada: "Confirmada pelas duas partes",
  contestada: "Contestada",
};

/** Estado da conferência para a lista do admin: sem conferência criada = "Não aberta". */
export function estadoConferenciaLista(aberta: boolean, respostas: RespostaConferencia[]): EstadoConferenciaLista {
  return aberta ? estadoConferencia(respostas) : "nao_aberta";
}

export type Decisao = { ok: true; motivo: string | null } | { ok: false; erro: string };

export function decidirResposta(p: {
  respostas: RespostaConferencia[];
  parte: ParteConferencia;
  decisao: "confirmou" | "contestou";
  motivo: string;
  /** Itens já registrados por cada parte. */
  itensPorParte: Record<ParteConferencia, number>;
  /** Entrada com a janela de 48 h fechada: dá para responder mesmo que a outra parte não tenha registrado (e sem itens próprios). */
  janelaEncerrada?: boolean;
}): Decisao {
  if (p.respostas.some((r) => r.parte === p.parte)) return { ok: false, erro: "Você já respondeu esta vistoria e ela não pode mais ser alterada." };
  // Opção B (Prompt 35B, F1): os itens próprios são opcionais; só a outra parte precisa ter registrado (ou o prazo acabou).
  if (!podeResponder(p)) return { ok: false, erro: ERRO_ANTES_DA_OUTRA_PARTE };
  const motivo = p.motivo.trim();
  if (p.decisao === "contestou") {
    if (!motivo) return { ok: false, erro: "Conte o motivo da contestação." };
    if (motivo.length > MOTIVO_MAX) return { ok: false, erro: `O motivo deve ter até ${MOTIVO_MAX} caracteres.` };
    return { ok: true, motivo };
  }
  return { ok: true, motivo: null };
}

/* ---- Check-in, tela 5: a resposta item a item (decisão do coordenador de 15/12, (A); migração 0421) ---- */

/**
 * O regime da conferência: 'opcao_b' (Prompt 35B, as de antes: cada parte confirma ou contesta o registro todo, uma vez)
 * ou 'item_a_item' (tela 5: o lado confirmador responde a cada item). A coluna conferencias.regime manda e não muda; a
 * linha sem ela (lida antes da 0421) é da Opção B.
 */
export type RegimeConferencia = "opcao_b" | "item_a_item";
export function regimeDaConferencia(c: { regime?: string | null }): RegimeConferencia {
  return c.regime === "item_a_item" ? "item_a_item" : "opcao_b";
}

/** Quem registra os itens: na entrada, o morador; na saída, o proprietário. */
export function ladoQueCaptura(tipo: TipoConferencia): ParteConferencia {
  return tipo === "entrada" ? "inquilino" : "proprietario";
}

/** Quem confere os itens: a outra parte (entrada: o proprietário; saída: o morador). */
export function ladoQueConfirma(tipo: TipoConferencia): ParteConferencia {
  return outraParte(ladoQueCaptura(tipo));
}

export type DecisaoItem = "confere" | "contesta";

/** A resposta já dada a um item (conferencia_item_respostas). */
export interface RespostaItem {
  itemId: string;
  parte?: ParteConferencia;
  decisao?: DecisaoItem;
}

export type DecisaoDoItem = { ok: true; motivo: string | null; fotoPath: string | null } | { ok: false; erro: string };

/**
 * A resposta a um item, pelas regras do banco (0421): só na conferência item a item; só o lado confirmador; só a item do
 * lado que captura; uma vez por item; dentro do prazo vigente (janelaEncerrada, a mesma janela de 48 h de sempre).
 * "Confere" não leva motivo nem foto; "Contesta" leva motivo (até MOTIVO_MAX) e foto opcional.
 */
export function decidirRespostaItem(p: {
  regime: RegimeConferencia;
  tipo: TipoConferencia;
  parte: ParteConferencia;
  item: { id: string; parte: ParteConferencia };
  respostasItem: RespostaItem[];
  decisao: DecisaoItem;
  motivo: string;
  fotoPath: string | null;
  janelaEncerrada: boolean;
}): DecisaoDoItem {
  if (p.regime !== "item_a_item") return { ok: false, erro: "Esta vistoria não é respondida item a item." };
  const confirma = ladoQueConfirma(p.tipo);
  if (p.parte !== confirma) return { ok: false, erro: `Quem confere os itens desta vistoria é o ${confirma === "proprietario" ? "proprietário" : "inquilino"}.` };
  if (p.item.parte !== ladoQueCaptura(p.tipo)) return { ok: false, erro: "Só se responde a item registrado pela outra parte." };
  if (p.respostasItem.some((r) => r.itemId === p.item.id)) return { ok: false, erro: "Você já respondeu este item e ele não pode mais ser alterado." };
  if (p.janelaEncerrada) return { ok: false, erro: "O prazo desta vistoria encerrou." };
  if (p.decisao === "confere") return { ok: true, motivo: null, fotoPath: null };
  const motivo = p.motivo.trim();
  if (!motivo) return { ok: false, erro: "Conte o motivo da contestação." };
  if (motivo.length > MOTIVO_MAX) return { ok: false, erro: `O motivo deve ter até ${MOTIVO_MAX} caracteres.` };
  if (p.fotoPath !== null && (!CAMINHO_FOTO.test(p.fotoPath) || p.fotoPath.includes(".."))) return { ok: false, erro: "Foto inválida." };
  return { ok: true, motivo, fotoPath: p.fotoPath };
}

export type ValidacaoItem = { ok: true } | { ok: false; erro: string };

/** Foto precisa estar na pasta de quem enviou (caminho `<uid>/arquivo`), sem sair dela. */
const CAMINHO_FOTO = /^[0-9a-zA-Z-]+\/[0-9a-zA-Z._-]+$/;

/** A foto está na pasta de quem a enviou, sem sair dela (a mesma regra do item; check-in, tela 5: a foto da contestação). */
export function caminhoDeFotoValido(p: string): boolean {
  return CAMINHO_FOTO.test(p) && !p.includes("..");
}

export function validarItem(i: { comodo: string; descricao: string; fotoPath: string | null }): ValidacaoItem {
  if (!i.comodo.trim()) return { ok: false, erro: "Informe o cômodo." };
  if (i.comodo.trim().length > 60) return { ok: false, erro: "O nome do cômodo deve ter até 60 caracteres." };
  if (!i.descricao.trim()) return { ok: false, erro: "Descreva o item ou o estado do cômodo." };
  if (i.descricao.trim().length > DESCRICAO_MAX) return { ok: false, erro: `A descrição deve ter até ${DESCRICAO_MAX} caracteres.` };
  if (i.fotoPath !== null && !caminhoDeFotoValido(i.fotoPath)) return { ok: false, erro: "Foto inválida." };
  return { ok: true };
}

/* ---- Laudo independente e foto por cômodo (ordem d3c60126) ---- */

export const LAUDO_MAX_BYTES = 15 * 1024 * 1024; // 15 MB
export const FOTO_CONFERENCIA_MAX_BYTES = 8 * 1024 * 1024; // 8 MB

export type ArquivoValidado = { ok: true; tipo: string; ext: string } | { ok: false; erro: string };

const ehPdf = (b: Uint8Array) => b.length >= 4 && b[0] === 0x25 && b[1] === 0x50 && b[2] === 0x44 && b[3] === 0x46; // "%PDF"

/** Tipo REAL da foto pelos primeiros bytes (a extensão e o Content-Type declarados não valem). */
function tipoFoto(b: Uint8Array): { tipo: string; ext: string } | null {
  if (b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return { tipo: "image/jpeg", ext: "jpg" };
  if (b.length >= 8 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47 && b[4] === 0x0d && b[5] === 0x0a && b[6] === 0x1a && b[7] === 0x0a) return { tipo: "image/png", ext: "png" };
  if (b.length >= 12 && b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46 && b[8] === 0x57 && b[9] === 0x45 && b[10] === 0x42 && b[11] === 0x50) return { tipo: "image/webp", ext: "webp" };
  return null;
}

export const ERRO_LAUDO_GRANDE = "O laudo deve ter até 15 MB.";

/**
 * E669: um laudo de verdade tem conteúdo. Abaixo disto o arquivo é um esqueleto de PDF (o teste da QA tinha 193 bytes) e não
 * pode "prevalecer sobre as fotos" das partes.
 */
export const LAUDO_MIN_BYTES = 1024;
export const ERRO_LAUDO_PEQUENO = "O arquivo é pequeno demais para ser um laudo. Anexe o PDF completo do laudo.";
export const ERRO_LAUDO_INCOMPLETO = "Este PDF parece incompleto ou corrompido. Anexe o PDF completo do laudo.";

/** O PDF termina com "%%EOF" (dentro dos últimos 1 KB, como manda o formato). */
function terminaComoPdf(b: Uint8Array): boolean {
  const fim = new TextDecoder("latin1").decode(b.subarray(Math.max(0, b.length - 1024)));
  return fim.includes("%%EOF");
}

/** Confere o tamanho antes de enviar: acima do limite do corpo das Server Actions o Next recusa sem chegar à validação. */
export function erroTamanhoLaudo(tamanho: number): string | null {
  if (tamanho <= 0) return "Arquivo vazio.";
  if (tamanho > LAUDO_MAX_BYTES) return ERRO_LAUDO_GRANDE;
  if (tamanho < LAUDO_MIN_BYTES) return ERRO_LAUDO_PEQUENO;
  return null;
}

/** Laudo de parceiro independente: PDF de verdade, até 15 MB. */
export function validarLaudo(a: { bytes: Uint8Array; tamanho: number }): ArquivoValidado {
  const tam = erroTamanhoLaudo(a.tamanho);
  if (tam) return { ok: false, erro: tam };
  if (!ehPdf(a.bytes)) return { ok: false, erro: "Envie o laudo em PDF." };
  if (!terminaComoPdf(a.bytes)) return { ok: false, erro: ERRO_LAUDO_INCOMPLETO };
  return { ok: true, tipo: "application/pdf", ext: "pdf" };
}

/** Foto do cômodo: JPG, PNG ou WebP, até 8 MB. */
export function validarFotoConferencia(a: { bytes: Uint8Array; tamanho: number }): ArquivoValidado {
  if (a.tamanho <= 0) return { ok: false, erro: "Arquivo vazio." };
  if (a.tamanho > FOTO_CONFERENCIA_MAX_BYTES) return { ok: false, erro: "A foto deve ter até 8 MB." };
  const t = tipoFoto(a.bytes);
  if (!t) return { ok: false, erro: "Envie a foto em JPG, PNG ou WebP." };
  return { ok: true, ...t };
}

/** Quando existe laudo independente, ele prevalece sobre as fotos das partes. */
export function fonteDaConferencia(temLaudo: boolean): "fotos" | "laudo_independente" {
  return temLaudo ? "laudo_independente" : "fotos";
}

/** Item de cômodo como a tela o mostra (foto já com link temporário). */
export type ItemTela = {
  id: string;
  parte: ParteConferencia;
  comodo: string;
  descricao: string;
  fotoUrl: string | null;
  criadoEm: string;
  /** Prompt 38: o dono marca na conferência de SAÍDA; vira o pedido de manutenção quando ela fecha. */
  precisaReparo?: boolean;
  /** Check-in, tela 3: o estado do item (conferencia_itens.estado, 0414); nulo nos itens antigos. */
  estado?: string | null;
};

/**
 * Junta os itens vindos do servidor com os que a própria pessoa acabou de registrar.
 * O item novo aparece na hora, sem esperar a página recarregar; quando o servidor já o
 * traz, vale a versão do servidor (sem repetir). Ordem: do mais antigo para o mais novo.
 */
export function mesclarItens(servidor: ItemTela[], locais: ItemTela[]): ItemTela[] {
  const ids = new Set(servidor.map((i) => i.id));
  return [...servidor, ...locais.filter((i) => !ids.has(i.id))].sort((a, b) => a.criadoEm.localeCompare(b.criadoEm));
}

/** Laudo como a tela o mostra (o link temporário só vem do servidor, depois do refresh). */
export type LaudoTela = { url: string | null; parte: ParteConferencia; criadoEm: string };

/** O laudo recém-anexado aparece na hora; quando o servidor já o traz, vale o do servidor (com o link do PDF). */
export function mesclarLaudo(servidor: LaudoTela | null, local: LaudoTela | null): LaudoTela | null {
  return servidor ?? local;
}

/** Resposta como a tela a mostra (com a hora em que foi dada). */
export type RespostaTela = RespostaConferencia & { decididoEm: string };

/**
 * Junta as respostas do servidor com a que a própria pessoa acabou de dar, para o estado
 * ("Aguardando a outra parte") mudar na hora. Uma resposta por parte; vale a do servidor.
 */
export function mesclarRespostas(servidor: RespostaTela[], locais: RespostaTela[]): RespostaTela[] {
  const partes = new Set(servidor.map((r) => r.parte));
  return [...servidor, ...locais.filter((r) => !partes.has(r.parte))];
}
