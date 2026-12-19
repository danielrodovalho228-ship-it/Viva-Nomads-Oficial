/**
 * E1387 F2 — a resposta de GET /vistorias/{id} (contrato f2-servidor.2, §5.3), montada a partir da leitura em bruto da
 * base (vistoria_guiada_ler). Puro: o caminho de cada mídia só serve para pedir a URL assinada de leitura (5 min) e
 * nunca sai daqui. Nunca coordenadas, nunca conta de outra pessoa, nunca quem decidiu uma divergência.
 */
import { numeroPublicoContrato } from "../contrato-ref.ts";
import {
  contestadoEmDoItem,
  fotoDaSugestao,
  pessoaNaResposta,
  ORIGEM_DA_MIDIA,
  type Achado,
  type ComodoNaResposta,
  type ConferenciaDoComodoNaResposta,
  type DivergenciaNaResposta,
  type Fase,
  type Finalidade,
  type MidiaNaResposta,
  type Modo,
  type Papel,
  type PapelDaParte,
  type RegistroNaResposta,
  type RespostaDaVistoria,
  type SugestaoNaResposta,
} from "./contrato-f2.ts";

export interface MidiaDaBase {
  id: string;
  tipo: "foto" | "video";
  finalidade: Finalidade;
  comodoId: string;
  itemId: string | null;
  vaga: string | null;
  autor: Papel;
  tiradaEm: string;
  recebidaEm: string;
  dentroDoRaio: boolean;
  precisaoM: number | null;
  duracaoS: number | null;
  caminho: string;
}

export interface LeituraDaBase {
  id: string;
  fase: Fase;
  momento: "entrada" | "saida";
  papel: Papel;
  aAgir: boolean;
  versaoDoEstado: number;
  minutosPrevistos: number;
  primeiroComodo: string;
  capaRef: string | null;
  enviadaEm: string | null;
  contrato: { id: string; inicio: string | null; fim: string | null };
  imovel: { titulo: string | null; area: string | null; cidade: string | null };
  morador: { nome: string | null };
  proprietario: { nome: string | null };
  /** f2-servidor.4: o nome cru (profiles.full_name) das CONTAS da captura e da conferência desta vistoria. */
  pessoas: { captura: { nome: string | null; papel: PapelDaParte | null }; conferencia: { nome: string | null; papel: PapelDaParte | null } };
  comodos: {
    id: string;
    nome: string;
    minutos: number;
    em: string;
    fotoRef: string | null;
    vagas: string[];
    itens: { id: string; nome: string; modo: Modo | null; como: string | null; incluidoNaLeitura: boolean }[];
    /** f2-servidor.5: a marca de não vistoriado do cômodo (o motivo já filtrado), ou null. */
    naoVistoriado: { motivo: string } | null;
  }[];
  marcas: Record<string, { modo: Modo; estado: Achado; nota: string | null }>;
  midias: MidiaDaBase[];
  sugestoes: (Omit<SugestaoNaResposta, "midiaId"> & { midiaId: string | null })[];
  conferencia: Record<string, { estado: "aceito" | "contestado" | "aberto"; nota: string | null; fotoMidiaId: string | null; contestadoEm: string | null }>;
  divergencias: DivergenciaNaResposta[];
  /** f2-servidor.6: a resposta da conferência a cada cômodo marcado. */
  conferenciaDosComodos: Record<string, ConferenciaDoComodoNaResposta>;
  registro: RegistroNaResposta | null;
  dentroDoRaio: boolean;
}

export type Assinadas = Map<string, { url: string; expiraEm: string }>;

const PAPEL_CAPTURA = "faz a captura, cômodo por cômodo";
const PAPEL_CONFERENCIA = "confere e aceita ou contesta cada item";

/** "2026-12-10" → "10/12". */
export function diaMes(data: string | null): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(data ?? "");
  return m ? `${m[3]}/${m[2]}` : "";
}

