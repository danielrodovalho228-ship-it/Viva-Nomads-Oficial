/*
  E1416, cura da casca única (Gerente, 17/12): não basta conferir que o e-mail CHEGOU. Cada e-mail que sai pelo envio
  real é LIDO POR DENTRO (o HTML que foi pelo fio) e tem de estar na casca única do Modelo 1.
   D1 o Resend falso do laboratório guarda o e-mail inteiro e devolve-o em GET /emails/:id, como o Resend verdadeiro;
      a lista de controle (GET /__emails) continua sem o html;
   D2 cada tipo do catálogo, o aviso de entrada nova (fragmento) e um aviso interno solto saem pelo sendEmail REAL até
      ao Resend falso; a leitura por dentro lê todos, um a um, e nenhum fica fora do Modelo 1;
   D3 a leitura morde: um e-mail na casca antiga reprova, com o assunto e o que falta, e o comando sai com erro;
   D4 o laboratório (noturno e crítico) corre a leitura por dentro depois dos testes de cada fatia e falha se algum
      e-mail sair fora do Modelo 1.
  Roda: node --test src/lib/notifications/e1416-emails-por-dentro.test.ts
*/
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { spawn, spawnSync, type ChildProcess } from "node:child_process";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createServer } from "node:net";
import { catalogoEmails } from "./catalogo-emails.ts";
import { emailAparelhoNovo } from "../seguranca/aparelho-novo.ts";

const SITE = "https://vivanomads.com.br";
const leitura = (await import("../../../scripts/lab/emails-por-dentro.mjs").catch(() => null)) as null | {
  lerPorDentro: (base: string) => Promise<{ lidos: number; tipos: number; fora: { assunto: string; faltas: string[] }[] }>;
};
const lerPorDentro = leitura?.lerPorDentro ?? (() => assert.fail("scripts/lab/emails-por-dentro.mjs não existe"));

let falso: ChildProcess;
let base = "";

async function portaLivre(): Promise<number> {
  return new Promise((ok) => {
    const s = createServer().listen(0, "127.0.0.1", () => {
      const p = (s.address() as { port: number }).port;
      s.close(() => ok(p));
    });
  });
}

before(async () => {
  const porta = await portaLivre();
  falso = spawn(process.execPath, ["scripts/lab/resend-falso.mjs", String(porta)], { stdio: ["ignore", "pipe", "inherit"] });
  await new Promise<void>((ok) => falso.stdout!.on("data", (d) => String(d).includes("ouvindo") && ok()));
  base = `http://127.0.0.1:${porta}`;
});
after(() => falso?.kill());

const limpar = () => fetch(`${base}/__limpar`, { method: "POST" });
const postar = (b: Record<string, unknown>) =>
  fetch(`${base}/emails`, { method: "POST", headers: { "Content-Type": "application/json", Authorization: "Bearer re_lab" }, body: JSON.stringify(b) }).then((r) => r.json() as Promise<{ id: string }>);

test("D1 o Resend falso devolve o e-mail inteiro em GET /emails/:id; a lista de controle continua sem o html", async () => {
  await limpar();
  const html = "<!doctype html><html><body><p>Olá <b>Marcos</b></p></body></html>";
  const { id } = await postar({ from: "Viva Nomads <ola@vivanomads.com.br>", to: "pessoa@exemplo.test", subject: "Assunto", html, text: "Olá Marcos" });
  const r = await fetch(`${base}/emails/${id}`);
  assert.equal(r.status, 200);
  const e = (await r.json()) as Record<string, unknown>;
  assert.equal(e.object, "email");
  assert.equal(e.id, id);
  assert.equal(e.html, html, "o html exatamente como saiu");
  assert.equal(e.text, "Olá Marcos");
  assert.equal(e.subject, "Assunto");
  assert.deepEqual(e.to, ["pessoa@exemplo.test"]);
  const lista = (await (await fetch(`${base}/__emails`)).json()) as Record<string, unknown>[];
  assert.equal(lista.length, 1);
  assert.equal("html" in lista[0], false, "a lista de controle não leva o html");
  assert.equal((await fetch(`${base}/emails/nao-existe`)).status, 404);
});

