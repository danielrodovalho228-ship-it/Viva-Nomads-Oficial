/*
  E1487, emenda variante A — o trio (ordem do Gerente de 15/12; decisão do coordenador na confirmação da consulta do Airbnb;
  textos fechados pelo coordenador a 15/12). PURO (node --test).

  1. A reputação segue o modo ativo: o espelho "Como os outros veem você" mostra os números e os selos do papel ativo
     (morador: estadias concluídas, meses morados, avaliações recebidas; proprietário: estadias concluídas, meses alugados,
     avaliações recebidas, imóveis ativos), sempre das fontes únicas que já existem (lib/data/reputacao-do-modo.ts diz qual).
  2. A etiqueta informativa do modo ativo no Perfil ("Perfil · Morador" / "Perfil · Proprietário" / "Perfil · Avaliador").
  3. A nota do ponto de atenção no papel inativo, dentro do seletor do menu (os números são os do sino).

  Cercas do coordenador:
  - sem estadias concluídas, os números não aparecem, nem como zero (só "Membro desde" e os selos verdadeiros);
  - "Identidade verificada" não entra em lado nenhum (só depois do CNPJ);
  - os selos de hoje: "Membro desde", "Telefone verificado" (com fornecedor de SMS), "LinkedIn conectado" (com a chave
    ligada), "Documento do imóvel conferido pela Viva" (proprietário) e "Documentos aprovados" (morador, só com os
    documentos revistos pela Viva). Selo sem a fonte que o prova não aparece.
  - A métrica é MESES: os dias das estadias concluídas ÷ 30, arredondado para baixo.

  FU-1/FU-2 (decisão do coordenador, 16/12 — "uma fonte só para os números de confiança"): os números (há ou não
  estadias concluídas, a soma dos dias e dos meses) e TODOS os seus textos, incluindo a regra EX-4 (os meses a zero não
  aparecem) e o detalhe "{d} dias em {e} estadias" nas duas peças (Dúvida 12), vêm de lib/perfil/numeros-de-confianca.ts
  (numerosVisiveis, textoNota) e da leitura do servidor lib/data/confianca-do-perfil.ts (numerosDeConfianca). Este
  ficheiro não tem regra própria dos dias nem texto nenhum dos números: só escolhe o papel do modo ativo.
  As frases deste ficheiro são só as do modo (a etiqueta e as notas do ponto de atenção).
*/
import { numerosDoPapel, type NumeroVisivel, type NumerosDeConfianca, type NumerosDoAvaliador, type NumerosDoPapel } from "./numeros-de-confianca.ts";

export type ModoDaReputacao = "morador" | "proprietario" | "parceiro";

/** A etiqueta do modo ativo no Perfil (só informativa: a troca fica no menu). */
export const ETIQUETA_DO_MODO: Record<ModoDaReputacao, string> = {
  morador: "Perfil · Morador",
  proprietario: "Perfil · Proprietário",
  parceiro: "Perfil · Avaliador",
};

/** A nota do ponto de atenção no papel inativo (os números leem a mesma fonte do sino). */
export const notaCandidaturas = (n: number): string =>
  n === 1 ? "1 candidatura aguardando no modo Proprietário" : `${n} candidaturas aguardando no modo Proprietário`;
export const notaMensagens = (n: number): string => (n === 1 ? "1 mensagem nova no modo Morador" : `${n} mensagens novas no modo Morador`);

/** Os números de um papel, lidos da fonte única. null = a leitura falhou: o número não aparece. */
export interface FatosDoPapel {
  /** As estadias concluídas e a soma dos dias, de numerosDeConfianca (lib/data/confianca-do-perfil.ts). */
  numeros: NumerosDeConfianca | null;
  /** As avaliações PUBLICADAS recebidas neste papel. */
  avaliacoes: { media: number; n: number } | null;
  /** Só o proprietário: a contagem da lista pública dos imóveis dele. */
  imoveisAtivos?: number | null;
}

/** Os números de cada papel. */
export interface FatosDaReputacao {
  morador: FatosDoPapel;
  /** null: a conta não tem papel de proprietário. */
  proprietario: FatosDoPapel | null;
  /**
   * Os números do avaliador (decisão do coordenador, 16/12), de numerosDoAvaliador (lib/data/confianca-do-perfil.ts).
   * null/ausente = a leitura falhou: nada aparece.
   */
  avaliador?: NumerosDoAvaliador | null;
}

export interface NumeroDaReputacao {
  id: NumeroVisivel["chave"];
  /** O texto da fonte única (numerosDoPapel). */
  texto: string;
  /** Ao toque, o da fonte única: "{d} dias em {e} estadias", nas estadias e nos meses (Dúvida 12). */
  detalhe?: string;
}

