/*
  E1261 PR 3 — o dossiê da caução por versões (PURO; lote 28; ESPEC-E1261 v21, 10.5 e 10.10 texto 7; F30 e F31).
  Cada pedido gera uma versão nova só se a linha do tempo mudou desde a última; senão, entrega a última, com o mesmo
  ficheiro. Cada versão guarda a marca da linha do tempo de que nasceu (sha256 dos eventos), e nunca é gerada de novo.
  O guardar segue o molde dos recibos e do termo (src/lib/fiscal/emitir.ts): o cofre privado dos documentos.
*/
import { plural } from "../plural.ts";
import { createHash } from "node:crypto";
import { brl, dataHoraCompleta } from "./devolucao-maquina.ts";
import { TEXTO_VIVA_NAO_DECIDE, parteIndiscutivel } from "./prazos.ts";
import type { ArquivoDoDossie, CabecalhoDocumento, ConteudoDocumento, SecaoDoPdf } from "../fiscal/documento.ts";

export interface EventoDaLinhaDoTempo {
  /** ISO da hora do evento. */
  em: string;
  /** O texto do evento (texto 8 do lote 28). */
  texto: string;
  /** O evento só tem dia (a saída): a linha mostra o dia, sem hora inventada. */
  soData?: boolean;
}

/** A marca da linha do tempo: a mesma para os mesmos eventos, em qualquer ordem de leitura. */
export function marcaDaLinhaDoTempo(eventos: readonly EventoDaLinhaDoTempo[]): string {
  const canonicos = eventos.map((e) => JSON.stringify([e.em, e.texto])).sort();
  return createHash("sha256").update(JSON.stringify(canonicos)).digest("hex");
}

/** Entregar a última versão (a linha do tempo não mudou) ou gerar a seguinte. */
export function versaoDoDossie(
  ultima: { versao: number; marcaLinhaDoTempo: string; caminho: string } | null,
  marca: string,
): { acao: "entregar"; versao: number; caminho: string } | { acao: "gerar"; versao: number } {
  if (ultima && ultima.marcaLinhaDoTempo === marca) return { acao: "entregar", versao: ultima.versao, caminho: ultima.caminho };
  return { acao: "gerar", versao: (ultima?.versao ?? 0) + 1 };
}

const dataEHora = (iso: string) => {
  const d = new Date(iso);
  const data = d.toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" });
  const hora = d.toLocaleTimeString("pt-BR", { timeZone: "America/Sao_Paulo", hour: "2-digit", minute: "2-digit" });
  return `${data} às ${hora}`;
};

/** Texto 7 do lote 28: cada versão. A data e a hora são as de Brasília, na forma "10/12/2026 às 15:05". */
export function rotuloDaVersaoDoDossie(p: { geradoEm: string; versao: number }): string {
  return `Dossiê de ${dataEHora(p.geradoEm)} (versão ${p.versao})`;
}

/** Texto 7 do lote 28: a recusa e a espera. */
export const MSG_DOSSIE_FALHOU = "Não foi possível gerar o dossiê agora. Tente de novo em instantes.";
export const TEXTO_DOSSIE_EM_PREPARACAO = "Dossiê em preparação";

// ——— O conteúdo do dossiê (ESPEC-E1261 v21, 10.5; lote 25: o item retirado) e a linha do tempo (lote 28, texto 8) ———


const diaBR = (d: string) => d.slice(0, 10).split("-").reverse().join("/");
const diaDeBrasilia = (iso: string) => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date(iso));
const centavos = (n: number) => Math.round(Number(n) * 100);
const soma = (xs: readonly { valor: number }[]) => xs.reduce((s, x) => s + centavos(x.valor), 0) / 100;
const MEIO: Record<string, string> = { pix: "Pix", transferencia: "transferência", dinheiro: "dinheiro", outro: "outra forma" };
const pelo = (p: "dono" | "morador") => (p === "dono" ? "pelo proprietário" : "pelo morador");
const doPapel = (p: "dono" | "morador") => (p === "dono" ? "do proprietário" : "do morador");
const doResultado = (s: "vistoriador" | "juizado") => (s === "vistoriador" ? "do vistoriador parceiro" : "do Juizado Especial");

/** O rodapé do dossiê (10.5). */
export const RODAPE_DO_DOSSIE = "As fotos, os valores e os comprovantes estão como as partes os enviaram. A Viva Nomads não avalia o mérito dos descontos.";
/** PROPOSTA DE TEXTO: a referência do comprovante em PDF, cujas páginas vão no fim (o coordenador não a escreveu). */
export const REFERENCIA_DO_COMPROVANTE_EM_PDF = "Comprovante do valor: nas páginas do fim deste dossiê";