test("D2 cada e-mail que sai pelo sendEmail real é lido por dentro e está no Modelo 1", async () => {
  await limpar();
  const antes = { ...process.env };
  const dir = mkdtempSync(join(tmpdir(), "e1416-"));
  process.env.INTEGRACOES_SIMULADAS = "on";
  process.env.LAB_RESEND_URL = base;
  process.env.LAB_OUTBOX = join(dir, "envios.jsonl");
  delete process.env.RESEND_API_KEY;
  delete process.env.EMAIL_TEST_OUTBOX;
  delete process.env.VERCEL_ENV;
  try {
    const { sendEmail } = await import("./email.ts");
    const catalogo = catalogoEmails(SITE);
    for (const s of catalogo) {
      const r = await sendEmail({ to: "pessoa@exemplo.test", subject: s.assunto, html: s.html, text: s.text || undefined });
      assert.ok(r.id && !r.error, `${s.chave}: ${r.error ?? "sem id"}`);
    }
    const m = emailAparelhoNovo("Chrome no Windows", "15/12/2026 06:22");
    assert.ok((await sendEmail({ to: "pessoa@exemplo.test", subject: m.assunto, html: `<p>${m.texto.split("\n\n")[0]}</p>`, text: m.texto })).id);
    assert.ok((await sendEmail({ to: "equipe@exemplo.test", subject: "Pedido de contato", html: "<p>Pedido de contato.</p>", interno: true })).id);

    const r = await lerPorDentro(base);
    assert.equal(r.lidos, catalogo.length + 2, "todos os enviados foram lidos, um a um");
    assert.ok(r.tipos >= 50, `só ${r.tipos} assuntos diferentes`);
    assert.deepEqual(r.fora, []);
    assert.match(readFileSync(process.env.LAB_OUTBOX!, "utf8"), /"servico":"email"/, "o envio continua registado no LAB_OUTBOX");
  } finally {
    process.env = antes;
  }
});

test("D3 a leitura morde: a casca antiga reprova com o assunto e o que falta; o comando sai com erro", async () => {
  await limpar();
  const antiga = `<!doctype html><html><body style="margin:0;background:#f1f5f4;"><table style="border:1px solid #e5e7eb;"><tr><td><p>Olá</p></td></tr></table></body></html>`;
  await postar({ from: "Viva Nomads <ola@vivanomads.com.br>", to: "pessoa@exemplo.test", subject: "Seu recibo · Viva Nomads", html: antiga });
  const r = await lerPorDentro(base);
  assert.equal(r.lidos, 1);
  assert.equal(r.fora.length, 1);
  assert.equal(r.fora[0].assunto, "Seu recibo · Viva Nomads");
  assert.ok(r.fora[0].faltas.includes("fundo #EEF3F2"), r.fora[0].faltas.join("; "));
  const cli = spawnSync(process.execPath, ["scripts/lab/emails-por-dentro.mjs", base], { encoding: "utf8" });
  assert.equal(cli.status, 1, cli.stdout + cli.stderr);
  assert.match(cli.stdout, /fora do Modelo 1/);
  assert.doesNotMatch(cli.stdout, /pessoa@exemplo\.test/, "o relatório não leva o destinatário");
});

test("D4 o laboratório lê por dentro os e-mails de cada fatia e falha se algum sair fora do Modelo 1", () => {
  for (const wf of [".github/workflows/laboratorio.yml", ".github/workflows/lab-critico.yml"]) {
    const y = readFileSync(wf, "utf8");
    assert.match(y, /- name: Ler por dentro os e-mails que saíram \(E1416\)\n\s+if: \$\{\{ !cancelled\(\) \}\}\n\s+run: node scripts\/lab\/emails-por-dentro\.mjs http:\/\/127\.0\.0\.1:3999 tests\/laboratorio\/saida\/emails-por-dentro\.md/, wf);
    assert.ok(y.indexOf("Ler por dentro os e-mails") > y.indexOf("resend-falso.mjs 3999"), `${wf}: depois de subir o Resend falso`);
  }
});

/*
  D5/D6 (lab-critico 50173138859, PR #4858: "Lidos 46 · fora do Modelo 1 2"): a candidatura nova e a proposta recebida
  saíam com caixas internas na casca antiga (#f8fafc / #e5e7eb). As caixas do morador, do parceiro e do cartão do imóvel
  passam a usar a caixa do Modelo 1 (CAIXA_EMAIL / BORDA_EMAIL). As iniciais do avatar (paleta do site, src/lib/avatar.ts)
  podem ter #1c6b3a: isso é o rosto da pessoa, não a casca; um botão #1c6b3a continua a reprovar.
*/
import { blocoMoradorHtml } from "./morador-email.ts";
import { blocoParceiroHtml } from "./destaque-email.ts";
import { cartaoImovel } from "./cartoes-email.ts";
import { BORDA_EMAIL, CAIXA_EMAIL } from "./modelo-email.ts";
import { corAvatar } from "../avatar.ts";
import { faltasDoModelo1 } from "../testes/faltas-modelo1.ts";

