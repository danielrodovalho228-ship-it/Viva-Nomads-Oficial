/**
 * LOGIN-APPLE — quais botões de login social a entrada mostra. Parte PURA (sem process.env): a página passa as flags
 * LOGIN_GOOGLE_ATIVO e LOGIN_APPLE_ATIVO (src/lib/flags.ts), e o teste passa ligado/desligado.
 *
 * - Flag da Apple desligada (o padrão; NEXT_PUBLIC_LOGIN_APPLE_ATIVO não existe na Vercel): a lista é a de hoje.
 * - Flag ligada: "Continuar com a Apple" vem logo abaixo do Google (E1311, matriz V1 da Pista 3: Google → Apple → "ou").
 *   A Apple pede destaque igual ao dos outros provedores (App Review 4.8 e Human Interface Guidelines): o botão tem a
 *   mesma largura e altura, é preto, com a maçã e o texto localizado oficial.
 * - No aplicativo (noApp, ORDEM-DUET-1762): nenhum botão social, com as flags ligadas ou não. A entrada no app é pelo
 *   código por e-mail.
 * - Ainda sem saber se é o aplicativo (noApp null, o primeiro desenho; ORDEM-DUET-1766): nenhum botão.
 */
export type ProvedorSocial = "apple" | "google";

export function provedoresSociais(flags: { google: boolean; apple: boolean; noApp?: boolean | null }): ProvedorSocial[] {
  const lista: ProvedorSocial[] = [];
  if (flags.noApp === true || flags.noApp === null) return lista;
  if (flags.google) lista.push("google");
  if (flags.apple) lista.push("apple");
  return lista;
}

/**
 * E1429 — o clique só segue com a flag do provedor ligada (a Apple: NEXT_PUBLIC_LOGIN_APPLE_ATIVO, só em produção; o
 * site de testes recusa o build com ela, next.config O1). Mesmo que alguém force o botão na tela, sem a flag nada sai.
 */
export function provedorLigado(provedor: ProvedorSocial, flags: { google: boolean; apple: boolean }): boolean {
  return provedor === "google" ? flags.google : flags.apple;
}

/** E1429 — o pedido ao Supabase no site: o provedor escolhido no botão, com a volta para /auth/callback. */
export function pedidoOAuthDaWeb(provedor: ProvedorSocial, redirectTo: string): { provider: ProvedorSocial; options: { redirectTo: string } } {
  return { provider: provedor, options: { redirectTo } };
}

/**
 * E1311 (condição 2 do coordenador) — o que o bloco social desenha, para qualquer combinação de flags: o divisor "ou"
 * só com algum botão (sem nenhum, a tela fica só com o e-mail, sem buraco) e o aviso do e-mail só com o Google.
 */
export function blocoSocial(sociais: ProvedorSocial[]): { divisor: boolean; botoes: ProvedorSocial[]; avisoGoogle: boolean } {
  return { divisor: sociais.length > 0, botoes: [...sociais], avisoGoogle: sociais.includes("google") };
}

/** Texto do botão: o título localizado da Apple para pt-BR ("Continue with Apple"). */
export const ROTULO_APPLE = "Continuar com a Apple";

/** Texto do botão do Google (E1311, matriz V1): o rótulo oficial em pt-BR ("Continue with Google"). */
export const ROTULO_GOOGLE = "Continuar com o Google";
