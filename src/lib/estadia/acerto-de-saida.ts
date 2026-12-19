/*
  Check-in, tela 6 (Acerto de saída) — o que a tela mostra, a partir do que está gravado. PURO.
  A leitura vive em src/lib/data/acerto-dados.ts; a conta é a da casa (contaDaCaucaoNosItens / valorDevidoNosItens), o
  estado da devolução é o de caucao_acertos (rotuloDoAcerto), o termo é o documento termo_devolucao_caucao emitido.
  Onde o mockup diz uma coisa que não está gravada, a tela diz o que está gravado (ver a PR, Dúvidas):
  - "Confirmada pelo Paulo": quem confirma a devolução é o morador, o silêncio de 5 dias ou a Central, nunca o dono;
  - "O valor volta ao meio de pagamento da caução": o dono devolve direto ao morador pelo meio que escolhe; a Viva só
    registra e nunca movimenta o dinheiro.
  Prova: acerto-de-saida.test.ts (travas 1 a 6).
*/
import { numeroPublicoContrato } from "../contrato-ref.ts";
import { hrefAvaliarEstadia } from "../avaliacoes.ts";
import { rotuloDoAcerto } from "../caucao/devolucao-maquina.ts";
import { totalConfirmado, STATUS_CONFIRMADOS } from "../caucao/devolucao-nos-itens.ts";
import { estadoConferencia, regimeDaConferencia, type ParteConferencia, type RespostaConferencia } from "../conferencia.ts";
import { contadorDaConferencia, type RespostaGravada } from "./conferencia-item-a-item.ts";

export type VistoriaDaSaida = "aceita" | "contestada" | "em_curso" | "sem_vistoria";

export interface ItemDoAcerto {
  descricao: string | null;
  comodo: string;
  valor: number;
  status: string;
  /** As duas fotos (entrada e saída) gravadas no item. */
  comFotos: boolean;
}

export interface AcertoGravado {
  status: string;
  via: string | null;
  valorDevolvido: number;
}

export interface EntradaAcerto {
  contratoId: string;
  papel: "dono" | "morador";
  duracaoMeses: number | null;
  /** AAAA-MM-DD, no calendário de Brasília. */
  encerradaEm: string | null;
  vistoriaSaida: VistoriaDaSaida;
  /** Null: não há conta gravada (sem a chave dos prazos, nenhum acerto registado ainda; ver contaDaMaquinaE1248). */
  conta: { caucao: number; valorDevido: number | null; itens: ItemDoAcerto[] } | null;
  /** Pela ordem em que foram registados. */
  acertos: AcertoGravado[];
  /** O documento termo_devolucao_caucao emitido (não anulado), se houver. */
  termoId: string | null;
}

export const TEXTOS_ACERTO = {
  titulo: "Acerto de saída",
  conta: "A conta da caução",
  caucao: "Caução da estadia",
  nota: "Com as fotos de entrada e de saída, na vistoria. Sem foto, não há desconto.",
  total: "Total a devolver",
  emApuracao: "Em apuração",
  semConta: "A conta da caução deste contrato não está disponível nesta tela.",
  devolucao: "Devolução",
  semRegisto: "O proprietário ainda não registrou a devolução.",
  quemDevolve: "O proprietário devolve direto ao morador; a Viva só registra.",
  termo: "Termo de devolução",
  termoEmitido: "O documento da devolução da caução, com as chaves registadas. Fica guardado nos documentos do contrato.",
  termoPorEmitir: "O termo de devolução sai quando a devolução for confirmada. Fica guardado nos documentos do contrato.",
  verTermo: "Ver o termo (PDF) ›",
  avaliar: "Avaliar a estadia",
  rodapePorConfirmar: "Estadia encerrada · Devolução da caução por confirmar",
} as const;

const SELO: Record<VistoriaDaSaida, string | null> = {
  aceita: "Vistoria de saída aceita pelos dois lados",
  contestada: "Vistoria de saída com item contestado",
  em_curso: "Vistoria de saída em curso",
  sem_vistoria: null,
};

/**
 * O estado da vistoria de saída, pelo regime em que ela nasceu. Item a item: aceita só com todos os itens de quem captura
 * respondidos e nenhum contestado. Opção B: aceita só com as duas partes confirmadas (estadoConferencia).
 */
export function estadoDaVistoriaDeSaida(
  c: { regime?: string | null; itens: readonly { id: string; parte: ParteConferencia }[]; respostasItem: readonly RespostaGravada[]; respostas: readonly RespostaConferencia[] } | null,
): VistoriaDaSaida {
  if (!c) return "sem_vistoria";
  if (regimeDaConferencia(c) === "item_a_item") {
    const k = contadorDaConferencia("saida", c.itens, c.respostasItem);
    if (k.contestados > 0) return "contestada";
    return k.total > 0 && k.porConferir === 0 ? "aceita" : "em_curso";
  }
  const estado = estadoConferencia([...c.respostas]);
  return estado === "confirmada" ? "aceita" : estado === "contestada" ? "contestada" : "em_curso";
}

