/*
  E1416, cura de 15/12 (Gerente, verificação dos e-mails reais): TODO e-mail transacional sai na casca ÚNICA do Modelo 1
  aprovado — a mesma do "Faltam passos para publicar": fundo #EEF3F2, cartão com borda #DCE7E4, rodapé #F6FAF9, o
  logótipo em imagem e os símbolos oficiais do Instagram e do YouTube em imagem. Sem variantes por tipo e sem fragmento
  solto: o aviso de entrada nova na conta e o alarme do backup saíam sem casca nenhuma.
  A guarda renderiza cada tipo (catálogo, modelos de conta do Supabase, pioneiras, e o que passa pelo envio real) e
  confere os marcadores; a casca intermédia antiga (#f1f5f4 / #e5e7eb / #f8fafc / botão #1c6b3a) reprova.
  Roda: node --test src/lib/notifications/e1416-casca-unica.test.ts
*/
import test from "node:test";
import assert from "node:assert/strict";
import { catalogoEmails } from "./catalogo-emails.ts";
import { templatesSupabase } from "./templates-supabase.ts";
import { PIONEIRAS, emailPioneira } from "./pioneiras-e287.ts";
import { sendEmail } from "./email.ts";
import { emailAparelhoNovo } from "../seguranca/aparelho-novo.ts";
import { montarAlarme } from "../backup/alarme.ts";

const SITE = "https://vivanomads.com.br";

