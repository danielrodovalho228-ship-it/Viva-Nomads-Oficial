/**
 * Integrações pagas (Asaas, ZapSign, CAF): o "modo demonstração" (resultado
 * simulado quando falta a chave) SÓ existe fora de produção. Em produção, sem
 * a chave, a integração recusa com IntegracaoNaoConfigurada — a rota responde
 * 503 "Integração não configurada", nunca um "sucesso" simulado.
 *
 * Produção = VERCEL_ENV "production" (definida pela Vercel em tempo de execução).
 * Local e Preview seguem com a simulação.
 */
export class IntegracaoNaoConfigurada extends Error {
  readonly servico: string;
  constructor(servico: string) {
    super(`Integração não configurada: ${servico}`);
    this.servico = servico;
    this.name = "IntegracaoNaoConfigurada";
  }
}

export function emProducao(env: Record<string, string | undefined> = process.env): boolean {
  return env.VERCEL_ENV === "production";
}

/**
 * E1271 — na Vercel e fora de produção (o site de testes, as prévias, um ambiente próprio). A fonte ÚNICA da condição
 * que fecha a indexação (o X-Robots-Tag do next.config e o robots.txt). O laboratório local (sem VERCEL_ENV) fica fora.
 */
export function foraDeProducaoNaVercel(env: Record<string, string | undefined> = process.env): boolean {
  return !!env.VERCEL_ENV && !emProducao(env);
}

/** Chame no ramo "sem chave": em produção lança; fora dela, libera a simulação. */
export function exigirChaveEmProducao(servico: string): void {
  if (emProducao()) throw new IntegracaoNaoConfigurada(servico);
}

export const MSG_NAO_CONFIGURADA = "Integração não configurada.";

/**
 * LABORATÓRIO DE TESTES: com INTEGRACOES_SIMULADAS=on, TODAS as integrações
 * (e-mail, WhatsApp, Asaas, ZapSign, CAF, IA) ficam como "sem chave" mesmo que
 * alguma chave exista — nada sai para a rede — e cada envio que "teria
 * acontecido" vira uma linha JSON em LAB_OUTBOX, para os testes conferirem.
 * NUNCA vale em produção (VERCEL_ENV=production): lá é ignorado, e o
 * next.config recusa o build com a chave ligada.
 */
export function integracoesSimuladas(): boolean {
  return process.env.INTEGRACOES_SIMULADAS === "on" && !emProducao();
}

/**
 * E1271 — O CADASTRO FECHADO do ambiente de testes: com CADASTRO_FECHADO=on nenhuma conta nasce fora da semente (o
 * código de entrada não cria, a porta de QA só cria em @teste.vivanomads.test, nenhuma ligação mágica para um e-mail
 * sem conta). NUNCA vale em produção, no mesmo molde de integracoesSimuladas().
 */
export function cadastroFechado(): boolean {
  return process.env.CADASTRO_FECHADO === "on" && !emProducao();
}

/** E1271 (P3.4) — o bucket privado da caixa simulada do ambiente de testes (a semente cria-o). */
export const BUCKET_CAIXA = "lab-caixa";

/** A escrita na caixa do Storage. Um objecto (e não uma função solta) para os testes a trocarem. */
export const caixaSimulada = {
  async gravar(caminho: string, corpo: string): Promise<void> {
    const { createAdminClient } = await import("./supabase/admin.ts");
    const admin = createAdminClient();
    if (!admin) return;
    await admin.storage.from(BUCKET_CAIXA).upload(caminho, corpo, { contentType: "application/json", upsert: false });
  },
};

/**
 * Registra o que teria sido enviado. Com LAB_OUTBOX (o laboratório): uma linha JSONL no ficheiro. Sem ele (o site de
 * testes na Vercel, que não tem disco): um JSON por envio no bucket privado lab-caixa. Fora da simulação (e sempre em
 * produção): nada. Uma falha aqui nunca derruba quem envia.
 */
export async function registrarSimulado(servico: string, dados: Record<string, unknown>): Promise<void> {
  if (!integracoesSimuladas()) return;
  const em = new Date().toISOString();
  const arquivo = process.env.LAB_OUTBOX;
  if (arquivo) {
    const { appendFile } = await import("node:fs/promises");
    await appendFile(arquivo, JSON.stringify({ servico, em, ...dados }) + "\n", "utf8").catch(() => undefined);
    return;
  }
  const caminho = `${servico}/${em}-${Math.random().toString(36).slice(2, 10)}.json`;
  await caixaSimulada.gravar(caminho, JSON.stringify({ servico, em, ...dados })).catch(() => undefined);
}