export interface ItemDoDossie {
  k: number;
  tipo: string;
  comodo: string;
  valor: number;
  status: string;
  /** A resposta que o item tinha antes de ser retirado (PR 2). */
  statusAntes: string | null;
  retiradoEm: string | null;
  motivo: string | null;
  fotoEntrada: ArquivoDoDossie;
  fotoSaida: ArquivoDoDossie;
  comprovante: ArquivoDoDossie | null;
}
export interface FatosDoDossie {
  contratoRef: string;
  geradoEm: string;
  proprietario: string;
  morador: string;
  imovel: string;
  entrada: string | null;
  saida: string | null;
  caucao: number;
  devolvido: number;
  /** O fim da janela de resposta (ISO), e se já terminou: o item sem resposta vale como aceito. */
  contestarAte: string | null;
  janelaTerminou: boolean;
  itens: ItemDoDossie[];
  eventos: EventoDaLinhaDoTempo[];
  cabecalho?: CabecalhoDocumento;
}

function respostaDoItem(i: ItemDoDossie, f: FatosDoDossie): string | null {
  const s = i.status === "retirado" ? i.statusAntes : i.status;
  if (s === "aceito") return "Resposta do morador: Aceito";
  if (s === "contestado") return "Resposta do morador: Contestado";
  if (s === "proposto" && f.janelaTerminou && f.contestarAte) return `Resposta do morador: Sem resposta até ${dataHoraCompleta(new Date(f.contestarAte))}: vale como aceito`;
  return null;
}

export function conteudoDoDossie(f: FatosDoDossie): ConteudoDocumento {
  const contam = f.itens.filter((i) => i.status !== "retirado");
  const aceitos = contam.filter((i) => i.status === "aceito" || (i.status === "proposto" && f.janelaTerminou));
  const contestados = contam.filter((i) => i.status === "contestado");
  const resumo = `Caução: ${brl(f.caucao)} · Pedido em descontos: ${brl(soma(contam))} · Aceito: ${brl(soma(aceitos))} · Contestado: ${brl(soma(contestados))} · Parte que ninguém discute: ${brl(parteIndiscutivel(f.caucao, contam))} · Devolvido até agora: ${brl(f.devolvido)}`;
  const itens: SecaoDoPdf[] = f.itens.map((i) => {
    const retirado = i.status === "retirado";
    const resposta = respostaDoItem(i, f);
    const comprovante = i.comprovante ? { referencia: i.comprovante.tipo === "pdf" ? REFERENCIA_DO_COMPROVANTE_EM_PDF : "Comprovante do valor", arquivo: i.comprovante } : null;
    return {
      titulo: `Item ${i.k}: ${i.tipo}, ${i.comodo}, ${brl(i.valor)}`,
      tituloRiscado: retirado,
      linhas: retirado && i.retiradoEm ? [`Retirado pelo proprietário em ${diaBR(diaDeBrasilia(i.retiradoEm))}`] : [],
      fotos: [
        { legenda: "Entrada", foto: i.fotoEntrada },
        { legenda: "Saída", foto: i.fotoSaida },
      ],
      comprovante,
      linhasDepois: [...(resposta ? [resposta] : []), ...((i.status === "contestado" || i.statusAntes === "contestado") && i.motivo ? [`Motivo do morador: ${i.motivo}`] : [])],
    };
  });
  const linhaDoTempo = [...f.eventos].sort((a, b) => a.em.localeCompare(b.em)).map((e) => `${e.soData ? diaBR(diaDeBrasilia(e.em)) : dataEHora(e.em)}: ${e.texto}`);
  return {
    cabecalho: f.cabecalho,
    titulo: `Dossiê da caução: contrato ${f.contratoRef}`,
    subtitulo: `Gerado em ${dataEHora(f.geradoEm)} a partir dos registros da Viva Nomads`,
    // PROPOSTA DE TEXTO: os rótulos do quadro das partes (a secção 10.5 diz o que entra, não as palavras).
    quadro: [
      ["Proprietário", f.proprietario],
      ["Morador", f.morador],
      ["Imóvel", f.imovel],
      ["Entrada", f.entrada ? diaBR(f.entrada) : "—"],
      ["Saída", f.saida ? diaBR(f.saida) : "—"],
    ],
    corpo: [],
    secoes: [
      { titulo: "2. O resumo", linhas: [resumo] },
      { titulo: "3. Os itens" },
      ...itens,
      { titulo: "4. A linha do tempo", linhas: linhaDoTempo },
      { titulo: "5. O que a Viva faz", linhas: [TEXTO_VIVA_NAO_DECIDE] },
    ],
    rodape: [RODAPE_DO_DOSSIE],
  };
}

