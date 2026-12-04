/*
  E1308 — a volta do login social (Google; a Apple usa o mesmo caminho). Peças puras, para os testes as correrem.

  O cadastro fechado (CADASTRO_FECHADO=on; nunca em produção) não deixa nascer conta fora da semente. O Auth do
  ambiente de testes já recusa cadastro novo (disable_signup, lido de volta pelo semear-teste), mas a casa não confia
  numa só tranca: na volta do provedor, a conta que acabou de nascer SÓ pelo provedor é recusada — sai a sessão e sai
  a conta. Uma conta da semente entra pelo Google com o mesmo e-mail (o Auth liga a identidade à conta que já existe).
*/

/** Uma conta "acabou de nascer" se foi criada há menos disto. */
export const JANELA_CONTA_NOVA_MS = 10 * 60 * 1000;

/** PROPOSTA DE TEXTO — junto do botão do Google. */
export const AVISO_EMAIL_DIFERENTE = "Use o Google com o mesmo e-mail da sua conta na Viva. Com outro e-mail, nasce outra conta.";

/** PROPOSTA DE TEXTO — os avisos da página de entrada depois da volta (?social=…). */
const AVISOS_SOCIAL: Record<string, string> = {
  "sem-conta": "Não há conta da Viva com o e-mail desse Google. Entre com o código por e-mail.",
  falhou: "Não foi possível entrar com o Google agora. Entre com o código por e-mail ou tente de novo.",
};

export function avisoDaEntradaSocial(chave: string | null | undefined): string | null {
  return chave && Object.hasOwn(AVISOS_SOCIAL, chave) ? AVISOS_SOCIAL[chave] : null;
}

type ContaDaSessao = { created_at?: string | null; identities?: { provider?: string | null }[] | null } | null | undefined;

/**
 * A conta nasceu agora pelo provedor? Só com identidades conhecidas, nenhuma de e-mail, e criada dentro da janela.
 * Qualquer dado em falta ou ilegível responde "não": esta resposta decide apagar uma conta, nunca por suposição.
 */
export function contaNascidaPeloProvedor(user: ContaDaSessao, agora: Date): boolean {
  if (!user || !Array.isArray(user.identities) || user.identities.length === 0) return false;
  if (user.identities.some((i) => i?.provider === "email")) return false;
  const criada = Date.parse(user.created_at ?? "");
  if (!Number.isFinite(criada)) return false;
  const idade = agora.getTime() - criada;
  return idade >= 0 && idade < JANELA_CONTA_NOVA_MS;
}

export type VoltaSocial = "seguir" | "recusar-sem-conta";

export function decidirVoltaSocial(p: { fechado: boolean; user: ContaDaSessao; agora: Date }): VoltaSocial {
  return p.fechado && contaNascidaPeloProvedor(p.user, p.agora) ? "recusar-sem-conta" : "seguir";
}
