#!/usr/bin/env node
/*
  Z-067 (Gerente) — a estadia do Zeus fica COMPLETA: assinada e com a prova da assinatura no dossiê, no estado exacto em
  que um contrato assinado de verdade a deixa. A semente cria-a POR ASSINAR; este passo (o seguinte do workflow
  semear-teste.yml) assina-a pelo fluxo REAL do site de testes, com as duas contas do elenco: entra por senha, abre a
  página do contrato, pede o código, lê-o na caixa simulada (o bucket lab-caixa do projeto de TESTES), aceita e envia.
  O servidor faz o resto como sempre: congela as regras, grava o registo com o hash do resumo e as datas.
  No fim confere o dossiê: as duas datas, os dois registos com o hash e as regras congeladas.

  Cercas: só o banco de TESTE_SUPABASE_URL (nunca o de produção, comparado com PRODUCAO_SUPABASE_HOST); só a estadia do
  Imóvel 7; o contrato-semente VN-CT-9CC98299 é recusado; nenhum código nem segredo entra no registo. Idempotente: a
  estadia já assinada não abre o browser.

  Uso (o workflow semear-teste.yml):
    TESTE_SUPABASE_URL=… TESTE_SUPABASE_SERVICE_ROLE_KEY=… TESTE_SENHA=… PRODUCAO_SUPABASE_HOST=… \
    [TESTE_VERCEL_BYPASS=…] node scripts/teste/assinar-estadia.mjs
*/
import { fileURLToPath } from "node:url";
import { IMOVEIS_DA_SEMENTE, travaDaSemente } from "./elenco.mjs";
import { lerCaixa } from "./ler-caixa.mjs";
import { SITE_TESTE } from "./rotinas.mjs";

/** O assunto do e-mail do código (src/lib/notifications/assuntos.ts, ASSUNTOS.codigoAssinatura). */
export const ASSUNTO_DO_CODIGO = "Seu código para assinar o contrato";
/** O contrato-semente do Imóvel 4: fica INTOCADO. */
const CONTRATO_SEMENTE = "9CC98299";
const vnct = (id) => `VN-CT-${String(id).slice(0, 8).toUpperCase()}`;

/** As recusas (vazio = pode correr): a trava da semente (banco de testes, nunca produção, a senha) e a chave de serviço. */
export function travaDaAssinatura(env) {
  const erros = travaDaSemente(env);
  if (!env.TESTE_SUPABASE_SERVICE_ROLE_KEY) erros.push("falta TESTE_SUPABASE_SERVICE_ROLE_KEY");
  return erros;
}

/** A estadia a assinar pelo site: a única da semente marcada com assinarPeloSite. */
export function alvoDaAssinatura(imoveis) {
  const alvos = imoveis.filter((i) => i.assinarPeloSite);
  if (alvos.length !== 1) throw new Error(alvos.length ? "mais de uma estadia a assinar pelo site" : "nenhuma estadia a assinar pelo site na semente");
  const [im] = alvos;
  return { titulo: im.titulo, proprietario: im.dono, inquilino: im.contratoCom };
}

/** O código de 6 dígitos do e-mail de assinatura: o número que vem logo antes de "Se não foi você" (montar-email.ts). */
export function codigoDoCorpo(corpo) {
  const m = /(?:^|\s)(\d{6})\s+Se não foi você/.exec(String(corpo ?? ""));
  return m ? m[1] : null;
}

const assinou = (contrato, registos, papel) =>
  !!(papel === "inquilino" ? contrato.assinado_inquilino_em : contrato.assinado_proprietario_em) && registos.some((r) => r.papel === papel);

/** Quem falta assinar, pela ordem: o inquilino e depois o proprietário. */
export function quemFaltaAssinar(contrato, registos) {
  return ["inquilino", "proprietario"].filter((p) => !assinou(contrato, registos, p));
}

