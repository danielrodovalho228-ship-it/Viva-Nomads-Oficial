/*
  Entrar com código por e-mail (ordem d250ea2f, item 4; Prompt 49: entrada única) — regras PURAS e testáveis.
  O código de 6 dígitos vem do Supabase Auth (modelos "Magic link" e "Confirm signup" → {{ .Token }}) e vale
  10 minutos (mailer_otp_exp). O envio passa por /api/auth/codigo, que limita 5 envios por hora por e-mail e
  por IP e responde igual com ou sem conta (a conta nova nasce no 1º código). Aqui: formato, validade, espera
  para reenviar, teto de tentativas neste navegador e os limites de envio.
*/

export const TAMANHO_CODIGO = 6;
export const ESPERA_REENVIO_S = 60;
export const MAX_TENTATIVAS_CODIGO = 5;
/**
 * Validade do código em MINUTOS — a constante única (49-C1): a tela "Digite o código", os modelos com código
 * ("Confirm signup", "Magic link") e o mailer_otp_exp enviado ao Supabase (corpoConfigAuth) leem daqui.
 */
export const VALIDADE_CODIGO_MIN = 10;
/** A mesma validade em segundos (mailer_otp_exp do Supabase, aplicado pela Action dos e-mails de conta). */
export const VALIDADE_CODIGO_S = VALIDADE_CODIGO_MIN * 60;
/** "10 minutos": o texto que a tela e os e-mails mostram. */
export const TEXTO_VALIDADE_CODIGO = `${VALIDADE_CODIGO_MIN} minutos`;
/** Teto de envios de código por hora, por e-mail e por IP (contados no servidor). */
export const MAX_ENVIOS_HORA = 5;
export const JANELA_ENVIOS_S = 3600;
/** Conta criada há menos que isto, entrando pelo código, é "conta nova" (vê a tela de intenção). */
export const JANELA_CONTA_NOVA_S = 30 * 60;

/**
 * E917: o link de recuperação de senha ("Reset password") é um OTP do e-mail como o código — vale o MESMO
 * mailer_otp_exp (VALIDADE_CODIGO_S) e só funciona uma vez. O passo pós-envio da recuperação diz a validade real,
 * lida da mesma constante (o modelo "Reset password" já dizia "O link vale por …").
 */
export const MSG_RECUPERACAO_ENVIADA = `Enviamos um link de recuperação para seu e-mail. Ele vale por ${TEXTO_VALIDADE_CODIGO} e só funciona uma vez: abra-o para definir uma nova senha.`;

/** E917 (opção A): só contas de teste — o código de recuperação (mesma validade, uso único) e onde digitá-lo. */
export const MSG_RECUPERACAO_CODIGO_ENVIADO = `Enviamos um código de recuperação para seu e-mail. Ele vale por ${TEXTO_VALIDADE_CODIGO} e só funciona uma vez: digite-o em /auth/reset/codigo para definir uma nova senha.`;

/** Código recusado pelo servidor (errado, vencido ou trocado: o Supabase responde igual). */
export const MSG_CODIGO_INCORRETO = `Código incorreto ou vencido. Confira os ${TAMANHO_CODIGO} dígitos ou peça um novo código.`;
/**
 * Segurança F3a — o bloqueio temporário dito com o tempo. O tempo vem do limitador que já existe (a janela de
 * JANELA_ENVIOS_S, deslizante: a espera é de ATÉ uma janela) ou do próprio Supabase ("after N seconds"), sem
 * limitador novo.
 */
export function textoTempoEspera(segundos: number): string {
  const s = Math.max(1, Math.ceil(segundos));
  if (s % 3600 === 0) return s === 3600 ? "1 hora" : `${s / 3600} horas`;
  if (s < 60) return s === 1 ? "1 segundo" : `${s} segundos`;
  const m = Math.ceil(s / 60);
  return m === 1 ? "1 minuto" : `${m} minutos`;
}
export const PREFIXO_MUITOS_ENVIOS = "Muitos pedidos de código.";
/** A espera dita com o tempo exato (quando quem barra diz quanto falta). */
export function msgEsperaEnvios(segundos: number): string {
  return `${PREFIXO_MUITOS_ENVIOS} Por segurança, novos pedidos ficam parados por ${textoTempoEspera(segundos)}. Depois disso, peça de novo.`;
}
/** A espera do limitador da casa: até a janela inteira (5 envios por hora, contados na última hora). */
export const MSG_MUITOS_ENVIOS = `${PREFIXO_MUITOS_ENVIOS} Por segurança, novos pedidos ficam parados por até ${textoTempoEspera(JANELA_ENVIOS_S)}. Depois disso, peça de novo.`;
export function ehEsperaDeEnvio(msg: string): boolean {
  return msg.startsWith(PREFIXO_MUITOS_ENVIOS);
}

