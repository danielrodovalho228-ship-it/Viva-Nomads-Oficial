/*
  Assinatura eletrônica na plataforma (ordem 0fd301f0, F40) — regras PURAS e testáveis.
  O texto dos modelos de contrato NÃO é tocado aqui: a pessoa assina o RESUMO do contrato registrado
  (partes, imóvel, valor, prazo), sempre com a marca de minuta enquanto o parecer jurídico não sai.
*/
import { createHash } from "node:crypto";
import { MARCA_MINUTA } from "./contrato-etapas.ts";
import { dataBRT } from "./datas-brasilia.ts";
import { linhaLimpezaResumo, type LimpezaEstadia } from "./anuncio/limpeza-estadia.ts";
import { normalizarLimpezaDoContrato } from "./contrato/valores-do-aceite.ts";
import { linhasRegrasPets, linhaValorPetCandidatura, normalizarRegrasPets, type RegrasPets } from "./anuncio/pets-regras.ts";

export type PapelContrato = "proprietario" | "inquilino";

export function papelNoContrato(userId: string, tenantId: string, ownerId: string): PapelContrato | null {
  if (userId === tenantId) return "inquilino";
  if (userId === ownerId) return "proprietario";
  return null;
}

export interface DadosResumo {
  contratoId: string;
  imovel: string;
  aluguelMensal: number;
  prazoDias: number;
  ocupantes: number;
  criadoEm: string;
  /** Início do 1º bloco (AAAA-MM-DD), a data de início escolhida no Fechamento (F37). Sem ela a linha não aparece. */
  inicioEstadia?: string | null;
  /** Regras de pets do anúncio (ordem 022afabb item 5): entram no resumo, não no texto do modelo. */
  petsRegras?: RegrasPets | null;
  /** Pets da ficha do inquilino na candidatura: sem pet, a linha "Valor pet" não aparece. */
  qtdPetsCandidatura?: number;
  /** Pacote de limpeza durante a estadia (ordem 4c74ac38 item 3): a quantidade por mês entra no resumo. */
  limpezaEstadia?: LimpezaEstadia | null;
  /** Condomínio + contas fixas por mês (R$): entram no "Total por mês" quando há limpeza paga. */
  outrosCustosMes?: number;
  /** Contrato assinado antes da linha existir (sem `outrosCustosMes` congelado): sem "Total por mês", para o resumo assinado e o hash não mudarem. */
  semTotalMes?: boolean;
}

/** Linhas do resumo mostradas na tela e usadas no hash (mesma fonte: o que a pessoa lê é o que ela assina). */
function dataDoResumo(iso: string): string | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  return m ? `${m[3]}/${m[2]}/${m[1]}` : null;
}

/**
 * "Registrado em" do resumo (Prompt 35B ii): o dia de criação no calendário de BRASÍLIA — o mesmo da linha do tempo.
 * Até então saía o dia em UTC (contrato criado às 22:48 de 18/10 em Brasília dizia "19/10/2026"). Data pura
 * (AAAA-MM-DD) fica como está.
 */
function registradoEmDoResumo(criadoEm: string): string {
  const soDia = dataDoResumo(criadoEm);
  if (soDia) return soDia;
  const brt = dataBRT(criadoEm);
  return brt === "—" ? criadoEm : brt;
}

/** Dia em UTC (AAAA-MM-DD) — SÓ para reproduzir o texto que alguém já assinou; nunca para mostrar. */
function diaUtcAssinado(criadoEm: string): string | null {
  if (/^\d{4}-\d{2}-\d{2}$/.test(criadoEm)) return criadoEm;
  const d = new Date(criadoEm);
  if (Number.isNaN(d.getTime())) return null;
  const z = (n: number) => String(n).padStart(2, "0");
  return `${d.getUTCFullYear()}-${z(d.getUTCMonth() + 1)}-${z(d.getUTCDate())}`;
}

/** Total por mês do resumo: valor mensal + condomínio e contas fixas + limpeza paga. Só existe com limpeza paga. */
export function totalMensalDoResumo(d: Pick<DadosResumo, "aluguelMensal" | "outrosCustosMes" | "limpezaEstadia" | "semTotalMes">): number | null {
  if (d.semTotalMes) return null;
  const limpeza = d.limpezaEstadia?.valorMes ?? 0;
  if (limpeza <= 0) return null;
  const outros = d.outrosCustosMes && d.outrosCustosMes > 0 ? d.outrosCustosMes : 0;
  return Math.round((d.aluguelMensal + outros + limpeza) * 100) / 100;
}

