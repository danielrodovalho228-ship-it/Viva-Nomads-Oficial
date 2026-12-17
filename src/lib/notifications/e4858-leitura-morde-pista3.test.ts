/*
  E1416 (#4858), mordida da Pista 3 — a leitura por dentro tem de falhar ALTO, nunca passar calada:
    P1 e-mail da lista que não se lê (GET /emails/:id ≠ 200) → a leitura rejeita (não salta o e-mail);
    P2 e-mail sem html → fora do Modelo 1 (não passa por não ter o que ler);
    P3 Resend falso que não responde → o comando sai 1 com "não respondeu" (não vira "Lidos 0");
    P4 a isenção das iniciais do avatar só tira a TAG do span: cor antiga depois dele continua a reprovar;
    P5 cada cor da casca antiga e a falta da marca vn:conteudo reprovam (a regra que a leitura usa);
    P6 /__limpar também esquece os e-mails inteiros (GET /emails/:id antigo → 404).
  Roda: node --test src/lib/notifications/e4858-leitura-morde-pista3.test.ts
*/
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { spawn, spawnSync, type ChildProcess } from "node:child_process";
import { createServer as criarHttp, type Server } from "node:http";
import { createServer } from "node:net";
import { faltasDoModelo1 } from "../testes/faltas-modelo1.ts";
import { lerPorDentro } from "../../../scripts/lab/emails-por-dentro.mjs";

const ler = lerPorDentro as (base: string) => Promise<{ lidos: number; fora: { assunto: string; faltas: string[] }[] }>;

async function portaLivre(): Promise<number> {
  return new Promise((ok) => {
    const s = createServer().listen(0, "127.0.0.1", () => {
      const p = (s.address() as { port: number }).port;
      s.close(() => ok(p));
    });
  });
}

/** Um Resend de mentira com respostas escolhidas: lista com um e-mail "x", e o GET /emails/x à escolha. */
async function falsoComUm(resposta: { status: number; corpo: unknown }): Promise<{ base: string; fechar: () => Promise<void> }> {
  const srv: Server = criarHttp((req, res) => {
    const corpo = req.url === "/__emails" ? [{ id: "x" }] : req.url === "/emails/x" ? resposta.corpo : null;
    const status = req.url === "/__emails" ? 200 : req.url === "/emails/x" ? resposta.status : 404;
    res.writeHead(status, { "content-type": "application/json" }).end(JSON.stringify(corpo));
  });
  await new Promise<void>((ok) => srv.listen(0, "127.0.0.1", ok));
  const base = `http://127.0.0.1:${(srv.address() as { port: number }).port}`;
  return { base, fechar: () => new Promise((ok) => srv.close(() => ok())) };
}

let falso: ChildProcess;
let base = "";
before(async () => {
  const porta = await portaLivre();
  falso = spawn(process.execPath, ["scripts/lab/resend-falso.mjs", String(porta)], { stdio: ["ignore", "pipe", "inherit"] });
  await new Promise<void>((ok) => falso.stdout!.on("data", (d) => String(d).includes("ouvindo") && ok()));
  base = `http://127.0.0.1:${porta}`;
});
after(() => falso?.kill());

test("P1 um e-mail da lista que não se lê faz a leitura rejeitar (não é saltado)", async () => {
  const f = await falsoComUm({ status: 500, corpo: { message: "erro" } });
  try {
    await assert.rejects(ler(f.base), /não se lê \(500\)/);
  } finally {
    await f.fechar();
  }
});

test("P2 um e-mail sem html está fora do Modelo 1", async () => {
  const f = await falsoComUm({ status: 200, corpo: { id: "x", subject: "Só texto · Viva Nomads", html: null, text: "Olá" } });
  try {
    const r = await ler(f.base);
    assert.equal(r.lidos, 1);
    assert.equal(r.fora.length, 1);
    assert.equal(r.fora[0].assunto, "Só texto · Viva Nomads");
  } finally {
    await f.fechar();
  }
});

test("P3 Resend falso calado: o comando sai 1 e diz que não respondeu", async () => {
  const fechada = await portaLivre();
  const cli = spawnSync(process.execPath, ["scripts/lab/emails-por-dentro.mjs", `http://127.0.0.1:${fechada}`], { encoding: "utf8" });
  assert.equal(cli.status, 1, cli.stdout + cli.stderr);
  assert.match(cli.stdout, /o Resend falso não respondeu/);
});

test("P4 a isenção das iniciais tira só a tag do span: cor antiga depois dela reprova", () => {
  const h = `<span data-iniciais style="background:#1c6b3a;">AB</span><table style="border:1px solid #e5e7eb;background:#f8fafc"></table><a style="background:#1c6b3a">x</a>`;
  const f = faltasDoModelo1(h);
  for (const cor of ["#e5e7eb", "#f8fafc", "#1c6b3a"]) assert.ok(f.includes(`cor da casca antiga ${cor}`), `${cor}: ${f.join("; ")}`);
});

test("P5 cada cor da casca antiga reprova sozinha, e sem a marca vn:conteudo também", () => {
  for (const cor of ["#f1f5f4", "#e5e7eb", "#f8fafc", "#1c6b3a"]) {
    assert.ok(faltasDoModelo1(`<!--vn:conteudo--><p style="color:${cor.toUpperCase()}">x</p>`).includes(`cor da casca antiga ${cor}`), cor);
  }
  assert.ok(faltasDoModelo1("<p>sem casca</p>").includes("uma só casca (marca vn:conteudo uma vez)"));
  assert.ok(!faltasDoModelo1("<!--vn:conteudo-->").includes("uma só casca (marca vn:conteudo uma vez)"));
});

test("P6 /__limpar esquece também os e-mails inteiros", async () => {
  const r = await fetch(`${base}/emails`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: "Bearer re_lab" },
    body: JSON.stringify({ from: "Viva Nomads <ola@vivanomads.com.br>", to: "pessoa@exemplo.test", subject: "A", html: "<p>a</p>" }),
  });
  const { id } = (await r.json()) as { id: string };
  assert.equal((await fetch(`${base}/emails/${id}`)).status, 200);
  await fetch(`${base}/__limpar`, { method: "POST" });
  assert.equal((await fetch(`${base}/emails/${id}`)).status, 404);
});
