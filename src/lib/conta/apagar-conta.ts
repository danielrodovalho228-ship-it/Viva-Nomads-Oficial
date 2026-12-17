/*
  E1349 (ORDEM-DUET-1986; resposta-coordenador-05-12-apagar-conta.md) — apagar a conta pela própria pessoa: o fluxo do
  servidor, sem banco (testável com node --test). O banco, o Auth, o e-mail e o Storage entram por `DepsApagar`; quem liga
  é src/lib/data/apagar-conta-actions.ts.

  A ordem (§3, D8, D11; ORDEM-DUET-1992): a palavra APAGAR → a sessão → o código novo (conferido para o e-mail DA SESSÃO,
  e tem de ser da mesma pessoa) → a conta da equipe recusa → as pendências (§2) impedem → o banco apaga numa transação
  (apagar_conta, que grava em contas_apagadas a lista dos arquivos por remover) → o e-mail final sai (só da primeira
  vez) → os arquivos saem do Storage e a lista fica só com o que falhou → o acesso acaba (soft delete do Auth, o e-mail
  sai do perfil).
  Só o banco é uma transação. Uma falha nele para tudo ("Nada foi apagado"). Depois dele, cada passo é idempotente e
  retomável: qualquer falha responde MSG_FALTA_ETAPA e a repetição (a sessão ainda vive) conclui o que falta — o
  apagar_conta de uma conta já apagada devolve a lista dos arquivos pendentes. Os textos novos são PROPOSTA DE TEXTO.
*/

import { plural } from "../plural.ts";
import { TAMANHO_CODIGO } from "../seguranca/codigo-acesso.ts";
import { motivoValido, type CodigoMotivo } from "./motivo-apagar.ts";

export const PALAVRA_CONFIRMACAO = "APAGAR";

/** Os prazos de guarda (§4). Constantes — a confirmar pela Dra. Beatriz. */
export const PRAZOS = { anosDepoisDoContrato: 5, mesesDosAcessos: 6 } as const;
// Prazo real dos backups do Supabase de produção (linha da Code 2, 16/12): as cópias apagadas somem dos backups em até
// este número de dias. A Ajuda lê daqui; se o prazo dos backups mudar, muda esta constante, não a frase.
export const DIAS_DOS_BACKUPS = 90;

// PROPOSTA DE TEXTO (E1349 §2).
export const MSG_PENDENCIAS = "Ainda não é possível apagar sua conta: há coisas em andamento que precisam ser fechadas antes.";
// PROPOSTA DE TEXTO (E1349 §1).
export const MSG_CONTA_DA_EQUIPE =
  "Esta é uma conta da equipe da Viva Nomads e não pode ser apagada por aqui. Quem remove contas da equipe é o Daniel.";
// PROPOSTA DE TEXTO (E1349 §1).
export const MSG_PALAVRA = `Para confirmar, escreva ${PALAVRA_CONFIRMACAO} em letras maiúsculas.`;
// PROPOSTA DE TEXTO (E1349 §1).
export const MSG_CODIGO_INVALIDO = "Este código não vale: está errado, venceu ou foi trocado por um mais novo. Peça outro código e use o último que chegou.";
// PROPOSTA DE TEXTO (E1349 §1).
export const MSG_SEM_SESSAO = "Sua sessão terminou. Entre de novo para apagar a conta.";
// Só para falhas ANTES do banco (ORDEM-DUET-1992, correção 2).
export const MSG_FALHA = "Não foi possível apagar a conta agora. Nada foi apagado. Tente de novo daqui a pouco.";
// ORDEM-DUET-1992 (correção 2): qualquer falha DEPOIS do banco. Texto do coordenador.
export const MSG_FALTA_ETAPA = "Sua conta foi apagada, mas falta terminar uma etapa. Tente de novo daqui a pouco para concluir.";

// ORDEM-DUET-1997 (decisão 3, PROPOSTA DE TEXTO à letra): sem conexão não se sabe se o pedido chegou ao servidor,
// por isso nunca dizer "Nada foi apagado".
export const MSG_SEM_CONEXAO = "Sem conexão. Não deu para confirmar o estado da sua conta. Tente de novo quando a ligação voltar.";

