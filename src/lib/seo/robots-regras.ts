import { foraDeProducaoNaVercel } from "../integracoes.ts";

/*
  Regras do robots.txt, sem dependências do app (testáveis com node --test).
  Buscadores de IA liberados de forma explícita (ordem 9f68d9d3); as áreas
  privadas continuam bloqueadas para todos.
*/
export const AREAS_PRIVADAS = [
  "/dashboard",
  "/admin",
  "/auth",
  "/api",
  "/simulacao",
  "/roi",
  "/modelodenegocio",
  "/socios",
  "/decisao",
  "/tributario",
  "/acesso-socios",
  "/dev",
];

export const BOTS_DE_IA = ["GPTBot", "OAI-SearchBot", "ChatGPT-User", "ClaudeBot", "PerplexityBot", "Google-Extended"];

type RegraRobots = { userAgent: string | string[]; allow?: string; disallow: string | string[] };

/**
 * E1271 (P3.2) — as regras do robots.txt. Num ambiente da Vercel que não é produção (o site de testes, as prévias)
 * fecha tudo; em produção e no laboratório local, as de sempre.
 */
export function regrasDoRobots(env: Record<string, string | undefined>): RegraRobots[] {
  if (foraDeProducaoNaVercel(env)) return [{ userAgent: "*", disallow: "/" }];
  return [
    // Buscadores de IA liberados de forma explícita (ordem 9f68d9d3). Um grupo
    // próprio repete o bloqueio das áreas privadas: nos robots.txt, o bot que
    // tem grupo nomeado ignora o grupo "*".
    { userAgent: BOTS_DE_IA, allow: "/", disallow: AREAS_PRIVADAS },
    { userAgent: "*", allow: "/", disallow: AREAS_PRIVADAS },
  ];
}
