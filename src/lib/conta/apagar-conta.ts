/*
  E1349 (ORDEM-DUET-1986; resposta-coordenador-05-12-apagar-conta.md) — apagar a conta pela própria pessoa: o fluxo do
  servidor, sem banco (testável com node --test). O banco, o Auth, o e-mail e o Storage entram por `DepsApagar`; quem liga
  é src/lib/data/apagar-conta-actions.ts.

  A ordem (§3, D8, D11): a palavra APAGAR → a sessão → o código novo (conferido para o e-mail DA SESSÃO, e tem de ser da
  mesma pessoa) → a conta da equipe recusa → as pendências (§2) impedem → o banco apaga numa transação (apagar_conta) →
  o e-mail final sai → o acesso acaba (soft delete do Auth, o e-mail sai do perfil) → os arquivos saem do Storage.
  Uma falha no banco para tudo (nada mais corre). Os textos novos são PROPOSTA DE TEXTO (lista no PR).
*/

export const PALAVRA_CONFIRMACAO = "APAGAR";

/** Os prazos de guarda (§4). Constantes — a confirmar pela Dra. Beatriz. */
export const PRAZOS = { anosDepoisDoContrato: 5, mesesDosAcessos: 6 } as const;

// PROPOSTA DE TEXTO (E1349 §2).
export const MSG_PENDENCIAS = "Ainda não é possível apagar a sua conta: há coisas em andamento que precisam de ser fechadas primeiro.";
// PROPOSTA DE TEXTO (E1349 §1).
export const MSG_CONTA_DA_EQUIPE =
  "Esta é uma conta da equipe da Viva Nomads e não pode ser apagada por aqui. Quem remove contas da equipe é o Daniel.";
// PROPOSTA DE TEXTO (E1349 §1).
export const MSG_PALAVRA = `Para confirmar, escreva ${PALAVRA_CONFIRMACAO} em letras maiúsculas.`;
// PROPOSTA DE TEXTO (E1349 §1).
export const MSG_CODIGO_INVALIDO = "Este código não vale: está errado, venceu ou foi trocado por um mais novo. Peça outro código e use o último que chegou.";
// PROPOSTA DE TEXTO (E1349 §1).
export const MSG_SEM_SESSAO = "A sua sessão terminou. Entre de novo para apagar a conta.";
// PROPOSTA DE TEXTO (E1349 §1).
export const MSG_FALHA = "Não foi possível apagar a conta agora. Nada foi apagado. Tente de novo daqui a pouco.";

export type TipoPendencia = "contrato" | "caucao" | "pagamento" | "encerramento" | "chamado";
export type Pendencia = { tipo: TipoPendencia; refId: string };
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
    "O seu perfil: foto, bio, cidade, idiomas, telefone e local de trabalho",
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
    "Contratos, termos de encerramento e os outros documentos do registo",
    "Recibos e documentos fiscais",
    "Pagamentos e taxas registados",
    "Acertos e disputas de caução",
    "Laudos de avaliação emitidos",
    "Documentos ligados a um contrato",
  ],
} as const;

/** O e-mail final (D8): sai ANTES de o e-mail ser removido; diz o que ficou guardado, porquê e por quanto tempo. PROPOSTA DE TEXTO. */
export function emailFinal(): { assunto: string; texto: string } {
  const anos = `${PRAZOS.anosDepoisDoContrato} anos`;
  const meses = `${PRAZOS.mesesDosAcessos} meses`;
  return {
    assunto: "A sua conta foi apagada",
    texto: [
      "A sua conta na Viva Nomads foi apagada, como pediu.",
      "",
      "Apagámos o seu perfil, os favoritos, as buscas salvas, os avisos, os pedidos de moradia, os anúncios sem contrato e as mensagens de conversas sem contrato.",
      "",
      `Por obrigação legal, guardamos com acesso só da equipe, por ${anos} depois do fim de cada contrato: os contratos e os documentos do registo, os recibos e documentos fiscais, os pagamentos e taxas registados e os acertos e disputas de caução.`,
      `Os registos de acesso ficam ${meses}.`,
      "",
      "As mensagens de conversas ligadas a um contrato e as avaliações ficam para a outra pessoa, com o autor \"Conta apagada\".",
      "",
      "Se quiser voltar, pode criar uma conta nova com este e-mail. Ela começa vazia.",
    ].join("\n"),
  };
}

export type Arquivo = { bucket: string; path: string };
export type ApagadoNoBanco = { arquivos: Arquivo[]; fotos: string[] };

export interface DepsApagar {
  /** A pessoa da sessão (id e e-mail lidos do servidor), ou null. */
  usuario(): Promise<{ id: string; email: string } | null>;
  /** Confere o código para este e-mail; devolve o id da conta dona do código, ou null (errado, vencido ou trocado). */
  codigoValido(email: string, codigo: string): Promise<string | null>;
  ehEquipe(id: string): Promise<boolean>;
  pendencias(id: string): Promise<Pendencia[]>;
  /** apagar_conta: tudo numa transação. Lança se falhar (e então nada mudou). */
  apagarNoBanco(id: string): Promise<ApagadoNoBanco>;
  enviarEmailFinal(email: string): Promise<boolean>;
  /** Soft delete do Auth (sessões acabam, e-mail livre) e o e-mail sai do perfil. */
  encerrarAcesso(id: string): Promise<void>;
  removerArquivos(r: ApagadoNoBanco): Promise<void>;
}

export type ResultadoApagar =
  | { ok: true }
  | { ok: false; erro: string; pendencias?: ItemPendencia[]; equipe?: true };

export async function apagarConta(d: DepsApagar, entrada: { palavra: string; codigo: string }): Promise<ResultadoApagar> {
  if (entrada.palavra !== PALAVRA_CONFIRMACAO) return { ok: false, erro: MSG_PALAVRA };
  const eu = await d.usuario();
  if (!eu) return { ok: false, erro: MSG_SEM_SESSAO };
  const codigo = entrada.codigo.trim();
  const dono = /^\d{6}$/.test(codigo) ? await d.codigoValido(eu.email, codigo).catch(() => null) : null;
  if (!dono || dono !== eu.id) return { ok: false, erro: MSG_CODIGO_INVALIDO };
  if (await d.ehEquipe(eu.id)) return { ok: false, erro: MSG_CONTA_DA_EQUIPE, equipe: true };
  const pend = await d.pendencias(eu.id);
  if (pend.length) return { ok: false, erro: MSG_PENDENCIAS, pendencias: pend.map(itemDaPendencia) };

  let apagado: ApagadoNoBanco;
  try {
    apagado = await d.apagarNoBanco(eu.id);
  } catch {
    return { ok: false, erro: MSG_FALHA };
  }
  // D8: o e-mail final sai antes de o e-mail sair do perfil e do Auth. Falhar o envio não desfaz o pedido.
  await d.enviarEmailFinal(eu.email).catch(() => false);
  await d.encerrarAcesso(eu.id);
  await d.removerArquivos(apagado).catch(() => undefined);
  return { ok: true };
}