export type TipoPendencia = "contrato" | "caucao" | "pagamento" | "encerramento" | "chamado";
export type Pendencia = { tipo: TipoPendencia; refId: string };
/** A22: os tipos de pendência que impedem a exclusão, na ordem da tela. */
export const TIPOS_PENDENCIA: readonly TipoPendencia[] = ["contrato", "caucao", "pagamento", "encerramento", "chamado"];
/** A22: o que impede a exclusão, para a página pública (os mesmos textos da lista do painel). */
export function textosQueImpedem(): string[] {
  return TIPOS_PENDENCIA.map((tipo) => itemDaPendencia({ tipo, refId: "" }).texto);
}
export type ItemPendencia = { texto: string; href: string };

/** O item da lista do que falta (§2), com o link para onde se fecha. PROPOSTA DE TEXTO. */
export function itemDaPendencia(p: Pendencia): ItemPendencia {
  switch (p.tipo) {
    case "contrato":
      return { texto: "Um contrato ativo, assinado ou à espera de assinatura", href: `/dashboard/contratos/${p.refId}` };
    case "caucao":
      return { texto: "Uma caução com devolução, parecer ou disputa em aberto", href: `/dashboard/contratos/${p.refId}` };
    case "pagamento":
      return { texto: "Uma taxa ou um pagamento pendente", href: `/dashboard/contratos/${p.refId}` };
    case "encerramento":
      return { texto: "Um pedido de encerramento de contrato aberto ou em condução", href: `/dashboard/contratos/${p.refId}` };
    case "chamado":
      return { texto: "Um chamado aberto com o atendimento", href: "/dashboard/conta/ajuda" };
  }
}

/** O que a tela mostra antes de confirmar (§1, §3), em linguagem simples. PROPOSTA DE TEXTO. */
export const LISTAS = {
  apaga: [
    "Seu perfil: foto, bio, cidade, frase da cidade, idiomas, telefone, local de trabalho, LinkedIn e empresa",
    "Favoritos, buscas salvas e os alertas delas, preferências de notificação",
    "Avisos e notificações do app",
    "Pedidos de moradia",
    "Rascunhos e anúncios sem contrato, com as fotos",
    "Documentos de identidade e de verificação que não estão ligados a um contrato",
    "Mensagens de conversas sem contrato",
  ],
  fica: [
    "Mensagens de conversas ligadas a um contrato ficam para a outra pessoa, com o autor \"Conta apagada\"",
    "Avaliações ficam, com o autor \"Conta apagada\"",
  ],
  guardado: [
    "Contratos, termos de encerramento e os outros documentos do registro",
    "Recibos e documentos fiscais",
    "Pagamentos e taxas registados",
    "Acertos e disputas de caução",
    "Laudos de avaliação emitidos",
    "Documentos ligados a um contrato",
    "CPF e CNPJ do perfil, que os documentos fiscais leem na hora de serem emitidos",
  ],
} as const;

/** A24: o que a lei obriga a guardar (fonte única: Privacidade §8, Ajuda, página de exclusão). */
export const GUARDADO_POR_LEI = ["contratos", "recibos", "documentos fiscais", "registros de pagamento", "o CPF ou CNPJ ligados a eles"] as const;
/** "a, b, c, d e e" — a lista numa frase. */
export function listaGuardadoPorLei(): string {
  const l = [...GUARDADO_POR_LEI];
  return l.length > 1 ? `${l.slice(0, -1).join(", ")} e ${l[l.length - 1]}` : l.join("");
}
/** A24: a frase da exclusão (texto fechado pelo coordenador, 16/12; revisão da Dra. Beatriz, item 80). */
export const TEXTO_EXCLUSAO_CONTA = `Você pode excluir a sua conta a qualquer momento. Apagamos os seus dados pessoais, exceto os que a lei nos obriga a guardar (${listaGuardadoPorLei()}). Esses ficam guardados pelo prazo legal e só são usados para cumprir essas obrigações.`;

