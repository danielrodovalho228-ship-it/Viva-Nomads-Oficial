/*
  E1455 (regra do Daniel) — o "Fazer uma pergunta" do anúncio. PURO: o servidor decide com esta regra (requestLead na
  dúvida, estadoDaPergunta para a tela) e monta o estado de confiança que o proprietário recebe.
  • Só com sessão iniciada e identidade CONFIRMADA PELA CAF dos dois lados (quem pergunta e o proprietário): o estado
    "confirmada" da fonte única (estadoIdentidade) — laudo CAF dentro da validade. A conferência manual da equipa, o
    laudo vencido e a conta sem laudo NÃO bastam.
  • Ordem: o proprietário → sessão → o próprio anúncio → quem pergunta. Cerca 1 (adenda do coordenador): com o
    proprietário sem a CAF não há pergunta possível, nem para quem não entrou — a tela nem mostra o botão
    (mostrarBotao: false); quem pergunta não é mandado entrar nem confirmar a sua (não o desbloquearia).
  • Nenhum contacto: o estado de confiança diz só SE cada coisa foi verificada, nunca o e-mail nem o telefone; e as
    linhas mostram SÓ o que está de facto confirmado (cerca 3).
  • Limites contra abuso (cerca 4): LIMITE_PERGUNTAS_CONTA por conta e LIMITE_PERGUNTAS_ANUNCIO por conta e anúncio,
    em 24 h, com recusa clara.
  Exceção aos degraus do Prompt 49 (auth/degraus.ts): a identidade só é pedida no pré-aceite — salvo nesta pergunta.
  Decisões do Gerente sobre as dúvidas da Pista 3 (veredito do #4585), registadas aqui:
  • O pedido de visita e a candidatura seguem os degraus, como já estava decidido; o texto livre deles passa pelo
    filtro de sempre e não vira canal da pergunta.
  • Depois de existir conversa ou candidatura aberta pelos caminhos próprios, o chat é livre: é o querido.
  • A porta fechada (0393): a política de public.messages já não aceita o "1.º contato sobre anúncio ativo" pela
    sessão. A pergunta ao proprietário só nasce aqui (requestLead, com a CAF dos dois lados, os tectos e o tapar); o
    pedido de reserva e o de visita (mensagens fixas) gravam pelo acesso de serviço.
  • A porta dos leads também fecha (0393, decisão do Gerente): sai a "inquilino cria lead" (0057). O lead da dúvida, da
    visita e da candidatura nasce só no requestLead, pelo acesso de serviço; um lead criado pela sessão já não abre o
    caso (a) de "enviar mensagem" a quem não passou pela regra.
*/
import type { EstadoIdentidade } from "../identidade/estado.ts";
import { dataIdentidade } from "../identidade/estado.ts";
import { textoEmail } from "../notifications/texto-seguro.ts";

export type MotivoPergunta =
  | "sem_sessao"
  | "proprio_anuncio"
  | "proprietario_sem_caf"
  | "quem_pergunta_sem_caf"
  | "identidade_sem_leitura"
  | "limite_conta"
  | "limite_anuncio"
  | "limite_indisponivel";

export interface CaminhoPergunta {
  rotulo: string;
  href: string;
}

export interface DecisaoPergunta {
  pode: boolean;
  motivo: MotivoPergunta | null;
  mensagem: string | null;
  /** O que a pessoa pode fazer agora (entrar, ou confirmar a identidade); null quando não depende dela. */
  caminho: CaminhoPergunta | null;
  /** Cerca 1: a tela mostra o botão "Fazer uma pergunta"? Nunca com o proprietário sem a CAF nem no próprio anúncio. */
  mostrarBotao: boolean;
}

export const CAMINHO_VERIFICACAO = "/dashboard/verificacao";

