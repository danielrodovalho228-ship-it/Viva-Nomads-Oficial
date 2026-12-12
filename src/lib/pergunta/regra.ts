/*
  E1455 (regra do Daniel) — o "Fazer uma pergunta" do anúncio. PURO: o servidor decide com esta regra (requestLead na
  dúvida, estadoDaPergunta para a tela) e monta o estado de confiança que o proprietário recebe.
  • Só com sessão iniciada e identidade CONFIRMADA PELA CAF dos dois lados (quem pergunta e o proprietário): o estado
    "confirmada" da fonte única (estadoIdentidade) — laudo CAF dentro da validade. A conferência manual da equipa, o
    laudo vencido e a conta sem laudo NÃO bastam.
  • Ordem: sessão → o próprio anúncio → o proprietário → quem pergunta. Com o proprietário sem a CAF, quem pergunta não
    é mandado confirmar a sua (não o desbloquearia).
  • Nenhum contacto: o estado de confiança diz só SE cada coisa foi verificada, nunca o e-mail nem o telefone.
  Exceção aos degraus do Prompt 49 (auth/degraus.ts): a identidade só é pedida no pré-aceite — salvo nesta pergunta.
*/
import type { EstadoIdentidade } from "../identidade/estado.ts";
import { dataIdentidade } from "../identidade/estado.ts";
import { textoEmail } from "../notifications/texto-seguro.ts";

export type MotivoPergunta = "sem_sessao" | "proprio_anuncio" | "proprietario_sem_caf" | "quem_pergunta_sem_caf" | "identidade_sem_leitura";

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
}

export const CAMINHO_VERIFICACAO = "/dashboard/verificacao";

export const MSG_PERGUNTA_SEM_SESSAO = "Entre na sua conta para fazer uma pergunta ao proprietário.";
export const MSG_PERGUNTA_PROPRIO = "Este anúncio é seu: as perguntas chegam a você em Mensagens.";
export const MSG_PERGUNTA_DONO_SEM_CAF =
  "O proprietário ainda não confirmou a identidade, por isso este anúncio não recebe perguntas por agora.";
export const MSG_PERGUNTA_SEM_CAF = "Para fazer uma pergunta, confirme a sua identidade. A conversa fica toda dentro da Viva.";
export const MSG_PERGUNTA_CAF_VENCIDA = "A confirmação da sua identidade venceu. Confirme de novo para fazer uma pergunta.";
export const MSG_PERGUNTA_SEM_LEITURA = "Não foi possível conferir a identidade agora. Tente de novo em instantes.";

/** A identidade conta para a pergunta só CONFIRMADA PELA CAF (laudo dentro da validade). */
export function identidadeCaf(e: Pick<EstadoIdentidade, "estado"> | null | undefined): boolean {
  return e?.estado === "confirmada";
}

const nao = (motivo: MotivoPergunta, mensagem: string, caminho: CaminhoPergunta | null): DecisaoPergunta => ({ pode: false, motivo, mensagem, caminho });

/** A decisão da pergunta. `identidades` null = a leitura falhou (recusa: nunca deixa passar por engano). */
export function decidirPergunta(e: {
  logado: boolean;
  /** /auth?motivo=mensagem&redirect=/imoveis/{id} — o caminho de entrar e voltar ao anúncio. */
  urlEntrar: string;
  proprioAnuncio: boolean;
  identidades: { proprietario: Pick<EstadoIdentidade, "estado">; quemPergunta: Pick<EstadoIdentidade, "estado"> } | null;
}): DecisaoPergunta {
  if (!e.logado) return nao("sem_sessao", MSG_PERGUNTA_SEM_SESSAO, { rotulo: "Entrar", href: e.urlEntrar });
  if (e.proprioAnuncio) return nao("proprio_anuncio", MSG_PERGUNTA_PROPRIO, null);
  if (!e.identidades) return nao("identidade_sem_leitura", MSG_PERGUNTA_SEM_LEITURA, null);
  if (!identidadeCaf(e.identidades.proprietario)) return nao("proprietario_sem_caf", MSG_PERGUNTA_DONO_SEM_CAF, null);
  if (!identidadeCaf(e.identidades.quemPergunta)) {
    const vencida = e.identidades.quemPergunta.estado === "vencida";
    return nao("quem_pergunta_sem_caf", vencida ? MSG_PERGUNTA_CAF_VENCIDA : MSG_PERGUNTA_SEM_CAF, {
      rotulo: vencida ? "Confirmar de novo" : "Confirmar a identidade",
      href: CAMINHO_VERIFICACAO,
    });
  }
  return { pode: true, motivo: null, mensagem: null, caminho: null };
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
  /** As linhas prontas para o aviso e para a tela. */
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
  const linhas = [
    caf ? (d ? `Identidade confirmada pela CAF · válida até ${d}` : "Identidade confirmada pela CAF") : "Identidade não confirmada pela CAF",
    email ? "E-mail verificado" : "E-mail não verificado",
    telefone ? "Telefone verificado" : "Telefone não verificado",
    emDia ? "Checagens regulares em dia" : "Checagens regulares por fazer",
  ];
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