/** A estadia do período do contrato [inicio, fim): "4 meses", "1 mês", ou "N dias" abaixo de um mês. */
export function duracaoDaEstadia(inicio: string | null, fim: string | null): string {
  const a = /^(\d{4})-(\d{2})-(\d{2})/.exec(inicio ?? "");
  const b = /^(\d{4})-(\d{2})-(\d{2})/.exec(fim ?? "");
  if (!a || !b) return "";
  const [ya, ma, da] = [Number(a[1]), Number(a[2]), Number(a[3])];
  const [yb, mb, db] = [Number(b[1]), Number(b[2]), Number(b[3])];
  let meses = (yb - ya) * 12 + (mb - ma);
  if (db < da) meses -= 1;
  if (meses >= 1) return meses === 1 ? "1 mês" : `${meses} meses`;
  const dias = Math.round((Date.UTC(yb, mb - 1, db) - Date.UTC(ya, ma - 1, da)) / 86_400_000);
  return dias === 1 ? "1 dia" : `${Math.max(dias, 0)} dias`;
}

/** O título curto do imóvel: as três primeiras palavras do anúncio, e o bairro (ou a cidade). */
export function imovelCurto(titulo: string | null, area: string | null, cidade: string | null): string {
  const t = (titulo ?? "").trim().split(/\s+/).filter(Boolean).slice(0, 3).join(" ");
  const onde = (area ?? "").trim() || (cidade ?? "").trim();
  return [t, onde].filter(Boolean).join(" · ");
}