export const MSG_PERGUNTA_SEM_SESSAO = "Entre na sua conta para fazer uma pergunta ao proprietário.";
export const MSG_PERGUNTA_PROPRIO = "Este anúncio é seu: as perguntas chegam a você em Mensagens.";
export const MSG_PERGUNTA_DONO_SEM_CAF =
  "O proprietário ainda não confirmou a identidade, por isso este anúncio não recebe perguntas por agora.";
export const MSG_PERGUNTA_SEM_CAF = "Para fazer uma pergunta, confirme a sua identidade. A conversa fica toda dentro da Viva.";
export const MSG_PERGUNTA_CAF_VENCIDA = "A confirmação da sua identidade venceu. Confirme de novo para fazer uma pergunta.";
export const MSG_PERGUNTA_SEM_LEITURA = "Não foi possível conferir a identidade agora. Tente de novo em instantes.";

/** Cerca 4: os tectos, em 24 horas. */
export const LIMITE_PERGUNTAS_CONTA = 10;
export const LIMITE_PERGUNTAS_ANUNCIO = 3;
export const JANELA_LIMITE_PERGUNTAS_S = 24 * 60 * 60;
export const MSG_LIMITE_CONTA = `Você chegou ao limite de ${LIMITE_PERGUNTAS_CONTA} perguntas em 24 horas. Tente de novo amanhã.`;
export const MSG_LIMITE_ANUNCIO = `Você chegou ao limite de ${LIMITE_PERGUNTAS_ANUNCIO} perguntas a este anúncio em 24 horas. Continue a conversa em Mensagens.`;
export const MSG_LIMITE_INDISPONIVEL = "Não foi possível enviar a pergunta agora. Tente de novo em instantes.";
export const CAMINHO_MENSAGENS = "/dashboard/mensagens";

/** A recusa de um tecto (ou do limitador fora do ar: falha FECHADA). null = dentro dos limites. */
export function recusaPorLimite(anuncio: "ok" | "estourou" | "erro", conta: "ok" | "estourou" | "erro" | null): DecisaoPergunta | null {
  if (anuncio === "erro" || conta === "erro") return nao("limite_indisponivel", MSG_LIMITE_INDISPONIVEL, null, true);
  if (anuncio === "estourou") return nao("limite_anuncio", MSG_LIMITE_ANUNCIO, { rotulo: "Ir para Mensagens", href: CAMINHO_MENSAGENS }, true);
  if (conta === "estourou") return nao("limite_conta", MSG_LIMITE_CONTA, null, true);
  return null;
}

/** A identidade conta para a pergunta só CONFIRMADA PELA CAF (laudo dentro da validade). */
export function identidadeCaf(e: Pick<EstadoIdentidade, "estado"> | null | undefined): boolean {
  return e?.estado === "confirmada";
}

const nao = (motivo: MotivoPergunta, mensagem: string, caminho: CaminhoPergunta | null, mostrarBotao: boolean): DecisaoPergunta => ({
  pode: false,
  motivo,
  mensagem,
  caminho,
  mostrarBotao,
});

/**
 * A decisão da pergunta. A identidade do proprietário é lida SEMPRE (também sem sessão); a de quem pergunta, só com
 * sessão. null = a leitura falhou (recusa: nunca deixa passar por engano).
 */
