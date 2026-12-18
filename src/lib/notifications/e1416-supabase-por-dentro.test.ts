/*
  E1416, item 22 (Gerente, 18/12): os e-mails que o PRÓPRIO Supabase envia (os 6 modelos de conta) também são lidos por
  dentro no laboratório, não só conferidos no html montado (C1 de e1416-casca-unica):
   S1 o Supabase local usa os 6 modelos da casa (config.toml, com o assunto e o ficheiro de templatesSupabase) e o
      Mailpit fica ligado no laboratório (subir-supabase.sh não o exclui);
   S2 a regra para o e-mail que o Supabase RENDERIZOU: o Go tira os comentários HTML (a marca <!--vn:conteudo--> não
      chega), por isso "uma só casca" passa a ser um <body> e um só cartão vn-card; e nenhuma variável {{ }} por preencher;
   S3 a leitura no Mailpit lê cada e-mail por dentro, reconhece o modelo pela imagem de topo e diz qual dos 6 faltou;
   S4 o comando sai com erro se algum ficar fora do Modelo 1, se faltar algum dos 6 ou se o Mailpit não responder;
      o relatório nunca leva o destinatário;
   S5 o disparo pede ao Supabase cada um dos 6 envios (confirmação de cadastro, código de acesso, redefinir senha,
      convite, reautenticação e troca de e-mail);
   S6 o laboratório (crítico e noturno) corre a leitura do Supabase depois dos testes.
  Roda: node --test src/lib/notifications/e1416-supabase-por-dentro.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { readFileSync } from "node:fs";
import { createServer, type Server } from "node:http";
import { templatesSupabase } from "./templates-supabase.ts";
import * as regra from "../testes/faltas-modelo1.ts";

const RAIZ = new URL("../../../", import.meta.url);
const ler = (rel: string) => readFileSync(new URL(rel, RAIZ), "utf8");
const leitor = (await import("../../../scripts/lab/emails-supabase-por-dentro.mjs").catch(() => null)) as null | {
  TIPOS_SUPABASE: Record<string, string>;
  lerMailpit: (base: string) => Promise<{ lidos: number; tipos: string[]; faltam: string[]; fora: { assunto: string; faltas: string[] }[] }>;
  dispararSupabase: (d: unknown) => Promise<string[]>;
};
const faltasSupabase =
  (regra as { faltasDoModelo1Supabase?: (h: string) => string[] }).faltasDoModelo1Supabase ?? (() => assert.fail("faltasDoModelo1Supabase não existe"));

/** O nome do modelo no painel → a secção do config.toml do Supabase local. */
const SECCAO: Record<string, string> = {
  "Confirm signup": "confirmation",
  "Reset password": "recovery",
  "Change email address": "email_change",
  "Invite user": "invite",
  "Magic link": "magic_link",
  Reauthentication: "reauthentication",
};

/** Como o GoTrue entrega: sem os comentários HTML e com as variáveis preenchidas. */
const renderizar = (h: string) =>
  h
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/\{\{ \.Token \}\}/g, "123456")
    .replace(/\{\{ \.TokenHash \}\}/g, "abc")
    .replace(/\{\{ \.SiteURL \}\}/g, "http://localhost:3123")
    .replace(/\{\{ \.NewEmail \}\}/g, "novo@exemplo.test");

test("S1 o Supabase local usa os 6 modelos da casa e o Mailpit fica ligado no laboratório", () => {
  const cfg = ler("supabase/config.toml");
  const ts = templatesSupabase();
  assert.equal(ts.length, 6);
  for (const t of ts) {
    const k = SECCAO[t.modelo];
    assert.ok(k, `modelo sem secção: ${t.modelo}`);
    const bloco = cfg.match(new RegExp(`\\n\\[auth\\.email\\.template\\.${k}\\]\\n([^[]*)`))?.[1] ?? "";
    assert.match(bloco, new RegExp(`^subject = "${t.assunto}"$`, "m"), `${k}: assunto`);
    assert.match(bloco, new RegExp(`^content_path = "\\./supabase/templates/${t.arquivo.replace(".", "\\.")}"$`, "m"), `${k}: ficheiro`);
    assert.equal(ler(`supabase/templates/${t.arquivo}`).trimEnd(), t.html.trimEnd(), `${t.arquivo} está gerado do código`);
  }
  assert.match(cfg, /\n\[local_smtp\]\nenabled = true\n/);
  const excluir = ler("scripts/lab/subir-supabase.sh").match(/^EXCLUIR="([^"]*)"/m)?.[1] ?? "";
  assert.ok(excluir.includes("studio"), "a lista de exclusões continua lá");
  assert.ok(!excluir.split(",").includes("mailpit"), "o Mailpit sobe no laboratório");
});

