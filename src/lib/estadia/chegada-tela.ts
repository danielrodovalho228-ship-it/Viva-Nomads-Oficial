/*
  §29, fatia 1 (antes da entrada e instruções) — a tela "A sua chegada" (mockup checkin-checkout-completo, tela 1, e
  fluxo-estadia-completo, passo 9; ramo `mockups`, commit 65c75e6b9). PURO.
  A tela junta, só para o morador, o que já existe espalhado na página da estadia: o endereço exato com Waze e Google
  Maps (só com as duas assinaturas, Prompt 61-A), o "Como entrar" das instruções (7 dias antes, a regra das instruções)
  e o "Ao chegar" com a vistoria de entrada (a mesma regra do bloco da estadia, aoChegar). Nada novo se calcula aqui.
  Regras decididas que ganham ao mockup:
   - "depois do aceite" → depois das duas assinaturas (o endereço exato);
   - "O código chega aqui no dia da entrada e muda a cada estadia" não se copia: o texto é o que o proprietário escreve,
     e as instruções saem 7 dias antes;
   - a hora escreve-se como no resto da estadia ("a partir das 14:00");
   - os textos em português do Brasil ("registra", não "regista").
  Atrás da chave NEXT_PUBLIC_ESTADIA_SEQUENCIA (flags.ts, estadiaSequenciaAtiva) até o Daniel ver na prévia.
  Os textos novos são PROPOSTA DE TEXTO ao coordenador.
*/
import { JANELA_ENTRADA_HORAS } from "../conferencia.ts";
import { HREF_ESTADIA, ddmm, type PapelEstadia } from "./estadia.ts";
import { TEXTO_ENDERECO_EXATO } from "../visitas/endereco-visita.ts";
import { aoChegar, botoesDeNavegacao, ROTULO_IR_CONFERENCIA, TITULO_AO_CHEGAR, type BotaoNavegacao } from "./chegada.ts";

export const HREF_CHEGADA = (contratoId: string): string => `${HREF_ESTADIA(contratoId)}/chegada`;

/** A 1.ª frase da A21 (o contrato assinado pelas duas partes); a da visita presencial não se aplica a quem já tem contrato. */
const PRIMEIRA_FRASE_A21 = TEXTO_ENDERECO_EXATO.slice(0, TEXTO_ENDERECO_EXATO.indexOf(".") + 1);

export const TEXTOS_CHEGADA = {
  titulo: "A sua chegada",
  endereco: "Endereço completo",
  // O mockup diz "depois do aceite"; vale a frase única A21 (a 1.ª frase, a das duas assinaturas) e a 2.ª do mockup.
  notaEndereco: `${PRIMEIRA_FRASE_A21} Antes, a página do anúncio mostra só a zona.`,
  comoEntrar: "Como entrar",
  semInstrucoes: "O proprietário ainda não publicou as instruções.",
  aoChegarAntes: "Faça a ",
  aoChegarForte: `vistoria de entrada em até ${JANELA_ENTRADA_HORAS} horas`,
  aoChegarDepois: ". É ela que registra como o imóvel estava quando você entrou.",
  // PROPOSTA DE TEXTO: a tela antes das duas assinaturas.
  fechada: "A sua chegada abre quando o contrato estiver assinado pelas duas partes.",
  verChegada: "Ver a sua chegada",
} as const;

const HORA = /^([01]\d|2[0-3]):[0-5]\d$/;

export interface EntradaChegada {
  contratoId: string;
  papel: PapelEstadia;
  status: string;
  assinadoPorAmbos: boolean;
  imovelTitulo: string;
  /** A primeira entrada (AAAA-MM-DD). */
  inicio: string | null;
  /** A hora de entrada que o morador pode ver (a das instruções do contrato), "HH:MM". */
  horaEntrada: string | null;
  /** O endereço exato da leitura do local: só existe com as duas assinaturas. */
  endereco: { texto: string; mapa: string } | null;
  instrucoes: { liberadas: boolean; texto: string; comoEntrar: string | null };
  prazoEntradaEm: string | null;
}

interface Comum {
  titulo: string;
  contexto: string;
  voltarHref: string;
}

export type VistaChegada =
  | (Comum & {
      estado: "aberta";
      endereco: { titulo: string; texto: string; nota: string; botoes: BotaoNavegacao[] } | null;
      comoEntrar: { titulo: string; texto: string };
      aoChegar: { titulo: string; antes: string; forte: string; depois: string } | null;
      cta: { rotulo: string; href: string } | null;
    })
  | (Comum & { estado: "fechada"; texto: string });

function contextoDaChegada(e: EntradaChegada): string {
  if (!e.inicio) return e.imovelTitulo;
  const h = (e.horaEntrada ?? "").trim();
  return `${e.imovelTitulo} · Entrada em ${ddmm(e.inicio)}${HORA.test(h) ? `, a partir das ${h}` : ""}`;
}

/** A vista da tela. O proprietário não tem vista (null): a página leva-o à estadia. */
export function vistaDaChegada(e: EntradaChegada, agora: Date): VistaChegada | null {
  if (e.papel !== "inquilino") return null;
  const comum: Comum = { titulo: TEXTOS_CHEGADA.titulo, contexto: contextoDaChegada(e), voltarHref: HREF_ESTADIA(e.contratoId) };
  if (!e.assinadoPorAmbos) return { ...comum, estado: "fechada", texto: TEXTOS_CHEGADA.fechada };

  const doDono = e.instrucoes.liberadas ? (e.instrucoes.comoEntrar ?? "").trim() : "";
  const daRegra = e.instrucoes.liberadas ? "" : e.instrucoes.texto.trim();
  const bloco = aoChegar({ papel: e.papel, assinadoPorAmbos: e.assinadoPorAmbos, status: e.status, contratoId: e.contratoId, prazoEntradaEm: e.prazoEntradaEm }, agora);

  return {
    ...comum,
    estado: "aberta",
    endereco: e.endereco
      ? { titulo: TEXTOS_CHEGADA.endereco, texto: e.endereco.texto, nota: TEXTOS_CHEGADA.notaEndereco, botoes: botoesDeNavegacao(e.endereco.mapa) }
      : null,
    comoEntrar: { titulo: TEXTOS_CHEGADA.comoEntrar, texto: doDono || daRegra || TEXTOS_CHEGADA.semInstrucoes },
    aoChegar: bloco ? { titulo: TITULO_AO_CHEGAR, antes: TEXTOS_CHEGADA.aoChegarAntes, forte: TEXTOS_CHEGADA.aoChegarForte, depois: TEXTOS_CHEGADA.aoChegarDepois } : null,
    cta: bloco ? { rotulo: ROTULO_IR_CONFERENCIA, href: bloco.href } : null,
  };
}

/** A ligação da página da estadia para a tela: só com a chave, para o morador, com as duas assinaturas. */
export function hrefDaChegada(p: { contratoId: string; papel: PapelEstadia; assinadoPorAmbos: boolean }, ligada: boolean): string | null {
  if (!ligada || p.papel !== "inquilino" || !p.assinadoPorAmbos) return null;
  return HREF_CHEGADA(p.contratoId);
}
