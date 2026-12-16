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

  D-1 (definições fechadas do coordenador, ordem do Gerente das 18:08 de 15/12 — as mesmas do #4815, numeros-de-confianca.ts):
  - estadia concluída = o contrato no estado 'concluido', e SÓ esse (os "encerrados" não contam);
  - meses = os dias das estadias concluídas ÷ 30, arredondado para baixo;
  - no arranque a frio (nenhuma estadia concluída) não aparece número nenhum, nem zero.
  EX-4 (decisão do coordenador, 18:14 de 15/12): "{n} estadias concluídas" aparece a partir de 1; os meses só aparecem
  quando floor(dias / 30) >= 1 (nunca "0 meses"); o detalhe ao toque mostra sempre "{d} dias em {e} estadias" — nos meses,
  ou, com os meses escondidos, nas estadias.

  Cada frase é UMA constante, usada em todo o lado (o cartão do dono, a página pública e o espelho leem daqui).
*/

/** D-1: o ÚNICO estado do contrato que conta como estadia concluída (o estado final da E1419). */
export const STATUS_DA_ESTADIA_CONCLUIDA = "concluido";

/** Os dias de um mês na métrica dos meses (a mesma conta de 30 dias dos blocos do contrato). */
export const DIAS_DO_MES = 30;

/** Os meses da métrica: os dias das estadias concluídas ÷ 30, arredondado para baixo. */
export function mesesDosDias(dias: number): number {
  return dias > 0 ? Math.floor(dias / DIAS_DO_MES) : 0;
}

// ── Os textos (fechados pelo coordenador, 15/12) ────────────────────────────────────────────────────────────────
export const textoEstadiasConcluidas = (n: number): string => (n === 1 ? "1 estadia concluída" : `${n} estadias concluídas`);
export const textoMesesMorados = (m: number): string => (m === 1 ? "1 mês morado pela Viva" : `${m} meses morados pela Viva`);
export const textoMesesAlugados = (m: number): string => (m === 1 ? "1 mês alugado pela Viva" : `${m} meses alugados pela Viva`);
/** Ao toque nos meses. O singular de "dia" e de "estadia" segue a regra das outras frases. */
export const textoDiasEmEstadias = (d: number, e: number): string => `${d} ${d === 1 ? "dia" : "dias"} em ${e} ${e === 1 ? "estadia" : "estadias"}`;
/** Os imóveis ativos (o texto do cartão do dono e da página pública). */
export const textoImoveisNaViva = (n: number): string => `${n} ${n === 1 ? "imóvel" : "imóveis"} na Viva`;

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

// ── Os selos ────────────────────────────────────────────────────────────────────────────────────────────────────
export const seloMembroDesde = (ano: number): string => `Membro desde ${ano}`;
export const SELO_TELEFONE_VERIFICADO = "Telefone verificado";
export const SELO_LINKEDIN_CONECTADO = "LinkedIn conectado";
export const SELO_DOCUMENTO_DO_IMOVEL = "Documento do imóvel conferido pela Viva";
export const SELO_DOCUMENTOS_APROVADOS = "Documentos aprovados";

/** Os números de um papel, lidos das fontes únicas. null = a leitura falhou ou não existe: o número não aparece. */
export interface FatosDoPapel {
  estadias: number | null;
  /** A soma dos dias das estadias concluídas (o período dos blocos, datasDaEstadia). */
  dias: number | null;
  /** As avaliações PUBLICADAS recebidas neste papel. */
  avaliacoes: { media: number; n: number } | null;
  /** Só o proprietário: a contagem da lista pública dos imóveis dele. */
  imoveisAtivos?: number | null;
}

/** O que prova cada selo e os números de cada papel. Tudo `false`/null quando a fonte não respondeu. */
export interface FatosDaReputacao {
  /** A data de entrada na Viva (ISO). */
  desde: string | null;
  telefoneVerificado: boolean;
  /** Há fornecedor de SMS (sem ele, nenhum telefone é verificado de verdade). */
  smsDisponivel: boolean;
  linkedinConectado: boolean;
  /** A chave do LinkedIn está ligada. */
  linkedinLigado: boolean;
  /** Um documento de imóvel APROVADO pela equipa (qualification_checklists, o vigente — documento/vigente.ts). */
  documentoDoImovelConferido: boolean;
  /**
   * Os documentos do morador revistos e aprovados pela Viva. Hoje NÃO existe revisão da Viva para eles (os documentos do
   * morador vão para o proprietário, sem estado de revisão): a fonte não existe e o selo não aparece.
   */
  documentosAprovados: boolean;
  morador: FatosDoPapel;
  /** null: a conta não tem papel de proprietário. */
  proprietario: FatosDoPapel | null;
}

export interface NumeroDaReputacao {
  id: "estadias" | "meses" | "imoveis";
  texto: string;
  /** Ao toque: "{d} dias em {e} estadias" — nos meses, ou nas estadias quando os meses se escondem (EX-4). */
  detalhe?: string;
}

export interface ReputacaoDoModo {
  modo: ModoDaReputacao;
  etiqueta: string;
  numeros: NumeroDaReputacao[];
  /** As avaliações recebidas neste papel; null = sem estadias concluídas ou sem avaliação (a linha não aparece). */
  avaliacoes: { media: number; n: number } | null;
  selos: string[];
}

function anoDe(iso: string | null): number | null {
  if (!iso) return null;
  const t = Date.parse(iso);
  return Number.isNaN(t) ? null : new Date(t).getUTCFullYear();
}

/** Os selos verdadeiros do modo: só os que a fonte prova. "Identidade verificada" nunca. */
export function selosDoModo(modo: ModoDaReputacao, f: FatosDaReputacao): string[] {
  const s: string[] = [];
  const ano = anoDe(f.desde);
  if (ano) s.push(seloMembroDesde(ano));
  if (f.telefoneVerificado && f.smsDisponivel) s.push(SELO_TELEFONE_VERIFICADO);
  if (f.linkedinConectado && f.linkedinLigado) s.push(SELO_LINKEDIN_CONECTADO);
  if (modo === "proprietario" && f.documentoDoImovelConferido) s.push(SELO_DOCUMENTO_DO_IMOVEL);
  if (modo === "morador" && f.documentosAprovados) s.push(SELO_DOCUMENTOS_APROVADOS);
  return s;
}

/**
 * A reputação do modo ativo. Sem estadias concluídas (ou sem a leitura delas), NENHUM número aparece — nem as avaliações
 * nem os imóveis, e nunca um zero (o arranque a frio). Os meses (D-1: os dias ÷ 30, para baixo) só aparecem com 1 ou mais
 * (EX-4); o detalhe "{d} dias em {e} estadias" vai sempre ao toque: nos meses, ou nas estadias quando os meses se escondem.
 * O avaliador não tem números de reputação: só "Membro desde" e os selos verdadeiros.
 */
export function reputacaoDoModo(modo: ModoDaReputacao, f: FatosDaReputacao): ReputacaoDoModo {
  const base = { modo, etiqueta: ETIQUETA_DO_MODO[modo], selos: selosDoModo(modo, f) };
  const papel = modo === "morador" ? f.morador : modo === "proprietario" ? f.proprietario : null;
  if (!papel || !papel.estadias || papel.estadias < 1) return { ...base, numeros: [], avaliacoes: null };
  const estadias: NumeroDaReputacao = { id: "estadias", texto: textoEstadiasConcluidas(papel.estadias) };
  const numeros: NumeroDaReputacao[] = [estadias];
  if (papel.dias != null) {
    const detalhe = textoDiasEmEstadias(papel.dias, papel.estadias);
    const meses = mesesDosDias(papel.dias);
    if (meses >= 1) numeros.push({ id: "meses", texto: modo === "morador" ? textoMesesMorados(meses) : textoMesesAlugados(meses), detalhe });
    else estadias.detalhe = detalhe;
  }
  if (modo === "proprietario" && papel.imoveisAtivos != null && papel.imoveisAtivos > 0) numeros.push({ id: "imoveis", texto: textoImoveisNaViva(papel.imoveisAtivos) });
  const avaliacoes = papel.avaliacoes && papel.avaliacoes.n > 0 ? papel.avaliacoes : null;
  return { ...base, numeros, avaliacoes };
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