/** O e-mail final (D8): sai ANTES de o e-mail ser removido; diz o que ficou guardado, porquê e por quanto tempo. PROPOSTA DE TEXTO. */
export function emailFinal(): { assunto: string; texto: string } {
  const anos = `${PRAZOS.anosDepoisDoContrato} anos`;
  const meses = `${PRAZOS.mesesDosAcessos} meses`;
  return {
    assunto: "Sua conta foi apagada",
    texto: [
      "Sua conta na Viva Nomads foi apagada, como você pediu.",
      "",
      "Apagamos seu perfil, os favoritos, as buscas salvas, os avisos, os pedidos de moradia, os anúncios sem contrato e as mensagens de conversas sem contrato.",
      "",
      `Por obrigação legal, guardamos com acesso só da equipe, por ${anos} depois do fim de cada contrato: os contratos e os documentos do registro, os recibos e documentos fiscais, os pagamentos e taxas registrados, os acertos e disputas de caução e o CPF e o CNPJ do perfil, que os documentos fiscais usam.`,
      `Os registros de acesso ficam ${meses}.`,
      "",
      "As mensagens de conversas ligadas a um contrato e as avaliações ficam para a outra pessoa, com o autor \"Conta apagada\".",
      "",
      "Se quiser voltar, pode criar uma conta nova com este e-mail. Ela começa vazia.",
    ].join("\n"),
  };
}

export type Arquivo = { bucket: string; path: string };
/** emailPendente: no caminho "já apagada", se o e-mail final ainda não saiu (ORDEM-DUET-1993, U11). */
export type ApagadoNoBanco = { arquivos: Arquivo[]; fotos: string[]; jaApagada?: boolean; emailPendente?: boolean };
export type Pendentes = { arquivos: Arquivo[]; fotos: string[] };
/** O que falta concluir depois do banco: os arquivos e, se não saiu, o e-mail final. */
export type Restante = Pendentes & { emailFinal: boolean };

/** O armazenamento, visto do servidor: cada remoção devolve null (saiu) ou a mensagem do erro. */
export interface ArmazenamentoDaConta {
  remover(bucket: string, caminhos: string[]): Promise<string | null>;
  removerFotos(urls: string[]): Promise<string | null>;
}

/**
 * ORDEM-DUET-1992 (correção 1): remove os arquivos e devolve só o que ficou por remover. Cada falha deixa uma linha de
 * diagnóstico (sem e-mail nem nome: o bucket, quantos e o erro). Remover o que já saiu não falha (idempotente).
 */
export async function removerPendentes(a: ArmazenamentoDaConta, r: Pendentes, diagnostico: (linha: string) => void): Promise<Pendentes> {
  const ficam: Pendentes = { arquivos: [], fotos: [] };
  const porBucket = new Map<string, string[]>();
  for (const x of r.arquivos) porBucket.set(x.bucket, [...(porBucket.get(x.bucket) ?? []), x.path]);
  for (const [bucket, caminhos] of porBucket) {
    const erro = await a.remover(bucket, caminhos).catch((e: unknown) => String((e as Error)?.message ?? e));
    if (erro) {
      ficam.arquivos.push(...caminhos.map((path) => ({ bucket, path })));
      diagnostico(`[E1349] apagar a conta: ${caminhos.length} ${plural(caminhos.length, "arquivo", "arquivos")} do bucket ${bucket} não saíram (${erro}); ficam na lista para a repetição`);
    }
  }
  if (r.fotos.length) {
    const erro = await a.removerFotos(r.fotos).catch((e: unknown) => String((e as Error)?.message ?? e));
    if (erro) {
      ficam.fotos.push(...r.fotos);
      diagnostico(`[E1349] apagar a conta: ${r.fotos.length} ${plural(r.fotos.length, "foto de anúncio não saiu", "fotos de anúncio não saíram")} (${erro}); ficam na lista para a repetição`);
    }
  }
  return ficam;
}