/** Segurança F3a — "O código não chegou?": o que fazer, na tela do código. Puro (a tela desenha). */
export const TITULO_CODIGO_NAO_CHEGA = "O código não chegou?";
export function passosCodigoNaoChega(email: string): string[] {
  return [
    "Confira a caixa de spam e as abas Promoções e Atualizações.",
    `Confira se ${email} está certo. Se não estiver, toque em "Usar outro e-mail".`,
    `Espere ${ESPERA_REENVIO_S} segundos e toque em "Reenviar código". Só vale o último código.`,
    'Se você já criou uma senha, use "Entrar com senha", logo abaixo.',
  ];
}

/** Só dígitos, no máximo 6 (aceita colar "123 456" ou "123-456"). */
export function normalizarCodigo(bruto: string): string {
  return bruto.replace(/\D/g, "").slice(0, TAMANHO_CODIGO);
}

export function codigoCompleto(codigo: string): boolean {
  return new RegExp(`^\\d{${TAMANHO_CODIGO}}$`).test(codigo);
}

/** Quanto falta (em s) para liberar o reenvio do código. */
export function segundosParaReenviar(enviadoEm: number, agora: number): number {
  const resta = ESPERA_REENVIO_S - Math.floor((agora - enviadoEm) / 1000);
  return resta > 0 ? resta : 0;
}

/** O código enviado em `enviadoEm` (ms) já passou da validade? */
export function codigoVencido(enviadoEm: number, agora: number): boolean {
  return agora - enviadoEm >= VALIDADE_CODIGO_S * 1000;
}

/** Conta criada agora (pelo 1º código): created_at dentro da janela. Data inválida → não é nova. */
export function contaNova(criadaEm: string | null | undefined, agora: number): boolean {
  const t = criadaEm ? Date.parse(criadaEm) : NaN;
  return Number.isFinite(t) && agora - t >= 0 && agora - t < JANELA_CONTA_NOVA_S * 1000;
}

export type SituacaoLimite = "ok" | "estourou" | "erro";
export type Limitar = (chave: string, maximo: number, janelaSegundos: number) => Promise<SituacaoLimite>;

/**
 * Pode enviar mais um código? Consome 1 do e-mail e 1 do IP (5 por hora cada). Infra do limitador fora do ar
 * não tranca ninguém (falha aberta, como o login; o Supabase mantém o limite dele).
 */
export async function avaliarEnvioCodigo(emailHash: string, ipHashValor: string, limitar: Limitar): Promise<boolean> {
  const porEmail = await limitar(`codigo:email:${emailHash}`, MAX_ENVIOS_HORA, JANELA_ENVIOS_S);
  const porIp = await limitar(`codigo:ip:${ipHashValor}`, MAX_ENVIOS_HORA, JANELA_ENVIOS_S);
  return porEmail !== "estourou" && porIp !== "estourou";
}

export function tentativasRestantes(erradas: number): number {
  return Math.max(0, MAX_TENTATIVAS_CODIGO - erradas);
}

/**
 * Pedir o código nunca revela se o e-mail existe: a conta nova nasce no envio (shouldCreateUser=true) e um
 * "conta inexistente"/"cadastro fechado" do Supabase vira sucesso silencioso; só limite de envios, CAPTCHA e
 * falha de rede aparecem para a pessoa.
 */
export function mensagemEnvioCodigo(erro: string): string | null {
  const m = erro.toLowerCase();
  if (m.includes("signups not allowed") || m.includes("user not found")) return null;
  const depois = /after (\d+) seconds?/.exec(m);
  if (depois) return msgEsperaEnvios(Number(depois[1]));
  if (m.includes("rate limit") || m.includes("too many") || m.includes("seconds")) {
    return MSG_MUITOS_ENVIOS;
  }
  if (m.includes("captcha")) return "Confirme que você não é um robô e tente de novo.";
  return "Não foi possível enviar o código agora. Tente novamente em instantes.";
}

export function mensagemVerificarCodigo(erro: string): string {
  const m = erro.toLowerCase();
  if (m.includes("rate limit") || m.includes("too many")) return "Muitas tentativas. Aguarde um minuto e tente de novo.";
  if (m.includes("expired") || m.includes("invalid")) return MSG_CODIGO_INCORRETO;
  return "Não foi possível entrar com o código agora. Tente novamente em instantes.";
}