/** O que falta ao dossiê para ser o de um contrato assinado de verdade (vazio = completo). */
export function conferirAssinada(contrato, registos) {
  const erros = [];
  if (!contrato.assinado_inquilino_em) erros.push("falta a data da assinatura do inquilino");
  if (!contrato.assinado_proprietario_em) erros.push("falta a data da assinatura do proprietário");
  if (!registos.length) erros.push("nenhum registo de assinatura no dossiê (contrato_assinaturas)");
  for (const papel of ["inquilino", "proprietario"]) {
    const r = registos.filter((x) => x.papel === papel);
    if (registos.length && !r.length) erros.push(`falta o registo de assinatura do ${papel}`);
    if (r.some((x) => !String(x.hash_documento ?? "").trim())) erros.push(`o registo do ${papel} está sem o hash do resumo`);
  }
  if (contrato.pets_regras_congeladas == null) erros.push("as regras do contrato não ficaram congeladas");
  return erros;
}

/**
 * Assina a estadia pelo site, parte a parte, e confere o dossiê.
 * @param {{ porto: { acharEstadia: (titulo: string) => Promise<string | null>, garantirInstrucoes: (id: string) => Promise<boolean>, lerEstado: (id: string) => Promise<{ contrato: any, registos: any[] }>, lerCodigo: (email: string, desde: string) => Promise<string | null> }, navegador: { assinar: (email: string, caminho: string, obterCodigo: () => Promise<string>) => Promise<void> }, alvo: { titulo: string, proprietario: string, inquilino: string }, log?: (s: string) => void }} p
 */
export async function assinarEstadia({ porto, navegador, alvo, log = () => undefined }) {
  const id = await porto.acharEstadia(alvo.titulo);
  if (!id) throw new Error(`a estadia "${alvo.titulo}" não existe: corra a semente primeiro`);
  if (vnct(id).endsWith(CONTRATO_SEMENTE)) throw new Error(`recusado: ${vnct(id)} é o contrato-semente e fica intocado`);
  let { contrato, registos } = await porto.lerEstado(id);
  const faltam = quemFaltaAssinar(contrato, registos);
  if (!faltam.length) {
    log(`· ${vnct(id)} já assinado pelas duas partes: nada a fazer`);
  } else {
    if (await porto.garantirInstrucoes(id)) log(`✓ instruções de entrada do proprietário em ${vnct(id)}`);
    for (const papel of faltam) {
      const email = papel === "inquilino" ? alvo.inquilino : alvo.proprietario;
      const caminho = papel === "inquilino" ? `/dashboard/locacoes/${id}` : `/dashboard/contratos/${id}`;
      // Dois minutos de folga: a hora do envio é a do servidor do site, não a desta máquina.
      const desde = new Date(Date.now() - 120_000).toISOString();
      await navegador.assinar(email, caminho, async () => {
        const codigo = await porto.lerCodigo(email, desde);
        if (!codigo) throw new Error(`o código de assinatura do ${papel} não chegou à caixa simulada`);
        return codigo;
      });
      log(`✓ ${papel} assinou ${vnct(id)} pelo site`);
    }
    ({ contrato, registos } = await porto.lerEstado(id));
  }
  const erros = conferirAssinada(contrato, registos);
  if (erros.length) throw new Error(`${vnct(id)}: ${erros.join("; ")}`);
  log(`✓ ${vnct(id)} assinado: as duas datas, ${registos.length} registos com o hash do resumo e as regras congeladas`);
  return { contrato: vnct(id) };
}

const esperar = (ms) => new Promise((r) => setTimeout(r, ms));