/** A resposta da §5.3. `assinadas`: caminho → URL de leitura; uma mídia sem URL é erro (nunca dado vazio). */
export function montarResposta(b: LeituraDaBase, assinadas: Assinadas): RespostaDaVistoria {
  const midia = (m: MidiaDaBase): MidiaNaResposta => {
    const a = assinadas.get(m.caminho);
    if (!a) throw new Error("montarResposta: mídia sem URL de leitura");
    return {
      id: m.id,
      tipo: m.tipo,
      origem: ORIGEM_DA_MIDIA,
      ...(m.tipo === "video" ? { som: false as const } : {}),
      finalidade: m.finalidade,
      comodoId: m.comodoId,
      itemId: m.itemId,
      vaga: m.vaga,
      autor: m.autor,
      tiradaEm: m.tiradaEm,
      recebidaEm: m.recebidaEm,
      dentroDoRaio: m.dentroDoRaio,
      precisaoM: m.precisaoM,
      duracaoS: m.duracaoS,
      url: a.url,
      urlExpiraEm: a.expiraEm,
    };
  };
  const capa = b.capaRef ?? "";
  const comodos: ComodoNaResposta[] = b.comodos.map((c) => {
    const midias = b.midias.filter((m) => m.comodoId === c.id);
    const vagas = c.vagas.map((nome) => {
      const daVaga = midias.filter((m) => m.finalidade === "captura" && m.vaga === nome);
      return { nome, midiaId: daVaga.length ? daVaga[daVaga.length - 1].id : null };
    });
    const marcas: ComodoNaResposta["marcas"] = {};
    for (const i of c.itens) {
      const m = b.marcas[i.id];
      if (m) marcas[i.id] = { modo: m.modo, estado: m.estado, ...(m.nota ? { nota: m.nota } : {}) };
    }
    return {
      id: c.id,
      nome: c.nome,
      minutos: c.minutos,
      em: c.em,
      foto: { ref: c.fotoRef ?? capa },
      itens: c.itens.map((i) => ({
        id: i.id,
        nome: i.nome,
        ...(i.modo ? { modo: i.modo } : {}),
        ...(i.como ? { como: i.como } : {}),
        incluidoNaLeitura: i.incluidoNaLeitura,
      })),
      // f2-servidor.5: um cômodo marcado não vistoriado está feito na captura (o envio aceita-o, §56).
      capturado: c.naoVistoriado !== null || (vagas.every((v) => v.midiaId) && c.itens.every((i) => b.marcas[i.id])),
      marcas,
      vagas,
      midias: midias.map(midia),
      naoVistoriado: c.naoVistoriado ? { motivo: c.naoVistoriado.motivo } : null,
    };
  });
  const capturaEhMorador = b.momento === "entrada";
  const total = comodos.reduce((s, c) => s + c.vagas.length, 0);
  const feitas = comodos.reduce((s, c) => s + c.vagas.filter((v) => v.midiaId).length, 0);
  return {
    id: b.id,
    versaoDoEstado: b.versaoDoEstado,
    papel: b.papel,
    aAgir: b.aAgir,
    fase: b.fase,
    momento: b.momento,
    imovel: {
      titulo: b.imovel.titulo ?? "",
      local: [b.imovel.area, b.imovel.cidade].map((x) => (x ?? "").trim()).filter(Boolean).join(", "),
      curto: imovelCurto(b.imovel.titulo, b.imovel.area, b.imovel.cidade),
    },
    capa: { ref: capa },
    contrato: {
      codigo: numeroPublicoContrato(b.contrato.id),
      entrada: diaMes(b.contrato.inicio),
      estadia: duracaoDaEstadia(b.contrato.inicio, b.contrato.fim),
    },
    // f2-servidor.4: todos os nomes pela fonte única do aceite (nomeCompleto); nunca um e-mail no lugar do nome.
    // §61 (C): «Morador ·», o termo da casa, sem presumir o género (a chave do campo continua moradora).
    moradora: { nome: pessoaNaResposta(b.morador.nome).nome ?? "", papel: `Morador · ${capturaEhMorador ? PAPEL_CAPTURA : PAPEL_CONFERENCIA}` },
    proprietario: { nome: pessoaNaResposta(b.proprietario.nome).nome ?? "", papel: `Proprietário · ${capturaEhMorador ? PAPEL_CONFERENCIA : PAPEL_CAPTURA}` },
    // f2-servidor.4 (F): pessoas segue as contas (na saída, a captura é do dono); os textos dos papéis seguem o momento.
    // f2-servidor.7 (§70): e o papel de cada parte, que a base lê das contas (nunca do momento).
    pessoas: {
      captura: pessoaNaResposta(b.pessoas.captura.nome, b.pessoas.captura.papel),
      conferencia: pessoaNaResposta(b.pessoas.conferencia.nome, b.pessoas.conferencia.papel),
    },
    minutosPrevistos: b.minutosPrevistos,
    dentroDoRaio: b.dentroDoRaio,
    primeiroComodo: b.primeiroComodo,
    comodos,
    resumo: {
      fotos: { feitas, total },
      minutosQueFaltam: comodos.filter((c) => !c.capturado).reduce((s, c) => s + c.minutos, 0),
      videoSegundos: Math.round(b.midias.filter((m) => m.tipo === "video").reduce((s, m) => s + (m.duracaoS ?? 0), 0)),
    },
    enviadaEm: b.enviadaEm,
    prazoConferencia: null,
    // f2-servidor.3: a foto lida, só se estiver entre as mídias desta resposta; nunca outra no lugar.
    sugestoes: b.sugestoes.map((s) => ({
      id: s.id, comodoId: s.comodoId, itemId: s.itemId, item: s.item, leitura: s.leitura, status: s.status, correcao: s.correcao,
      midiaId: fotoDaSugestao(s, b.midias),
    })),
    // f2-servidor.4 (K): a hora da contestação só num item contestado.
    conferencia: Object.fromEntries(
      Object.entries(b.conferencia).map(([item, c]) => [item, { estado: c.estado, nota: c.nota, fotoMidiaId: c.fotoMidiaId, contestadoEm: contestadoEmDoItem(c) }]),
    ),
    // f2-servidor.6: a resposta por cômodo marcado; a hora da contestação só em contestado.
    conferenciaDosComodos: Object.fromEntries(
      Object.entries(b.conferenciaDosComodos ?? {}).map(([comodo, c]) => [
        comodo, { estado: c.estado, motivo: c.estado === "contestado" ? c.motivo : null, contestadoEm: contestadoEmDoItem({ estado: c.estado, nota: null, fotoMidiaId: null, contestadoEm: c.contestadoEm }) },
      ]),
    ),
    divergencias: b.divergencias.map((d) => ({
      id: d.id, itemId: d.itemId ?? null, comodoId: d.comodoId ?? null, etapa: d.etapa, tipo: d.tipo, pedido: d.pedido, paraMim: d.paraMim, estadoFinal: d.estadoFinal,
    })),
    registro: b.registro,
  };
}