export function resumoContrato(d: DadosResumo): string[] {
  const inicio = d.inicioEstadia ? dataDoResumo(d.inicioEstadia) : null;
  const valor = d.aluguelMensal.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
  const total = totalMensalDoResumo(d);
  const valorPet = linhaValorPetCandidatura(!!d.petsRegras, d.petsRegras, d.qtdPetsCandidatura ?? 0);
  return [
    MARCA_MINUTA,
    `Contrato ${d.contratoId}`,
    `Imóvel: ${d.imovel}`,
    `Valor mensal: ${valor}`,
    ...(inicio ? [`Início da estadia: ${inicio}`] : []),
    `Prazo total: ${d.prazoDias} dia(s)`,
    `Ocupantes: ${d.ocupantes}`,
    ...(d.petsRegras ? [`Pets — ${linhasRegrasPets(d.petsRegras, { semValorPet: true }).join("; ")}`] : []),
    ...(valorPet ? [valorPet] : []),
    ...(d.limpezaEstadia ? [linhaLimpezaResumo(d.limpezaEstadia)] : []),
    ...(total != null ? [`Total por mês: ${total.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}`] : []),
    // pt-BR (complemento do recibo, 19/10): era "2026-10-19". linhasParaHash aceita o texto antigo para a outra parte.
    `Registrado em: ${registradoEmDoResumo(d.criadoEm)}`,
  ];
}

/**
 * Regras de pets que entram no resumo. Antes de qualquer assinatura valem as do anúncio (ao vivo);
 * a partir da primeira assinatura valem só as congeladas no contrato, para as duas partes assinarem o
 * mesmo texto/hash mesmo que o dono mude o anúncio depois. Contrato já assinado sem congelamento
 * (anterior a esta regra) fica sem a linha, como era quando assinou.
 */
export function petsRegrasDoResumo(d: {
  algumaAssinatura: boolean;
  vivas: unknown;
  congeladas: unknown;
}): RegrasPets | null {
  return normalizarRegrasPets(d.algumaAssinatura ? d.congeladas : d.vivas);
}

/**
 * Pacote de limpeza do resumo: o aceite (ORDEM-2403, adendo: o da proposta aceite ou o da cópia do aceite) antes da 1ª
 * assinatura, congelado (dentro de pets_regras_congeladas) depois. A proposta pode combinar de 1 a 8 limpezas por mês.
 */
export function limpezaDoContrato(d: { algumaAssinatura: boolean; viva: unknown; congeladas: unknown }): LimpezaEstadia | null {
  const c = d.congeladas && typeof d.congeladas === "object" ? (d.congeladas as Record<string, unknown>).limpezaEstadia : null;
  return normalizarLimpezaDoContrato(d.algumaAssinatura ? c : d.viva);
}

/** Condomínio + contas fixas do resumo: ao vivo antes da 1ª assinatura, congelado depois (sem a chave = 0). */
export function outrosCustosDoContrato(d: { algumaAssinatura: boolean; vivo: unknown; congeladas: unknown }): number {
  const c = d.congeladas && typeof d.congeladas === "object" ? (d.congeladas as Record<string, unknown>).outrosCustosMes : null;
  const n = Number(d.algumaAssinatura ? c : d.vivo);
  return Number.isFinite(n) && n > 0 && n <= 1_000_000 ? n : 0;
}

/** Depois da 1ª assinatura a linha "Total por mês" só vale se o total foi congelado junto (chave `outrosCustosMes`). */
export function totalMesAplicavel(d: { algumaAssinatura: boolean; congeladas: unknown }): boolean {
  if (!d.algumaAssinatura) return true;
  return !!d.congeladas && typeof d.congeladas === "object" && "outrosCustosMes" in (d.congeladas as Record<string, unknown>);
}

export function hashResumo(linhas: string[]): string {
  return createHash("sha256").update(linhas.join("\n"), "utf8").digest("hex");
}

/**
 * Linhas que entram no hash de quem assina. A linha "Início da estadia" (F37) passou a fazer parte do
 * resumo depois que alguém já podia ter assinado sem ela; se a outra parte já assinou sem a linha,
 * esta assina o mesmo texto (sem a linha) para as duas partes terem o mesmo hash.
 */
export function linhasParaHash(linhas: string[], hashDaOutraParte: string | null, criadoEm?: string | null): string[] {
  if (!hashDaOutraParte || hashResumo(linhas) === hashDaOutraParte) return linhas;
  return variantesDoResumo(linhas, criadoEm).find((v) => hashResumo(v) === hashDaOutraParte) ?? linhas;
}