/** O banco de testes (chave de serviço). */
function portoSupabase(admin) {
  const falha = (o, error) => {
    if (error) throw new Error(`${o}: ${error.message ?? error}`);
  };
  return {
    async acharEstadia(titulo) {
      const { data: im, error } = await admin.from("properties").select("id").eq("title", titulo).maybeSingle();
      falha("achar imóvel", error);
      if (!im) return null;
      const { data, error: e2 } = await admin.from("contratos").select("id").eq("property_id", im.id).neq("status", "cancelado").limit(1);
      falha("achar contrato", e2);
      return data?.[0]?.id ?? null;
    },
    // O site recusa a assinatura sem as instruções de entrada do proprietário (motivoFaltamInstrucoes): as de um
    // proprietário de verdade, gravadas só se ainda não houver nenhuma.
    async garantirInstrucoes(id) {
      const { data, error } = await admin.from("contratos_checkin").select("contrato_id").eq("contrato_id", id).maybeSingle();
      falha("ler instruções", error);
      if (data) return false;
      const { error: e2 } = await admin.from("contratos_checkin").insert({ contrato_id: id, horario: "14:00", instrucoes: "Chave na portaria, em nome do morador.", plantao: "11999990067" });
      falha("gravar instruções", e2);
      return true;
    },
    async lerEstado(id) {
      const { data: contrato, error } = await admin.from("contratos").select("assinado_inquilino_em, assinado_proprietario_em, pets_regras_congeladas").eq("id", id).single();
      falha("ler contrato", error);
      const { data: registos, error: e2 } = await admin.from("contrato_assinaturas").select("papel, hash_documento").eq("contrato_id", id);
      falha("ler registos", e2);
      return { contrato, registos: registos ?? [] };
    },
    async lerCodigo(email, desde) {
      for (let i = 0; i < 45; i++) {
        const [envio] = await lerCaixa({ storage: admin.storage, para: email, assunto: ASSUNTO_DO_CODIGO, quantidade: 1 });
        if (envio && String(envio.em ?? "") >= desde) {
          const codigo = codigoDoCorpo(envio.corpo);
          if (codigo) return codigo;
        }
        await esperar(2000);
      }
      return null;
    },
  };
}

/** O browser contra o site de testes (com o bypass da parede da Vercel, se houver). */
async function navegadorPlaywright({ senha, bypass }) {
  const { chromium } = await import("playwright");
  const browser = await chromium.launch();
  return {
    browser,
    async assinar(email, caminho, obterCodigo) {
      const ctx = await browser.newContext({ baseURL: SITE_TESTE, extraHTTPHeaders: bypass ? { "x-vercel-protection-bypass": bypass } : {} });
      try {
        const page = await ctx.newPage();
        await page.goto("/auth?senha=1", { waitUntil: "domcontentloaded" });
        await page.waitForLoadState("networkidle", { timeout: 10_000 }).catch(() => undefined);
        for (let i = 0; i < 4 && !/\/dashboard/.test(new URL(page.url()).pathname); i++) {
          await page.locator('input[name="email"], input[type="email"]').first().fill(email);
          await page.locator('input[name="password"], input[type="password"]').first().fill(senha);
          await page.locator("form").getByRole("button", { name: /^entrar$/i }).click();
          await page.waitForURL(/\/dashboard/, { timeout: 15_000 }).catch(() => undefined);
        }
        if (!/\/dashboard/.test(new URL(page.url()).pathname)) throw new Error(`${email} não entrou no site de testes`);
        await page.evaluate(() => localStorage.setItem("vivanomads-role-asked", "1"));
        await page.goto(caminho, { waitUntil: "domcontentloaded" });
        await page.getByTestId("form-assinar").waitFor({ timeout: 30_000 });
        await page.getByTestId("assinar-pedir-codigo").click();
        await page.getByTestId("assinar-codigo-enviado").waitFor({ timeout: 45_000 });
        const codigo = await obterCodigo();
        await page.getByTestId("assinar-aceite").check();
        await page.getByTestId("assinar-codigo").fill(codigo);
        await page.getByTestId("assinar-enviar").click();
        await page.getByTestId("form-assinar").waitFor({ state: "detached", timeout: 45_000 });
      } finally {
        await ctx.close();
      }
    },
  };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const env = process.env;
  const erros = travaDaAssinatura(env);
  for (const e of erros) console.error(`::error::assinar a estadia: ${e}`);
  if (erros.length) process.exit(1);
  let nav;
  try {
    const { createClient } = await import("@supabase/supabase-js");
    const admin = createClient(env.TESTE_SUPABASE_URL, env.TESTE_SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
    nav = await navegadorPlaywright({ senha: env.TESTE_SENHA, bypass: env.TESTE_VERCEL_BYPASS || undefined });
    await assinarEstadia({ porto: portoSupabase(admin), navegador: nav, alvo: alvoDaAssinatura(IMOVEIS_DA_SEMENTE), log: (s) => console.log(s) });
    console.log("✅ estadia da Z-067 assinada pelo site, com a prova no dossiê");
  } catch (e) {
    console.error(`::error::assinar a estadia: ${e instanceof Error ? e.message.split("\n")[0] : "erro"}`);
    process.exitCode = 1;
  } finally {
    await nav?.browser.close().catch(() => undefined);
  }
}
