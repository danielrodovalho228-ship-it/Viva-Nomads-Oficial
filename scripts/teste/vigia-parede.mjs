#!/usr/bin/env node
/*
  E1281 (ORDENS-DUET 1620 e 1621) — a vigia da parede do ambiente de testes: uma leitura ANÓNIMA (sem credencial nem
  bypass) ao endereço do ambiente de testes tem de dar com a parede da Vercel: um redirecionamento para um endereço da
  Vercel (hoje, 01/12 às 22:38Z, um 302 para vercel.com/sso-api — ORDEM-DUET 1622) ou um 401. É a prova diária de que a
  parede gratuita (a proteção da Vercel) continua de pé. Se o endereço responder sem a parede (200 a servir o site, ou um
  redirecionamento que não vai para a Vercel), é achado CRÍTICO: uma linha de registo e a corrida vermelha.

  Uso: node scripts/teste/vigia-parede.mjs
*/
import { fileURLToPath } from "node:url";
import { SITE_TESTE } from "./rotinas.mjs";

/** Puro: a parede está de pé? Um 401, ou um redirecionamento (3xx) para um host da Vercel (vercel.com ou *.vercel.com). */
export function paredeDePe({ status, location }) {
  if (status === 401) return true;
  if (!(status >= 300 && status < 400) || !location) return false;
  try {
    const h = new URL(location).hostname.toLowerCase();
    return h === "vercel.com" || h.endsWith(".vercel.com");
  } catch {
    return false;
  }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  let r = null;
  try {
    r = await fetch(`${SITE_TESTE}/`, { redirect: "manual" });
  } catch (e) {
    console.log(`::error title=Vigia da parede::não consegui ler ${SITE_TESTE} (${e instanceof Error ? e.message.split("\n")[0] : "erro"})`);
    process.exit(1);
  }
  const location = r.headers.get("location");
  if (!paredeDePe({ status: r.status, location })) {
    console.log(`::error title=CRÍTICO — a parede do ambiente de testes caiu::${SITE_TESTE} respondeu ${r.status}${location ? ` → ${new URL(location, SITE_TESTE).hostname}` : ""} a uma leitura anónima, sem a parede da Vercel (nem 401 nem redirecionamento para a Vercel).`);
    process.exit(1);
  }
  console.log(`✓ a parede do ambiente de testes está de pé: ${r.status}${location ? " para o login da Vercel" : ""}`);
}