test("S2 a regra do e-mail renderizado pelo Supabase: um só cartão, sem variável por preencher, sem cor antiga", () => {
  for (const t of templatesSupabase()) {
    assert.deepEqual(faltasSupabase(renderizar(t.html)), [], t.arquivo);
    assert.deepEqual(faltasSupabase(t.html.replace(/\{\{ \.[A-Za-z]+ \}\}/g, "x")), [], `${t.arquivo}: com as marcas também passa`);
  }
  const h = renderizar(templatesSupabase()[0].html);
  assert.ok(faltasSupabase(h.replace("123456", "{{ .Token }}")).includes("variável do modelo por preencher"));
  assert.ok(faltasSupabase(h.replace('class="vn-card"', 'class="vn-card" data-a').replace("</body>", '<table class="vn-card"></table></body>')).includes("um só cartão vn-card"));
  assert.ok(faltasSupabase(h.replace("<body", "<div").replace("</body>", "</div>")).includes("um só <body>"), "sem <body> reprova");
  // Pista 3 (#4860, Z3): "um só cartão" vale para os dois lados: dois cartões reprovam e NENHUM cartão também.
  const semCartao = h.replace(/class="vn-card"/g, 'class="outro"');
  assert.equal((semCartao.match(/class="vn-card"/g) ?? []).length, 0);
  assert.ok(faltasSupabase(semCartao).includes("um só cartão vn-card"), "sem cartão vn-card reprova");
  assert.ok(faltasSupabase(h.replace("</body>", '<p style="color:#1c6b3a">x</p></body>')).includes("cor da casca antiga #1c6b3a"));
  assert.ok(faltasSupabase(h.replace("email-mark.png", "x.png")).includes("logótipo em imagem"));
  assert.ok(!faltasSupabase(h).includes("uma só casca (marca vn:conteudo uma vez)"), "a marca não é exigida a quem o Go a tirou");
});

/** Um Mailpit de mentira: a lista e cada mensagem com o HTML. */
async function mailpit(msgs: { assunto: string; html: string }[]): Promise<{ base: string; fechar: () => Promise<void> }> {
  const srv: Server = createServer((req, res) => {
    const lista = { messages: msgs.map((m, i) => ({ ID: `m${i}`, Subject: m.assunto, To: [{ Address: "pessoa@exemplo.test" }] })) };
    const um = req.url?.match(/^\/api\/v1\/message\/m(\d+)$/);
    const corpo = req.url === "/api/v1/messages" ? lista : um && msgs[+um[1]] ? { ID: `m${um[1]}`, Subject: msgs[+um[1]].assunto, HTML: msgs[+um[1]].html } : null;
    res.writeHead(corpo ? 200 : 404, { "content-type": "application/json" }).end(JSON.stringify(corpo));
  });
  await new Promise<void>((ok) => srv.listen(0, "127.0.0.1", ok));
  return { base: `http://127.0.0.1:${(srv.address() as { port: number }).port}`, fechar: () => new Promise((ok) => srv.close(() => ok())) };
}
const seis = () => templatesSupabase().map((t) => ({ assunto: t.assunto, html: renderizar(t.html) }));

test("S3 a leitura no Mailpit lê cada e-mail por dentro e reconhece os 6 modelos pela imagem de topo", async () => {
  assert.ok(leitor, "scripts/lab/emails-supabase-por-dentro.mjs não existe");
  assert.deepEqual(Object.keys(leitor.TIPOS_SUPABASE).sort(), templatesSupabase().map((t) => t.arquivo.replace(".html", "")).sort());
  const todos = await mailpit([...seis(), seis()[2]]);
  try {
    const r = await leitor.lerMailpit(todos.base);
    assert.equal(r.lidos, 7);
    assert.deepEqual(r.faltam, []);
    assert.deepEqual(r.tipos, Object.keys(leitor.TIPOS_SUPABASE).sort());
    assert.deepEqual(r.fora, []);
  } finally {
    await todos.fechar();
  }
  const msgs = seis();
  msgs[1] = { assunto: msgs[1].assunto, html: msgs[1].html.replace("</body>", '<div style="background:#f8fafc"></div></body>') };
  const estranho = { assunto: "Outro · Viva Nomads", html: msgs[0].html.replace("confirmar-cadastro.jpg", "outra.jpg") };
  const sem = await mailpit([...msgs.filter((_, i) => i !== 4), estranho]);
  try {
    const r = await leitor.lerMailpit(sem.base);
    assert.deepEqual(r.faltam, ["codigo-de-acesso"]);
    assert.equal(r.tipos.length, 5, "a imagem desconhecida não conta como modelo");
    assert.deepEqual(r.fora, [
      { assunto: "Redefinir sua senha · Viva Nomads", faltas: ["cor da casca antiga #f8fafc"] },
      { assunto: "Outro · Viva Nomads", faltas: ["modelo da casa (imagem de topo desconhecida)"] },
    ]);
  } finally {
    await sem.fechar();
  }
});

