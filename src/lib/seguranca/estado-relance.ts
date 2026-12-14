/*
  Segurança F1c — "Acesso e segurança": o estado de relance (puro). Só o que a Viva sabe ler hoje: o e-mail confirmado
  (Auth), as duas etapas (fatores TOTP) e as sessões abertas (minhas_sessoes, 0417). As duas etapas são opcionais —
  cerca da sequência: sem código extra para entrar — por isso "desligada" não pede atenção. Sem leitura, não afirma.
  PROPOSTA DE TEXTO.
*/
export const TITULO_RELANCE = "Acesso e segurança";
const SEM_LEITURA = "Não foi possível ler agora";

export type EntradaRelance = { emailOk: boolean | null; duasEtapas: boolean | null; outrasSessoes: number | null };
export type LinhaRelance = { chave: "email" | "duas_etapas" | "sessoes"; rotulo: string; valor: string; ok: boolean | null; href: string | null };
export type EstadoRelance = { nivel: "ok" | "atencao"; titulo: string; linhas: LinhaRelance[] };

function sessoes(n: number | null): string {
  if (n === null) return SEM_LEITURA;
  if (n === 0) return "Só este aparelho";
  return `Este e mais ${n} ${n === 1 ? "aparelho" : "aparelhos"}`;
}

export function estadoDeRelance({ emailOk, duasEtapas, outrasSessoes }: EntradaRelance): EstadoRelance {
  const linhas: LinhaRelance[] = [
    {
      chave: "email",
      rotulo: "E-mail",
      valor: emailOk === null ? SEM_LEITURA : emailOk ? "Confirmado" : "Por confirmar: entre com o código que chega no seu e-mail",
      ok: emailOk,
      href: null,
    },
    {
      chave: "duas_etapas",
      rotulo: "Verificação em duas etapas",
      valor: duasEtapas === null ? SEM_LEITURA : duasEtapas ? "Ativa" : "Desligada (opcional)",
      ok: duasEtapas === null ? null : true,
      href: "#duas-etapas",
    },
    { chave: "sessoes", rotulo: "Sessões abertas", valor: sessoes(outrasSessoes), ok: outrasSessoes === null ? null : outrasSessoes === 0, href: "#sessoes" },
  ];
  if (emailOk === false) return { nivel: "atencao", titulo: "Confirme seu e-mail", linhas };
  if (outrasSessoes !== null && outrasSessoes > 0) return { nivel: "atencao", titulo: "Confira as outras sessões abertas", linhas };
  // Sem ler tudo, não diz que está tudo em ordem (Pista 3, #4717).
  if (emailOk === null || duasEtapas === null || outrasSessoes === null) return { nivel: "ok", titulo: "Não foi possível ler tudo agora", linhas };
  return { nivel: "ok", titulo: "Tudo em ordem na sua conta", linhas };
}

/*
  Pista 3 (#4717): as três leituras da tela, puras. Um resultado que falhou, trouxe erro ou não trouxe a pessoa vira
  null ("Não foi possível ler agora"), nunca um "não" afirmado.
*/
type Lido<T> = PromiseSettledResult<T>;
type RespostaUsuario = { data: { user: { email_confirmed_at?: string | null } | null } | null; error: unknown };
type RespostaFatores = { data: { totp?: { status: string }[] } | null; error: unknown };
type RespostaSessoes = { ok: true; sessoes: { atual: boolean }[] } | { ok: false };

export function emailConfirmadoDe(u: Lido<RespostaUsuario>): boolean | null {
  if (u.status !== "fulfilled" || u.value.error || !u.value.data?.user) return null;
  return Boolean(u.value.data.user.email_confirmed_at);
}

export function duasEtapasDe(f: Lido<RespostaFatores>): boolean | null {
  if (f.status !== "fulfilled" || f.value.error || !f.value.data) return null;
  return (f.value.data.totp ?? []).some((x) => x.status === "verified");
}

export function outrasSessoesDe(s: Lido<RespostaSessoes>): number | null {
  if (s.status !== "fulfilled" || !s.value.ok) return null;
  return s.value.sessoes.filter((x) => !x.atual).length;
}