/** Os marcadores do Modelo 1 aprovado; devolve o que falta (vazio = conforme). */
export function faltasDoModelo1(html: string): string[] {
  const h = html;
  const faltas: string[] = [];
  if (!/<body[^>]*background:#EEF3F2/i.test(h)) faltas.push("fundo #EEF3F2");
  if (!/class="vn-card"[^>]*border:1px solid #DCE7E4/i.test(h)) faltas.push("borda #DCE7E4 do cartão");
  if (!/class="vn-rod"[^>]*background:#F6FAF9/i.test(h)) faltas.push("rodapé #F6FAF9");
  if (!/<img src="[^"]*\/email-mark\.png"/.test(h)) faltas.push("logótipo em imagem");
  if (!/<img src="[^"]*\/email-instagram\.png"[^>]*alt="Instagram"/.test(h)) faltas.push("Instagram em imagem");
  if (!/<img src="[^"]*\/email-youtube\.png"[^>]*alt="YouTube"/.test(h)) faltas.push("YouTube em imagem");
  for (const antigo of ["#f1f5f4", "#e5e7eb", "#f8fafc", "#1c6b3a"]) if (h.toLowerCase().includes(antigo)) faltas.push(`cor da casca antiga ${antigo}`);
  if ((h.match(/<!--vn:conteudo-->/g) ?? []).length !== 1) faltas.push("uma só casca (marca vn:conteudo uma vez)");
  return faltas;
}

/** A casca intermédia antiga, como chegou nos e-mails reais de 15/12 (fundo, borda, rodapé, botão; Instagram em texto). */
const CASCA_ANTIGA = `<!doctype html><html><body style="margin:0;background:#f1f5f4;"><table style="background:#f1f5f4;"><tr><td>
<table style="border:1px solid #e5e7eb;"><tr><td><p>Olá</p><a style="background:#1c6b3a;color:#fff" href="${SITE}">Abrir</a></td></tr>
<tr><td style="background:#f8fafc;"><img src="${SITE}/email-mark.png"> <a href="https://instagram.com/vivanomads">Instagram</a></td></tr></table>
</td></tr></table></body></html>`;

test("C0: a guarda morde — a casca antiga e o fragmento solto reprovam", () => {
  assert.ok(faltasDoModelo1(CASCA_ANTIGA).length >= 6, faltasDoModelo1(CASCA_ANTIGA).join("; "));
  assert.ok(faltasDoModelo1("<p>Sua conta foi aberta num aparelho novo.</p>").length >= 6);
});

test("C1: cada tipo do catálogo, cada modelo de conta do Supabase e cada pioneira sai no Modelo 1", () => {
  const todos = [
    ...catalogoEmails(SITE).map((e) => ({ chave: e.chave, html: e.html })),
    ...templatesSupabase().map((t) => ({ chave: `supabase:${t.arquivo}`, html: t.html })),
    ...PIONEIRAS.map((p) => ({ chave: `pioneira:${p.chave}`, html: emailPioneira(p, SITE).html })),
  ];
  assert.ok(todos.length >= 200, `só ${todos.length} e-mails`);
  const fora = todos.map((e) => ({ chave: e.chave, faltas: faltasDoModelo1(e.html) })).filter((e) => e.faltas.length);
  assert.deepEqual(fora, []);
});

/** O envio real (sendEmail) com o Resend simulado por fetch: devolve o HTML que sairia para a caixa. */
async function htmlEnviado(p: { subject: string; html: string; text?: string; interno?: boolean }): Promise<string> {
  const antes = { chave: process.env.RESEND_API_KEY, sim: process.env.INTEGRACOES_SIMULADAS, outbox: process.env.EMAIL_TEST_OUTBOX, fetch: globalThis.fetch };
  let corpo: { html?: string } = {};
  process.env.RESEND_API_KEY = "re_teste";
  delete process.env.INTEGRACOES_SIMULADAS;
  delete process.env.EMAIL_TEST_OUTBOX;
  globalThis.fetch = (async (_url: unknown, init?: { body?: string }) => {
    corpo = JSON.parse(String(init?.body ?? "{}"));
    return new Response(JSON.stringify({ id: "re_1" }), { status: 200 });
  }) as typeof fetch;
  try {
    const r = await sendEmail({ to: "pessoa@exemplo.test", ...p });
    assert.equal(r.id, "re_1");
  } finally {
    globalThis.fetch = antes.fetch;
    if (antes.chave === undefined) delete process.env.RESEND_API_KEY;
    else process.env.RESEND_API_KEY = antes.chave;
    if (antes.sim !== undefined) process.env.INTEGRACOES_SIMULADAS = antes.sim;
    if (antes.outbox !== undefined) process.env.EMAIL_TEST_OUTBOX = antes.outbox;
  }
  return String(corpo.html ?? "");
}

test("C2: o aviso de entrada nova na conta (fragmento) sai no Modelo 1 pelo envio real, com o texto dentro", async () => {
  const m = emailAparelhoNovo("Chrome no Windows", "15/12/2026 06:22");
  const fragmento = `<p>${m.texto.split("\n\n")[0]}</p>`;
  const html = await htmlEnviado({ subject: m.assunto, html: fragmento, text: m.texto });
  assert.deepEqual(faltasDoModelo1(html), []);
  assert.ok(html.includes(fragmento), "o conteúdo do aviso vai dentro da casca, sem mudar");
});

test("C3: e-mail já no Modelo 1 não leva segunda casca; e-mail interno solto também sai na casca", async () => {
  const pronto = catalogoEmails(SITE)[0].html;
  assert.equal(await htmlEnviado({ subject: "x", html: pronto }), pronto);
  assert.deepEqual(faltasDoModelo1(await htmlEnviado({ subject: "Aviso à equipa", html: "<p>Pedido de contato.</p>", interno: true })), []);
});

test("C4: o alarme do backup (enviado pela Action direto ao Resend) sai no Modelo 1", () => {
  for (const tipo of ["copia", "drill"] as const) {
    const a = montarAlarme({ tipo, motivos: ["a execução falhou na etapa do dump"], quando: new Date("2026-12-15T05:00:00Z"), linkExecucao: "https://github.com/x/y/actions/runs/1" });
    assert.deepEqual(faltasDoModelo1(a.html), [], tipo);
    assert.ok(a.html.includes("Abrir a execução no GitHub"), "o conteúdo do alarme fica igual");
  }
});