/** Um texto do resumo que alguém pode ter assinado, com o que mudou em relação ao atual. */
export interface VarianteResumo {
  linhas: string[];
  /** "atual" = data como hoje; "iso" = o mesmo dia em AAAA-MM-DD (até 19/10); "utc" = o dia em UTC (até o Prompt 35B). */
  data: "atual" | "iso" | "utc";
  /** Assinado antes de a linha "Início da estadia" (F37) entrar no resumo. */
  semInicio: boolean;
}

/**
 * Os textos do resumo que alguém pode ter assinado: o atual; "Registrado em" em ISO (até 19/10); "Registrado em"
 * com o dia em UTC, em pt-BR e em ISO (até o Prompt 35B, que passou a usar o dia de Brasília); cada um com e
 * sem a linha "Início da estadia" (F37). A ordem importa: o atual primeiro.
 */
export function variantesRotuladas(linhas: string[], criadoEm?: string | null): VarianteResumo[] {
  const registrado = (texto: string) => linhas.map((l) => (l.startsWith("Registrado em: ") ? `Registrado em: ${texto}` : l));
  const bases: { linhas: string[]; data: VarianteResumo["data"] }[] = [
    { linhas, data: "atual" },
    { linhas: linhas.map((l) => l.replace(/^Registrado em: (\d{2})\/(\d{2})\/(\d{4})$/, "Registrado em: $3-$2-$1")), data: "iso" },
  ];
  const utc = criadoEm ? diaUtcAssinado(criadoEm) : null;
  if (utc) bases.push({ linhas: registrado(dataDoResumo(utc) ?? utc), data: "utc" }, { linhas: registrado(utc), data: "utc" });
  const vistas = new Set<string>();
  const out: VarianteResumo[] = [];
  for (const b of bases) {
    for (const [v, semInicio] of [[b.linhas, false], [b.linhas.filter((l) => !l.startsWith("Início da estadia:")), true]] as const) {
      const chave = v.join("\n");
      if (vistas.has(chave)) continue;
      vistas.add(chave);
      // Se a linha não existia, "sem ela" é o próprio texto: não conta como diferença.
      out.push({ linhas: v, data: b.data, semInicio: semInicio && v.length !== b.linhas.length });
    }
  }
  return out;
}

export function variantesDoResumo(linhas: string[], criadoEm?: string | null): string[][] {
  return variantesRotuladas(linhas, criadoEm).map((v) => v.linhas);
}

/** O hash gravado na assinatura bate com o resumo atual (em qualquer variante já assinada)? */
export function hashConfereComResumo(linhas: string[], hash: string, criadoEm?: string | null): boolean {
  return compararHashComResumo(linhas, hash, criadoEm).estado !== "diferente";
}

export type EstadoHash = "igual" | "variante" | "diferente";
export interface ComparacaoHash {
  estado: EstadoHash;
  /** Texto para o pacote de provas e para o admin. Nunca diz "igual" para dois hashes diferentes. */
  texto: string;
}

export const TEXTO_HASH_IGUAL = "igual ao resumo atual";
export const TEXTO_HASH_DIFERENTE = "diferente do resumo atual";

function textoDaVariante(v: VarianteResumo): string {
  const data = v.data === "utc" ? "data registrada no formato anterior (UTC)" : v.data === "iso" ? "data registrada no formato anterior" : "";
  const inicio = v.semInicio ? "assinado antes de a linha “Início da estadia” entrar no resumo" : "";
  if (data && !inicio) return `confere com o resumo atual — mesmo conteúdo, ${data}`;
  return `confere com o resumo atual — ${[data, inicio].filter(Boolean).join(" e ")}`;
}

/**
 * Três estados (Prompt 35B, QA do Muse): (1) o hash é o do resumo atual → "igual ao resumo atual"; (2) bate com um
 * texto anterior do mesmo resumo → "confere com o resumo atual — …" dizendo o que mudou; (3) nenhum → "diferente".
 */
export function compararHashComResumo(linhas: string[], hash: string, criadoEm?: string | null): ComparacaoHash {
  if (hashResumo(linhas) === hash) return { estado: "igual", texto: TEXTO_HASH_IGUAL };
  const v = variantesRotuladas(linhas, criadoEm).find((x) => hashResumo(x.linhas) === hash);
  return v ? { estado: "variante", texto: textoDaVariante(v) } : { estado: "diferente", texto: TEXTO_HASH_DIFERENTE };
}