test("S4 o comando: verde com os 6 no Modelo 1; erro se faltar um, se sair um fora ou se o Mailpit calar; sem destinatário", async () => {
  // Assíncrono: o Mailpit de mentira vive neste processo e tem de poder responder ao comando.
  const correr = (base: string) =>
    new Promise<{ status: number | null; stdout: string; stderr: string }>((ok) => {
      const c = spawn(process.execPath, ["scripts/lab/emails-supabase-por-dentro.mjs", "--so-ler", base], { cwd: RAIZ.pathname });
      let stdout = "";
      let stderr = "";
      c.stdout.on("data", (d) => (stdout += d));
      c.stderr.on("data", (d) => (stderr += d));
      c.on("close", (status) => ok({ status, stdout, stderr }));
    });
  const bom = await mailpit(seis());
  try {
    const c = await correr(bom.base);
    assert.equal(c.status, 0, c.stdout + c.stderr);
    assert.match(c.stdout, /Lidos 6 · modelos 6 de 6 · fora do Modelo 1 0/);
  } finally {
    await bom.fechar();
  }
  const comFora = seis().slice(1);
  comFora[0] = { assunto: comFora[0].assunto, html: comFora[0].html.replace("</body>", '<p style="color:#e5e7eb">x</p></body>') };
  const falta = await mailpit(comFora);
  try {
    const c = await correr(falta.base);
    assert.equal(c.status, 1);
    assert.match(c.stdout, /faltou o modelo confirmar-cadastro/);
    assert.match(c.stdout, /\| Redefinir sua senha · Viva Nomads \| cor da casca antiga #e5e7eb \|/);
    assert.doesNotMatch(c.stdout, /pessoa@exemplo\.test/);
  } finally {
    await falta.fechar();
  }
  const s = createServer();
  await new Promise<void>((ok) => s.listen(0, "127.0.0.1", ok));
  const porta = (s.address() as { port: number }).port;
  await new Promise((ok) => s.close(ok));
  const calado = await correr(`http://127.0.0.1:${porta}`);
  assert.equal(calado.status, 1);
  assert.match(calado.stdout, /o Mailpit não respondeu/);
});

test("S5 o disparo pede ao Supabase cada um dos 6 envios", async () => {
  assert.ok(leitor, "scripts/lab/emails-supabase-por-dentro.mjs não existe");
  const pedidos: string[] = [];
  const ok = (k: string, data: unknown = {}) => async (...a: unknown[]) => (pedidos.push(`${k}${a[0] && typeof a[0] === "object" && "type" in (a[0] as object) ? `:${(a[0] as { type: string }).type}` : ""}`), { data, error: null });
  const cliente = () => ({
    auth: {
      resend: ok("resend"),
      signInWithOtp: ok("otp"),
      resetPasswordForEmail: ok("recuperar"),
      signInWithPassword: ok("entrar", { session: {} }),
      reauthenticate: ok("reautenticar"),
      updateUser: ok("trocar-email"),
    },
  });
  const admin = { auth: { admin: { createUser: ok("criar", { user: { id: "u" } }), inviteUserByEmail: ok("convidar") } } };
  const feitos = await leitor.dispararSupabase({ admin, anon: cliente, esperar: async () => undefined, sufixo: "t" });
  assert.deepEqual(feitos.sort(), ["codigo-de-acesso", "confirmar-cadastro", "convite", "reautenticacao", "redefinir-senha", "trocar-email"]);
  for (const p of ["resend:signup", "otp", "recuperar", "convidar", "reautenticar", "trocar-email"]) assert.ok(pedidos.includes(p), `${p}: ${pedidos.join(",")}`);
});

test("S6 o laboratório lê por dentro os e-mails do Supabase depois dos testes", () => {
  for (const wf of [".github/workflows/laboratorio.yml", ".github/workflows/lab-critico.yml"]) {
    const y = ler(wf);
    assert.match(
      y,
      /- name: Ler por dentro os e-mails do Supabase \(E1416\)\n\s+if: \$\{\{ !cancelled\(\) \}\}\n\s+run: node scripts\/lab\/emails-supabase-por-dentro\.mjs http:\/\/127\.0\.0\.1:54321 http:\/\/127\.0\.0\.1:54324 tests\/laboratorio\/saida\/emails-supabase-por-dentro\.md/,
      wf,
    );
    assert.ok(y.indexOf("Ler por dentro os e-mails do Supabase") > y.indexOf("Ler por dentro os e-mails que saíram"), `${wf}: depois dos testes`);
  }
});
