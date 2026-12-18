#!/usr/bin/env node
/*
  E1416, item 22 (Gerente, 18/12): os e-mails que o PRÓPRIO Supabase envia (os 6 modelos de conta) também são lidos
  por dentro no laboratório. O Supabase local usa os modelos da casa (supabase/config.toml → supabase/templates) e o
  Mailpit fica ligado (scripts/lab/subir-supabase.sh). Depois dos testes, este comando:
    1. pede ao Supabase local cada um dos 6 envios (confirmação de cadastro, código de acesso, redefinir senha, convite,
       reautenticação, troca de e-mail), com contas descartáveis @lab.vivanomads.test;
    2. lê no Mailpit cada e-mail que chegou, POR DENTRO (o HTML que o Supabase renderizou), reconhece o modelo pela imagem
       de topo e aplica faltasDoModelo1Supabase (a regra do Modelo 1 para o e-mail renderizado pelo Go).

  Uso: node scripts/lab/emails-supabase-por-dentro.mjs <API do Supabase> <Mailpit> [relatório .md]
       node scripts/lab/emails-supabase-por-dentro.mjs --so-ler <Mailpit> [relatório .md]   (só lê; não dispara)
       As chaves vêm do ambiente do laboratório: NEXT_PUBLIC_SUPABASE_ANON_KEY e SUPABASE_SERVICE_ROLE_KEY.
  Sai 1 se algum e-mail estiver fora do Modelo 1, se faltar algum dos 6 modelos, ou se o Supabase/Mailpit não responder.
  O relatório leva só o assunto, o modelo e o que falta: nunca o destinatário, o corpo nem o código.
*/
import { randomBytes } from "node:crypto";
import { appendFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { faltasDoModelo1Supabase } from "../../src/lib/testes/faltas-modelo1.ts";

/** Cada modelo (o ficheiro em supabase/templates) e a sua imagem de topo, que o identifica no e-mail renderizado. */
export const TIPOS_SUPABASE = {
  "confirmar-cadastro": "confirmar-cadastro.jpg",
  "codigo-de-acesso": "link-de-acesso.jpg",
  "redefinir-senha": "redefinir-senha.jpg",
  convite: "convite.jpg",
  reautenticacao: "reautenticacao.jpg",
  "trocar-email": "trocar-email.jpg",
};

const tipoDoHtml = (html) => Object.keys(TIPOS_SUPABASE).find((k) => html.includes(`/media/email/${TIPOS_SUPABASE[k]}`)) ?? null;

export async function lerMailpit(base) {
  const raiz = String(base).replace(/\/$/, "");
  const l = await fetch(`${raiz}/api/v1/messages`);
  if (!l.ok) throw new Error(`a lista do Mailpit não se lê (${l.status})`);
  const { messages = [] } = await l.json();
  const fora = [];
  const tipos = new Set();
  let lidos = 0;
  for (const { ID } of messages) {
    const r = await fetch(`${raiz}/api/v1/message/${encodeURIComponent(ID)}`);
    if (!r.ok) throw new Error(`o e-mail ${ID} não se lê (${r.status})`);
    const m = await r.json();
    const html = String(m.HTML ?? "");
    lidos += 1;
    const tipo = tipoDoHtml(html);
    if (tipo) tipos.add(tipo);
    const faltas = [...(tipo ? [] : ["modelo da casa (imagem de topo desconhecida)"]), ...faltasDoModelo1Supabase(html)];
    if (faltas.length) fora.push({ assunto: String(m.Subject ?? ""), faltas });
  }
  const faltam = Object.keys(TIPOS_SUPABASE).filter((k) => !tipos.has(k));
  return { lidos, tipos: [...tipos].sort(), faltam, fora };
}

/** Pede ao Supabase os 6 envios. d = { admin, anon: () => cliente novo, esperar(ms), sufixo }. Devolve os modelos pedidos. */
export async function dispararSupabase(d) {
  const feitos = [];
  const passo = async (tipo, r) => {
    const { error } = await r;
    if (error) throw new Error(`${tipo}: ${error.message ?? error}`);
  };
  const email = (k) => `supabase.${k}.${d.sufixo}@lab.vivanomads.test`;
  const senha = `Lab-${randomBytes(12).toString("hex")}`;

  // Confirmação de cadastro: conta por confirmar e o reenvio do cadastro (o laboratório entra sem confirmação).
  await passo("confirmar-cadastro", d.admin.auth.admin.createUser({ email: email("pendente"), email_confirm: false }));
  await passo("confirmar-cadastro", d.anon().auth.resend({ type: "signup", email: email("pendente") }));
  feitos.push("confirmar-cadastro");

  // Código de acesso (Magic link), redefinir senha, reautenticação e troca de e-mail: uma conta confirmada.
  const conta = email("conta");
  await passo("codigo-de-acesso", d.admin.auth.admin.createUser({ email: conta, password: senha, email_confirm: true }));
  await d.esperar(1100);
  await passo("codigo-de-acesso", d.anon().auth.signInWithOtp({ email: conta, options: { shouldCreateUser: false } }));
  feitos.push("codigo-de-acesso");
  await d.esperar(1100);
  await passo("redefinir-senha", d.anon().auth.resetPasswordForEmail(conta));
  feitos.push("redefinir-senha");

  await passo("convite", d.admin.auth.admin.inviteUserByEmail(email("convite")));
  feitos.push("convite");

  const sessao = d.anon();
  await passo("reautenticacao", sessao.auth.signInWithPassword({ email: conta, password: senha }));
  await d.esperar(1100);
  await passo("reautenticacao", sessao.auth.reauthenticate());
  feitos.push("reautenticacao");
  await d.esperar(1100);
  await passo("trocar-email", sessao.auth.updateUser({ email: email("novo") }));
  feitos.push("trocar-email");
  return feitos;
}

function relatorio(r) {
  const linhas = [
    "### E-mails do Supabase lidos por dentro (E1416)",
    "",
    `Lidos ${r.lidos} · modelos ${r.tipos.length} de ${Object.keys(TIPOS_SUPABASE).length} · fora do Modelo 1 ${r.fora.length}`,
  ];
  for (const k of r.faltam) linhas.push("", `❌ faltou o modelo ${k}`);
  if (r.fora.length) {
    linhas.push("", "❌ fora do Modelo 1:", "", "| Assunto | O que falta |", "|---|---|");
    for (const f of r.fora) linhas.push(`| ${f.assunto.replace(/\|/g, "/")} | ${f.faltas.join("; ")} |`);
  }
  return linhas.join("\n") + "\n";
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const soLer = process.argv[2] === "--so-ler";
  const [api, mailpit, saida] = soLer ? [null, process.argv[3], process.argv[4]] : process.argv.slice(2);
  const esperar = (ms) => new Promise((ok) => setTimeout(ok, ms));
  if (!soLer) {
    try {
      await fetch(`${mailpit}/api/v1/messages`, { method: "DELETE" });
      const { createClient } = await import("@supabase/supabase-js");
      const op = { auth: { persistSession: false, autoRefreshToken: false } };
      const admin = createClient(api, process.env.SUPABASE_SERVICE_ROLE_KEY, op);
      const anon = () => createClient(api, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY, op);
      await dispararSupabase({ admin, anon, esperar, sufixo: `${Date.now()}` });
    } catch (e) {
      console.log(`::error::E-mails do Supabase (E1416): o disparo falhou (${e instanceof Error ? e.message : e})`);
      process.exit(1);
    }
  }
  let r;
  try {
    // O Mailpit recebe por SMTP: dá-lhe até 10 s para os 6 modelos chegarem.
    for (let i = 0; i < (soLer ? 1 : 10); i++) {
      if (!soLer) await esperar(1000);
      r = await lerMailpit(mailpit);
      if (!r.faltam.length) break;
    }
  } catch (e) {
    console.log(`::error::E-mails do Supabase (E1416): o Mailpit não respondeu (${e instanceof Error ? e.message : e})`);
    process.exit(1);
  }
  const md = relatorio(r);
  process.stdout.write(md);
  if (saida) writeFileSync(saida, md);
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, md);
  if (r.fora.length || r.faltam.length) {
    console.log(`::error::E-mails do Supabase (E1416): ${r.fora.length} fora do Modelo 1, ${r.faltam.length} modelo(s) em falta`);
    process.exit(1);
  }
}
