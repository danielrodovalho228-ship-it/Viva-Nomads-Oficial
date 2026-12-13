/*
  Minha conta F3 (mockup minha-conta, tela 15) — as formas de entrar ligadas à conta. PURO.
  Fonte: as ligações (identities) do usuário da sessão e as flags dos botões do site (LOGIN_GOOGLE_ATIVO/LOGIN_APPLE_ATIVO).
    • Google/Apple: aparecem se o botão está ligado no site OU se a conta já tem a ligação (uma conta ligada pela Apple
      continua vendo a Apple mesmo com o botão desligado). Ligado mostra o e-mail da ligação, quando há.
    • Código por e-mail: sempre disponível para o e-mail da conta (a entrada por código não depende de ligação).
    • Leitura que falhou (sem lista de ligações) = null: a tela diz que não leu, nunca inventa uma lista.
  Ligar e desligar (linkIdentity/unlinkIdentity) ficam fora desta fatia: dependem de configuração do Supabase ainda não conferida.
  Roda: node --test --experimental-strip-types src/lib/conta/minha-conta-f3.test.ts
*/

export interface IdentidadeDaConta {
  provider?: string | null;
  identity_data?: { email?: unknown } | null;
}

export type EstadoFormaDeEntrar = "ligado" | "nao_ligado" | "sempre";

export interface FormaDeEntrar {
  chave: "google" | "apple" | "codigo_email";
  titulo: string;
  texto: string;
  estado: EstadoFormaDeEntrar;
  rotuloEstado: string;
}

const SOCIAIS = [
  { chave: "google", titulo: "Google" },
  { chave: "apple", titulo: "Apple" },
] as const;

export function formasDeEntrar(p: {
  identidades: readonly IdentidadeDaConta[] | null | undefined;
  google: boolean;
  apple: boolean;
  emailDaConta: string | null;
}): FormaDeEntrar[] | null {
  if (!Array.isArray(p.identidades)) return null;
  const lista: FormaDeEntrar[] = [];
  for (const s of SOCIAIS) {
    const ligacao = p.identidades.find((i) => i?.provider === s.chave);
    if (ligacao) {
      const bruto = ligacao.identity_data?.email;
      const email = typeof bruto === "string" ? bruto.trim() : "";
      lista.push({ chave: s.chave, titulo: s.titulo, texto: email ? `Ligado a ${email}` : "Ligado a esta conta.", estado: "ligado", rotuloEstado: "Ligado" });
    } else if (p[s.chave]) {
      lista.push({ chave: s.chave, titulo: s.titulo, texto: `Entrar com a conta ${s.titulo}.`, estado: "nao_ligado", rotuloEstado: "Não ligado" });
    }
  }
  if (p.emailDaConta) {
    lista.push({ chave: "codigo_email", titulo: "Código por e-mail", texto: `Um código de uso único para ${p.emailDaConta}.`, estado: "sempre", rotuloEstado: "Sempre disponível" });
  }
  return lista;
}

export const TEXTO_FORMAS_DE_ENTRAR = "As maneiras de entrar nesta conta. Pode ter mais do que uma.";
export const TEXTO_FORMAS_SO_LEITURA = "Por enquanto, esta lista só mostra as formas ligadas: ligar ou desligar o Google ou a Apple ainda não é feito por aqui.";
