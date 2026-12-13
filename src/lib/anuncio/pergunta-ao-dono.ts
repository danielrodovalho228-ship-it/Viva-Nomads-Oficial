import { isExemplo } from "../demo-listing.ts";
import { safeInternalPath } from "../safe-redirect.ts";
import { urlEntrarVoltandoAqui } from "./isca.ts";

/**
 * E1455 (E1454 fatia 5): "Fazer uma pergunta" (quadro "Ao tocar em Fazer uma pergunta" do mockup do celular).
 * A regra de acesso (só com sessão e a CAF dos dois lados) é do servidor; aqui só o que a tela mostra a partir do que o
 * servidor devolve. Sem WhatsApp e sem contactos por fora.
 */
export const TEXTOS_PERGUNTA = {
  titulo: "Fazer uma pergunta",
  notaDoBotao: "Só com sessão iniciada e identidade confirmada pela CAF, dos dois lados.",
  imovel: "O imóvel",
  rotulo: "A sua pergunta",
  exemplo: "Ex.: A casa aceita um cachorro de porte médio?",
  aviso:
    "Fale sempre pela Viva. A conversa fica registrada e protegida. Nunca passe o seu telefone nem o seu e-mail por fora da plataforma, e nunca pague nada por fora. A Viva nunca pede pagamentos por fora.",
  seloTitulo: "O seu selo de confiança vai junto com a pergunta.",
  seloNota: "É isto que o proprietário vê sobre si. Dá segurança a quem recebe, sem expor os seus contactos.",
  respostaPelaViva: "A resposta chega pela Viva, ao seu e-mail e ao sino.",
  gratis: "Grátis",
  naoEPedir: "Não é pedir o imóvel",
  enviar: "Enviar pergunta",
  enviada: "Pergunta enviada. A resposta chega pela Viva, ao seu e-mail e ao sino.",
} as const;

/** O que o servidor diz do proprietário: só o estado "confirmada" da fonte única conta como CAF. */
export type DonoDaPergunta = { identidadeCaf?: boolean } | null | undefined;

/** Adenda: se a identidade do proprietário não está confirmada pela CAF, o botão nem aparece. No exemplo, nunca. */
export function mostraBotaoPergunta(property: { id: string }, dono: DonoDaPergunta): boolean {
  if (isExemplo(property)) return false;
  return dono?.identidadeCaf === true;
}

export type SeloPergunta = { identidadeCaf: boolean; emailConfirmado: boolean; telefoneVerificado: boolean };

/** O selo de confiança de quem pergunta: só o que está de facto confirmado (nunca uma linha "por confirmar"). */
export function linhasDoSelo(s: SeloPergunta | null | undefined): string[] {
  if (!s) return [];
  const linhas: string[] = [];
  if (s.identidadeCaf) linhas.push("Identidade confirmada pela CAF");
  if (s.emailConfirmado && s.telefoneVerificado) linhas.push("E-mail e telefone verificados");
  else if (s.emailConfirmado) linhas.push("E-mail verificado");
  else if (s.telefoneVerificado) linhas.push("Telefone verificado");
  return linhas;
}

/** A frase de abertura, com o nome do proprietário e sem supor o género ("a de Lúcia B.", não "a dela"). */
export function introDaPergunta(nome: string): string {
  const fim = nome.endsWith(".") ? "" : ".";
  return `Pergunte a ${nome} sobre este imóvel. A pergunta só existe com sessão iniciada e identidade confirmada pela CAF, a sua e a de ${nome}${fim} Não custa nada.`;
}

/** A linha do tempo de resposta (a mesma do cartão do preço) e a promessa de onde a resposta chega. */
export function respostaDaPergunta(linhaResposta: string | null | undefined): string {
  return linhaResposta ? `${linhaResposta}. ${TEXTOS_PERGUNTA.respostaPelaViva}` : TEXTOS_PERGUNTA.respostaPelaViva;
}

export type CaminhoRecusa = { rotulo: string; href: string };
type RespostaDoServidor = { ok?: boolean; needsAuth?: boolean; pergunta?: { caminho?: { rotulo?: string; href?: string } | null } | null } | null | undefined;

/**
 * A tela segue o estado que o servidor devolve: o caminho dele (entrar, confirmar a identidade), só se for interno.
 * Sem sessão e sem caminho válido: o /auth com a volta ao anúncio. Nada recusado: nenhum caminho.
 */
export function caminhoDaRecusa(propertyId: string, r: RespostaDoServidor): CaminhoRecusa | null {
  if (!r) return null;
  const c = r.pergunta?.caminho;
  const href = c?.href ? safeInternalPath(c.href) : null;
  if (c?.rotulo && href && href === c.href) return { rotulo: c.rotulo, href };
  if (r.needsAuth) return { rotulo: "Entrar", href: urlEntrarVoltandoAqui(propertyId) };
  return null;
}