export interface ReputacaoDoModo {
  modo: ModoDaReputacao;
  etiqueta: string;
  /** A lista única do cartão "Seu perfil público" (DP-1, opção A): os números do papel do modo ativo. */
  numeros: NumeroDaReputacao[];
  /**
   * Nada para contar neste papel: a frase fechada do arranque a frio DESTE papel (ARRANQUE_A_FRIO_DO_PAPEL, de
   * numerosDoPapel); com números, ou com a leitura falhada, null.
   */
  arranque: string | null;
}

/**
 * A reputação do modo ativo, da fonte única (DP-1, opção A — decisão do coordenador, 16/12): o cartão "Seu perfil
 * público" mostra UMA lista, a do papel do modo ativo (numerosDoPapel de numeros-de-confianca.ts, com os seus textos,
 * a regra EX-4, o singular, as avaliações recebidas nesse papel e o arranque a frio). O modo Avaliador mostra os números
 * do avaliador (decisão do coordenador, 16/12), da mesma função.
 */
export function reputacaoDoModo(modo: ModoDaReputacao, f: FatosDaReputacao): ReputacaoDoModo {
  const base = { modo, etiqueta: ETIQUETA_DO_MODO[modo] };
  let r: NumerosDoPapel;
  if (modo === "parceiro") r = numerosDoPapel({ papel: "avaliador", avaliador: f.avaliador });
  else {
    const papel = modo === "morador" ? f.morador : f.proprietario;
    if (!papel) return { ...base, numeros: [], arranque: null };
    r = numerosDoPapel({ numeros: papel.numeros, papel: modo, reputacao: papel.avaliacoes, imoveisAtivos: modo === "proprietario" ? papel.imoveisAtivos : null });
  }
  if (r.estado === "arranque") return { ...base, numeros: [], arranque: r.frase };
  if (r.estado === "sem-leitura") return { ...base, numeros: [], arranque: null };
  const numeros: NumeroDaReputacao[] = r.numeros.map((n) => ({ id: n.chave, texto: n.texto, ...(n.detalhe ? { detalhe: n.detalhe } : {}) }));
  return { ...base, numeros, arranque: null };
}

// ── O ponto de atenção (o seletor do menu) ──────────────────────────────────────────────────────────────────────

/** O evento do aviso de candidatura recebida pelo dono (matriz-notificacoes: só o papel proprietário). */
export const EVENTO_CANDIDATURA = "candidatura_nova";
/** O evento do aviso de mensagem nova (o ref_id é a conversa). */
export const EVENTO_MENSAGEM = "new_message";

/** O que aguarda em cada papel, contado dos avisos NÃO LIDOS e não resolvidos (a mesma leitura do número do sino). */
export interface AguardandoPorPapel {
  /** Candidaturas recebidas, no modo Proprietário. */
  candidaturas: number;
  /** Mensagens novas nas conversas em que a pessoa é a moradora, no modo Morador. */
  mensagensMorador: number;
}

export const NADA_AGUARDANDO: AguardandoPorPapel = { candidaturas: 0, mensagensMorador: 0 };

/**
 * Conta o que aguarda a partir dos avisos não lidos e não resolvidos do sino. `papelDaConversa` dá o papel da pessoa em
 * cada conversa (mensagens-filtros.ts, papelDaConversa); a mensagem cuja conversa não se leu não conta (nunca um número
 * que o sino não tem).
 */
export function aguardandoDosAvisos(
  avisos: readonly { evento: string; ref_id?: string | null; lido_em?: string | null; resolvido_em?: string | null }[],
  papelDaConversa: ReadonlyMap<string, string>,
): AguardandoPorPapel {
  let candidaturas = 0;
  let mensagensMorador = 0;
  for (const a of avisos) {
    if (a.lido_em || a.resolvido_em) continue;
    if (a.evento === EVENTO_CANDIDATURA) candidaturas++;
    else if (a.evento === EVENTO_MENSAGEM && a.ref_id && papelDaConversa.get(a.ref_id) === "inquilino") mensagensMorador++;
  }
  return { candidaturas, mensagensMorador };
}

/** A nota do papel inativo no seletor: candidaturas no Proprietário, mensagens no Morador; nada aguardando, nenhuma. */
export function notaDoPapelInativo(papel: ModoDaReputacao, a: AguardandoPorPapel | null | undefined): string | null {
  if (!a) return null;
  if (papel === "proprietario" && a.candidaturas > 0) return notaCandidaturas(a.candidaturas);
  if (papel === "morador" && a.mensagensMorador > 0) return notaMensagens(a.mensagensMorador);
  return null;
}