const CAPA_D5 = "https://esezeutgtycekfosxplk.supabase.co/storage/v1/object/public/property-photos/7216d0e9-6246-482a-a1de-524fd5231dc2/bcc6ad2b-efe6-497d-af45-885f854e3ddf.webp";
const AVATAR_D5 = "22222222-2222-2222-2222-222222222222/avatar-0123456789abcdef.webp";
const NOME_VERDE = Array.from({ length: 200 }, (_, i) => `Ana Teste ${i}`).find((n) => corAvatar(n) === "#1c6b3a")!;

async function enviarNoLab(envios: { subject: string; html: string }[]) {
  const antes = { ...process.env };
  const dir = mkdtempSync(join(tmpdir(), "e1416-"));
  process.env.INTEGRACOES_SIMULADAS = "on";
  process.env.LAB_RESEND_URL = base;
  process.env.LAB_OUTBOX = join(dir, "envios.jsonl");
  delete process.env.RESEND_API_KEY;
  delete process.env.EMAIL_TEST_OUTBOX;
  delete process.env.VERCEL_ENV;
  try {
    const { sendEmail } = await import("./email.ts");
    for (const e of envios) assert.ok((await sendEmail({ to: "pessoa@exemplo.test", subject: e.subject, html: e.html })).id, e.subject);
  } finally {
    process.env = antes;
  }
}

test("D5 as caixas do morador, do parceiro e do cartão do imóvel saem na caixa do Modelo 1", async () => {
  await limpar();
  const morador = blocoMoradorHtml({ nome: "Ana Souza", fotoUrl: null, url: `${SITE}/painel/solicitacoes/1` });
  const parceiro = blocoParceiroHtml(SITE, {
    imovel: { id: "aaaaaaaa-aaaa-4aaa-8aaa-000000000001", titulo: "Apto Santa Mônica", fotoCapa: CAPA_D5, publicado: true },
    parceiro: { slug: "limpeza-da-ana", nome: "Limpeza da Ana", avatarPath: AVATAR_D5, publicado: true },
  });
  const cartao = cartaoImovel(SITE, { id: "aaaaaaaa-aaaa-4aaa-8aaa-000000000001", titulo: "Apto mobiliado", cidade: "Uberlândia", uf: "MG", totalMes: 3150, fotoCapa: CAPA_D5 }).html;
  assert.ok(parceiro, "o bloco do parceiro existe com estes dados");
  for (const [nome, h] of [["morador", morador], ["parceiro", parceiro], ["cartão", cartao]] as const) {
    assert.doesNotMatch(h, /#f8fafc|#e5e7eb/i, `${nome}: caixa da casca antiga`);
    assert.ok(h.includes(`border:1px solid ${BORDA_EMAIL}`), `${nome}: borda do Modelo 1`);
  }
  assert.ok(morador.includes(`background:${CAIXA_EMAIL}`) && parceiro.includes(`background:${CAIXA_EMAIL}`), "fundo da caixa do Modelo 1");
  await enviarNoLab([
    { subject: "Nova candidatura no seu imóvel · Viva Nomads", html: `<p>Chegou uma candidatura.</p>${morador}` },
    { subject: "Você recebeu uma proposta · Viva Nomads", html: `<p>Chegou uma proposta.</p>${parceiro}${cartao}` },
  ]);
  const r = await lerPorDentro(base);
  assert.equal(r.lidos, 2);
  assert.deepEqual(r.fora, []);
});

test("D6 as iniciais do avatar em #1c6b3a não são a casca antiga; um botão #1c6b3a continua a reprovar", async () => {
  assert.ok(NOME_VERDE, "há um nome cuja cor de avatar é #1c6b3a");
  await limpar();
  const comIniciais = blocoMoradorHtml({ nome: NOME_VERDE, fotoUrl: null, url: `${SITE}/painel/solicitacoes/1` });
  assert.match(comIniciais, /data-iniciais[^>]*background:#1c6b3a/);
  await enviarNoLab([
    { subject: "Iniciais · Viva Nomads", html: `<p>Olá.</p>${comIniciais}` },
    { subject: "Botão antigo · Viva Nomads", html: `<p>Olá.</p><a href="${SITE}" style="background:#1c6b3a;color:#fff">Abrir</a>` },
  ]);
  const r = await lerPorDentro(base);
  assert.equal(r.lidos, 2);
  assert.deepEqual(r.fora.map((f) => f.assunto), ["Botão antigo · Viva Nomads"]);
  assert.deepEqual(r.fora[0].faltas, ["cor da casca antiga #1c6b3a"]);
  assert.deepEqual(faltasDoModelo1(`<span data-iniciais style="background:#1c6b3a;">AB</span>`).filter((f) => f.includes("#1c6b3a")), []);
});