/**
 * §39(3): a conta da tela 6 na máquina da E1248 (sem a chave dos prazos) — a do último acerto registado: a caução gravada
 * nele, os descontos apontados aos itens da vistoria de saída (caucao_acerto_itens, 0423) e o total a devolver, que é o
 * valor que o dono registou. Com o acerto contestado, os itens levam a marca e o total fica "Em apuração". Sem acerto,
 * não há conta.
 */
export function contaDaMaquinaE1248(
  ultimo: { status: string; caucaoTotal: number; valorDevolvido: number } | null,
  itens: readonly { comodo: string; descricao: string; valor: number; temFoto: boolean }[],
): EntradaAcerto["conta"] {
  if (!ultimo) return null;
  const contestado = ultimo.status === "desconto_contestado";
  return {
    caucao: ultimo.caucaoTotal,
    valorDevido: contestado ? null : ultimo.valorDevolvido,
    itens: itens.map((i) => ({ descricao: i.descricao, comodo: i.comodo, valor: i.valor, status: contestado ? "contestado" : "aceito", comFotos: i.temFoto })),
  };
}

/** "R$ 4.100" (inteiro, como no mockup) ou "R$ 350,50". */
export function reais(valor: number): string {
  const v = Number(valor);
  const casas = Number.isInteger(v) ? 0 : 2;
  return `R$ ${v.toLocaleString("pt-BR", { minimumFractionDigits: casas, maximumFractionDigits: casas })}`;
}

const ddmm = (dia: string) => `${dia.slice(8, 10)}/${dia.slice(5, 7)}`;
const maiuscula = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

function contexto(e: EntradaAcerto): string {
  const meses = e.duracaoMeses ? `Estadia de ${e.duracaoMeses} ${e.duracaoMeses === 1 ? "mês" : "meses"}` : null;
  const fim = e.encerradaEm ? `encerrada em ${ddmm(e.encerradaEm)}` : null;
  const estadia = meses && fim ? `${meses}, ${fim}` : meses ?? (fim ? `Estadia ${fim}` : null);
  return [`Contrato ${numeroPublicoContrato(e.contratoId)}`, estadia].filter(Boolean).join(" · ");
}

function textoDaDevolucao(acertos: readonly AcertoGravado[]): string {
  const ultimo = acertos[acertos.length - 1];
  if (!ultimo) return `${TEXTOS_ACERTO.semRegisto} ${TEXTOS_ACERTO.quemDevolve}`;
  const rotulo = rotuloDoAcerto({ status: ultimo.status, via: ultimo.via });
  const confirmado = (STATUS_CONFIRMADOS as readonly string[]).includes(ultimo.status);
  const frase = confirmado ? maiuscula(rotulo) : ultimo.status === "aguardando_confirmacao" ? `Registrada pelo proprietário: ${rotulo}` : `Devolução ${rotulo}`;
  return `${frase}. ${TEXTOS_ACERTO.quemDevolve}`;
}

export function vistaDoAcerto(e: EntradaAcerto) {
  const confirmado = totalConfirmado(e.acertos.map((a) => ({ id: "", status: a.status, valor_devolvido: a.valorDevolvido })));
  const houveConfirmacao = e.acertos.some((a) => (STATUS_CONFIRMADOS as readonly string[]).includes(a.status));
  const conta = e.conta
    ? {
        linhas: [{ rotulo: TEXTOS_ACERTO.caucao, valor: reais(e.conta.caucao) }],
        descontos: e.conta.itens
          .filter((i) => i.status !== "retirado" && i.comFotos)
          .map((i) => ({ rotulo: i.descricao?.trim() || i.comodo, valor: `− ${reais(i.valor)}${i.status === "contestado" ? " · contestado" : ""}` })),
        nota: TEXTOS_ACERTO.nota,
        total: { rotulo: TEXTOS_ACERTO.total, valor: e.conta.valorDevido == null ? TEXTOS_ACERTO.emApuracao : reais(e.conta.valorDevido) },
      }
    : null;
  return {
    titulo: TEXTOS_ACERTO.titulo,
    contexto: contexto(e),
    selo: SELO[e.vistoriaSaida],
    conta,
    devolucao: { titulo: TEXTOS_ACERTO.devolucao, texto: textoDaDevolucao(e.acertos) },
    termo: {
      titulo: TEXTOS_ACERTO.termo,
      texto: e.termoId ? TEXTOS_ACERTO.termoEmitido : TEXTOS_ACERTO.termoPorEmitir,
      link: e.termoId ? { rotulo: TEXTOS_ACERTO.verTermo, href: `/api/documentos/${e.termoId}` } : null,
    },
    avaliar: { rotulo: TEXTOS_ACERTO.avaliar, href: hrefAvaliarEstadia(e.contratoId, e.papel) },
    rodape: houveConfirmacao ? `Estadia encerrada · Caução devolvida: ${reais(confirmado)}` : TEXTOS_ACERTO.rodapePorConfirmar,
  };
}

export type VistaDoAcerto = ReturnType<typeof vistaDoAcerto>;