/** E1283 (lote 58): a frase do coordenador quando a entrada passou sem as duas assinaturas — servidor e tela. */
export const MSG_ENTRADA_PASSOU_SEM_ASSINAR =
  "A data de entrada passou sem o contrato assinado. Este contrato não pode mais ser assinado: para seguir, combinem uma nova data de entrada e façam um novo fechamento.";

/**
 * E1283 (lote 58): ninguém assina depois da âncora da entrada (a da conferência, E1238 — o dia de início na hora das
 * instruções, ou 23:59). Fechada a partir da âncora, inclusive. Sem âncora (contrato sem datas), não fecha.
 */
export function assinaturaFechadaPelaEntrada(ancora: Date | null, agora: number): boolean {
  return !!ancora && agora >= ancora.getTime();
}

export function motivoNaoPodeAssinar(c: {
  status: string;
  papel: PapelContrato | null;
  assinadoEm: string | null;
  aceite: boolean;
}): string | null {
  if (!c.papel) return "Você não é parte deste contrato.";
  if (c.status !== "ativo") return "Este contrato não está mais aguardando assinatura.";
  if (c.assinadoEm) return "Você já assinou este contrato.";
  if (!c.aceite) return "Marque “Li e concordo” para assinar.";
  return null;
}

/** Quem assinou: nome curto (nunca contato nem documento) e o momento. Sem nome, o papel. */
export interface AssinaturaParte {
  nome?: string | null;
  em: string | null;
}

/** "19/10/2026 às 14:32" no horário de Brasília. */
export function dataHoraAssinatura(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  const f = new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit", hour12: false });
  const p = Object.fromEntries(f.formatToParts(d).map((x) => [x.type, x.value]));
  return `${p.day}/${p.month}/${p.year} às ${p.hour}:${p.minute}`;
}

/**
 * Linhas do cartão de assinaturas (#825; jornada de assinatura, 19/10): nome curto + papel + data e hora de cada
 * assinatura e o que falta — "Ana S. (proprietário) assinou em 19/10/2026 às 14:32 · falta você". Depois das duas
 * assinaturas, as duas linhas. As mesmas linhas vão no e-mail "As duas partes assinaram".
 */
export function linhasAssinatura(papel: PapelContrato, a: { proprietario: AssinaturaParte | string | null; inquilino: AssinaturaParte | string | null }): string[] {
  const norm = (x: AssinaturaParte | string | null): AssinaturaParte => (typeof x === "string" || x === null ? { em: x } : x);
  const dono = norm(a.proprietario);
  const inq = norm(a.inquilino);
  const linha = (x: AssinaturaParte, rotulo: "proprietário" | "inquilino") =>
    `${x.nome?.trim() ? `${x.nome.trim()} (${rotulo})` : `O ${rotulo}`} assinou em ${dataHoraAssinatura(x.em as string)}`;
  if (!dono.em && !inq.em) return ["Nenhuma assinatura ainda."];
  const linhas: string[] = [];
  if (dono.em) linhas.push(linha(dono, "proprietário"));
  if (inq.em) linhas.push(linha(inq, "inquilino"));
  if (dono.em && inq.em) return linhas;
  const euAssinei = papel === "inquilino" ? !!inq.em : !!dono.em;
  const falta = euAssinei ? `falta o ${papel === "inquilino" ? "proprietário" : "inquilino"}` : "falta você";
  return [`${linhas[0]} · ${falta}`];
}

/** Texto do cartão: as linhas de linhasAssinatura, uma por linha. */
export function avisoAssinatura(papel: PapelContrato, a: { proprietario: AssinaturaParte | string | null; inquilino: AssinaturaParte | string | null }): string {
  return linhasAssinatura(papel, a).join("\n");
}

/** Assunto do aviso à OUTRA parte depois que alguém assina: se ela já tinha assinado, o contrato está completo. */
export function assuntoAvisoOutraParte(outraJaAssinou: boolean): string {
  return outraJaAssinou ? "Contrato assinado pelas duas partes" : "Falta a sua assinatura no contrato";
}

/** Mesma janela do servidor (migração 0089): contrato encerrado e até 14 dias depois. Nunca em contrato ativo. */
export function podeAvaliarLocacao(status: string, encerradoEm: string | null, agora = new Date()): boolean {
  if (!["concluido", "encerrado_sem_renovacao", "encerrado_em_acerto"].includes(status)) return false;
  if (!encerradoEm) return false;
  const fim = new Date(encerradoEm).getTime();
  return Number.isFinite(fim) && agora.getTime() <= fim + 14 * 24 * 3600 * 1000;
}