export interface DepsApagar {
  /** A pessoa da sessão (id e e-mail lidos do servidor), ou null. */
  usuario(): Promise<{ id: string; email: string } | null>;
  /** Confere o código para este e-mail; devolve o id da conta dona do código, ou null (errado, vencido ou trocado). */
  codigoValido(email: string, codigo: string): Promise<string | null>;
  ehEquipe(id: string): Promise<boolean>;
  pendencias(id: string): Promise<Pendencia[]>;
  /**
   * apagar_conta: o banco numa transação. Lança se falhar (e então nada mudou). Já apagada: jaApagada e os pendentes.
   * E1352: o motivo (um dos 8, ou null) soma +1 no contador do mês na mesma transação.
   */
  apagarNoBanco(id: string, motivo: CodigoMotivo | null): Promise<ApagadoNoBanco>;
  enviarEmailFinal(email: string): Promise<boolean>;
  /** Soft delete do Auth (sessões acabam, e-mail livre) e o e-mail sai do perfil. */
  encerrarAcesso(id: string): Promise<void>;
  /** Remove os arquivos; devolve o que ficou por remover. */
  removerArquivos(r: Pendentes): Promise<Pendentes>;
  /** Grava em contas_apagadas o que ficou por concluir (arquivos e o e-mail final). */
  gravarPendentes(id: string, r: Restante): Promise<void>;
}

export type ResultadoApagar =
  | { ok: true }
  | { ok: false; erro: string; pendencias?: ItemPendencia[]; equipe?: true };

export async function apagarConta(d: DepsApagar, entrada: { palavra: string; codigo: string; motivo?: string | null }): Promise<ResultadoApagar> {
  if (entrada.palavra !== PALAVRA_CONFIRMACAO) return { ok: false, erro: MSG_PALAVRA };
  const eu = await d.usuario();
  if (!eu) return { ok: false, erro: MSG_SEM_SESSAO };
  const codigo = entrada.codigo.trim();
  const tamanhoCerto = codigo.length === TAMANHO_CODIGO && [...codigo].every((c) => c >= "0" && c <= "9");
  const dono = tamanhoCerto ? await d.codigoValido(eu.email, codigo).catch(() => null) : null;
  if (!dono || dono !== eu.id) return { ok: false, erro: MSG_CODIGO_INVALIDO };
  if (await d.ehEquipe(eu.id)) return { ok: false, erro: MSG_CONTA_DA_EQUIPE, equipe: true };
  const pend = await d.pendencias(eu.id);
  if (pend.length) return { ok: false, erro: MSG_PENDENCIAS, pendencias: pend.map(itemDaPendencia) };

  let apagado: ApagadoNoBanco;
  try {
    // E1352: o motivo inválido vira null (ignorado); nunca trava o apagar.
    apagado = await d.apagarNoBanco(eu.id, motivoValido(entrada.motivo));
  } catch {
    return { ok: false, erro: MSG_FALHA };
  }
  // Daqui em diante a conta já está apagada no banco: cada passo é idempotente e a repetição conclui o que faltar.
  try {
    // D8: o e-mail final sai antes de o e-mail sair do perfil e do Auth, uma vez só. Se falhar (U11, ORDEM-DUET-1993),
    // fica gravado com os pendentes e a repetição envia-o; o acesso só acaba depois de ele sair.
    let emailPendente = apagado.jaApagada ? apagado.emailPendente === true : true;
    if (emailPendente) emailPendente = !(await d.enviarEmailFinal(eu.email).catch(() => false));
    // Os arquivos antes do acesso: com a sessão ainda viva, a repetição conclui o que falhou.
    const ficam = await d.removerArquivos({ arquivos: apagado.arquivos, fotos: apagado.fotos });
    await d.gravarPendentes(eu.id, { ...ficam, emailFinal: emailPendente });
    if (ficam.arquivos.length || ficam.fotos.length || emailPendente) return { ok: false, erro: MSG_FALTA_ETAPA };
    await d.encerrarAcesso(eu.id);
  } catch {
    return { ok: false, erro: MSG_FALTA_ETAPA };
  }
  return { ok: true };
}
