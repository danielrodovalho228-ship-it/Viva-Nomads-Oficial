/*
  Segurança F1c — "Acesso e segurança": o estado de relance (puro). Só o que a Viva sabe ler hoje: o e-mail confirmado
  (Auth), as duas etapas (fatores TOTP) e as sessões abertas (minhas_sessoes, 0417). As duas etapas são opcionais —
  cerca da sequência: sem código extra para entrar — por isso "desligada" não pede atenção. Sem leitura, não afirma.
  PROPOSTA DE TEXTO.
*/
export const TITULO_RELANCE = "Acesso e segurança";
const SEM_LEITURA = "Não foi possível ler agora";

export type EntradaRelance = { emailOk: boolean; duasEtapas: boolean | null; outrasSessoes: number | null };
export type LinhaRelance = { chave: "email" | "duas_etapas" | "sessoes"; rotulo: string; valor: string; ok: boolean | null; href: string | null };
export type EstadoRelance = { nivel: "ok" | "atencao"; titulo: string; linhas: LinhaRelance[] };

function sessoes(n: number | null): string {
  if (n === null) return SEM_LEITURA;
  if (n === 0) return "Só este aparelho";
  return `Este e mais ${n} ${n === 1 ? "aparelho" : "aparelhos"}`;
}

export function estadoDeRelance({ emailOk, duasEtapas, outrasSessoes }: EntradaRelance): EstadoRelance {
  const linhas: LinhaRelance[] = [
    { chave: "email", rotulo: "E-mail", valor: emailOk ? "Confirmado" : "Por confirmar: use o link que enviamos", ok: emailOk, href: null },
    {
      chave: "duas_etapas",
      rotulo: "Verificação em duas etapas",
      valor: duasEtapas === null ? SEM_LEITURA : duasEtapas ? "Ativa" : "Desligada (opcional)",
      ok: duasEtapas === null ? null : true,
      href: "#duas-etapas",
    },
    { chave: "sessoes", rotulo: "Sessões abertas", valor: sessoes(outrasSessoes), ok: outrasSessoes === null ? null : outrasSessoes === 0, href: "#sessoes" },
  ];
  if (!emailOk) return { nivel: "atencao", titulo: "Confirme seu e-mail", linhas };
  if (outrasSessoes !== null && outrasSessoes > 0) return { nivel: "atencao", titulo: "Confira as outras sessões abertas", linhas };
  return { nivel: "ok", titulo: "Tudo em ordem na sua conta", linhas };
}