/** Os factos da linha do tempo, lidos do banco. */
export interface FatosDaLinhaDoTempo {
  saida: string | null;
  conferenciaSaidaFechadaEm: string | null;
  parecer: { em: string; n: number; soma: number } | null;
  liberacaoSilencio: { em: string; parecerAte: string } | null;
  retiradas: { em: string; tipo: string; comodo: string; valor: number }[];
  todosRetiradosEm: string | null;
  respostas: { em: string; aceitos: number; contestados: number } | null;
  fimDoPrazoSemRespostaEm: string | null;
  devolucoes: { registradaEm: string; valor: number; data: string; meio: string; confirmadaEm: string | null; via: string | null }[];
  propostas: { em: string; papel: "dono" | "morador"; valor: number; status: string; respondidaEm: string | null }[];
  resultado: { em: string; saida: "vistoriador" | "juizado"; papel: "dono" | "morador"; valor: number } | null;
  avisosDeArquivamento: string[];
  arquivamentos: { em: string; retomadaEm: string | null; retomadaPapel: "dono" | "morador" | null }[];
}

/** Os dezoito eventos do texto 8 do lote 28, na ordem da hora. */
export function eventosDaLinhaDoTempo(f: FatosDaLinhaDoTempo): EventoDaLinhaDoTempo[] {
  const e: EventoDaLinhaDoTempo[] = [];
  const outro = (p: "dono" | "morador") => (p === "dono" ? "morador" : "dono");
  if (f.saida) e.push({ em: `${f.saida}T15:00:00.000Z`, texto: "Saída do imóvel", soData: true });
  if (f.conferenciaSaidaFechadaEm) e.push({ em: f.conferenciaSaidaFechadaEm, texto: "Vistoria da saída fechada" });
  if (f.parecer) e.push({ em: f.parecer.em, texto: f.parecer.n ? `Parecer dado com ${f.parecer.n} ${plural(f.parecer.n, "desconto", "descontos")}, somando ${brl(f.parecer.soma)}` : "Parecer dado sem desconto" });
  if (f.liberacaoSilencio) e.push({ em: f.liberacaoSilencio.em, texto: `Caução liberada por inteiro: sem parecer até ${diaBR(f.liberacaoSilencio.parecerAte)}` });
  for (const r of f.retiradas) e.push({ em: r.em, texto: `Desconto retirado pelo proprietário: ${r.tipo}, ${r.comodo}, ${brl(r.valor)}` });
  if (f.todosRetiradosEm) e.push({ em: f.todosRetiradosEm, texto: "Todos os descontos retirados: caução liberada por inteiro" });
  if (f.respostas) e.push({ em: f.respostas.em, texto: `Respostas do morador: ${f.respostas.aceitos} ${plural(f.respostas.aceitos, "aceito", "aceitos")}, ${f.respostas.contestados} ${plural(f.respostas.contestados, "contestado", "contestados")}` });
  if (f.fimDoPrazoSemRespostaEm) e.push({ em: f.fimDoPrazoSemRespostaEm, texto: "Fim do prazo de resposta: os itens sem resposta valem como aceitos" });
  for (const d of f.devolucoes) {
    e.push({ em: d.registradaEm, texto: `Devolução registrada pelo proprietário: ${brl(d.valor)}, em ${diaBR(d.data)}, por ${MEIO[d.meio] ?? d.meio}` });
    if (d.confirmadaEm) e.push({ em: d.confirmadaEm, texto: `Devolução confirmada ${d.via === "falta_de_resposta" ? "por falta de resposta" : d.via === "central" ? "pela equipe da Viva" : "pelo morador"}` });
  }
  for (const p of f.propostas) {
    e.push({ em: p.em, texto: `Proposta de acordo ${doPapel(p.papel)}: ${brl(p.valor)}` });
    if (p.status === "recusada" && p.respondidaEm) e.push({ em: p.respondidaEm, texto: `Proposta recusada ${pelo(outro(p.papel))}` });
    if (p.status === "aceita" && p.respondidaEm) e.push({ em: p.respondidaEm, texto: `Acordo aceito ${pelo(outro(p.papel))}: ${brl(p.valor)}` });
  }
  if (f.resultado) e.push({ em: f.resultado.em, texto: `Resultado ${doResultado(f.resultado.saida)} registrado ${pelo(f.resultado.papel)}: ${brl(f.resultado.valor)}` });
  for (const a of f.avisosDeArquivamento) e.push({ em: a, texto: "Aviso de arquivamento enviado" });
  for (const a of f.arquivamentos) {
    e.push({ em: a.em, texto: "Disputa arquivada: 90 dias sem movimento" });
    if (a.retomadaEm && a.retomadaPapel) e.push({ em: a.retomadaEm, texto: `Disputa retomada ${pelo(a.retomadaPapel)}` });
  }
  return e.sort((a, b) => a.em.localeCompare(b.em));
}