export function decidirPergunta(e: {
  logado: boolean;
  /** /auth?motivo=mensagem&redirect=/imoveis/{id} — o caminho de entrar e voltar ao anúncio. */
  urlEntrar: string;
  proprioAnuncio: boolean;
  proprietario: Pick<EstadoIdentidade, "estado"> | null;
  /** Só com sessão; ignorado sem ela. */
  quemPergunta?: Pick<EstadoIdentidade, "estado"> | null;
}): DecisaoPergunta {
  if (!e.proprietario) return nao("identidade_sem_leitura", MSG_PERGUNTA_SEM_LEITURA, null, true);
  // Cerca 1: proprietário sem a CAF = não há pergunta possível, para ninguém; o botão nem aparece.
  if (!identidadeCaf(e.proprietario)) return nao("proprietario_sem_caf", MSG_PERGUNTA_DONO_SEM_CAF, null, false);
  if (!e.logado) return nao("sem_sessao", MSG_PERGUNTA_SEM_SESSAO, { rotulo: "Entrar", href: e.urlEntrar }, true);
  if (e.proprioAnuncio) return nao("proprio_anuncio", MSG_PERGUNTA_PROPRIO, null, false);
  if (!e.quemPergunta) return nao("identidade_sem_leitura", MSG_PERGUNTA_SEM_LEITURA, null, true);
  if (!identidadeCaf(e.quemPergunta)) {
    const vencida = e.quemPergunta.estado === "vencida";
    return nao(
      "quem_pergunta_sem_caf",
      vencida ? MSG_PERGUNTA_CAF_VENCIDA : MSG_PERGUNTA_SEM_CAF,
      { rotulo: vencida ? "Confirmar de novo" : "Confirmar a identidade", href: CAMINHO_VERIFICACAO },
      true,
    );
  }
  return { pode: true, motivo: null, mensagem: null, caminho: null, mostrarBotao: true };
}

/** O estado de confiança de quem pergunta, para o proprietário. Só sinais: NENHUM contacto. */
export interface ConfiancaDeQuemPergunta {
  identidadeCaf: boolean;
  /** Até quando vale a confirmação da CAF (ISO), quando confirmada. */
  identidadeValidaAte: string | null;
  emailVerificado: boolean;
  telefoneVerificado: boolean;
  /** As checagens regulares (a reconfirmação da CAF dentro do prazo de validade) estão em dia. */
  checagensEmDia: boolean;
  /** As linhas prontas para o aviso e para a tela — SÓ o que está confirmado (cerca 3); nada confirmado = []. */
  linhas: string[];
}

export function confiancaDeQuemPergunta(e: {
  identidade: Pick<EstadoIdentidade, "estado" | "validoAte">;
  emailConfirmadoEm: string | null | undefined;
  /** auth.users.phone_confirmed_at E telefone_verificacao.verificado_em (o selo do telefone, telefone.ts). */
  telefoneConfirmadoEm: string | null | undefined;
  telefoneVerificadoEm: string | null | undefined;
  agora: Date;
}): ConfiancaDeQuemPergunta {
  const caf = identidadeCaf(e.identidade);
  const ate = caf ? (e.identidade.validoAte ?? null) : null;
  const emDia = caf && (!ate || Date.parse(ate) > e.agora.getTime());
  const email = !!e.emailConfirmadoEm;
  const telefone = !!e.telefoneConfirmadoEm && !!e.telefoneVerificadoEm;
  const d = dataIdentidade(ate);
  // Cerca 3: só entra o que está de facto confirmado — nunca "não verificado" nem "por fazer".
  const linhas = [
    caf ? (d ? `Identidade confirmada pela CAF · válida até ${d}` : "Identidade confirmada pela CAF") : null,
    email ? "E-mail verificado" : null,
    telefone ? "Telefone verificado" : null,
    emDia ? "Checagens regulares em dia" : null,
  ].filter((l): l is string => l !== null);
  return { identidadeCaf: caf, identidadeValidaAte: ate, emailVerificado: email, telefoneVerificado: telefone, checagensEmDia: emDia, linhas };
}

/** O bloco do estado de confiança no aviso ao proprietário (HTML e texto). Sem contacto. */
export function blocoConfianca(c: ConfiancaDeQuemPergunta): { html: string; texto: string } {
  const itens = c.linhas.map((l) => `<li>${textoEmail(l, 120)}</li>`).join("");
  return {
    html: `<p style="margin:12px 0 4px"><strong>Quem pergunta</strong></p><ul style="margin:0 0 12px;padding-left:18px">${itens}</ul>`,
    texto: `Quem pergunta:\n${c.linhas.map((l) => `• ${l}`).join("\n")}`,
  };
}
