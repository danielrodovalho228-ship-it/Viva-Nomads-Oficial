/*
  E1416, fatia dos avisos internos (Gerente, 13/12, resposta à Dúvida 3 do #4715): os 2 avisos que vão para a equipa
  (o pedido de contato das carteiras, /api/plano-gestor, e o contato corporativo, /api/empresas) entram na moldura nova
  — a mesma layoutEmail dos outros e-mails — SEM mudar o conteúdo: o título, as linhas "Campo: valor", o assunto e o
  texto puro ficam iguais.
  Roda: node --test src/lib/notifications/e1416-avisos-internos.test.ts
*/
import { register } from "node:module";
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

register("../cobranca/e1375-harness/loader.mjs", import.meta.url);
const { POST } = await import("../../app/api/plano-gestor/route.ts");
const { IDENTIFICACAO_EMAIL } = await import("./modelo-email.ts");
const { CARTEIRAS_MINIMO_IMOVEIS } = await import("../../config/planos.ts");

type Envio = { interno?: boolean; subject: string; html: string; text: string };
const g = globalThis as unknown as { __e1375Envios?: Envio[] };
const ler = (rel: string) => readFileSync(new URL(`../../../${rel}`, import.meta.url), "utf8");
/** O que está entre as marcas da moldura (<!--vn:conteudo--> … <!--/vn:conteudo-->): o conteúdo do e-mail. */
function conteudo(html: string): string {
  const m = html.match(/<!--vn:conteudo-->([\s\S]*?)<!--\/vn:conteudo-->/);
  assert.ok(m, "o e-mail não está na moldura (sem as marcas vn:conteudo)");
  const td = m[1].match(/<td style="[^"]*">([\s\S]*)<\/td><\/tr>$/);
  assert.ok(td, "a célula do conteúdo não foi encontrada na moldura");
  return td[1];
}

test("carteiras (/api/plano-gestor): o aviso à equipa sai na moldura nova, com o conteúdo de antes", async () => {
  const antes = process.env.NEXT_PUBLIC_PLANO_GESTOR_PUBLICO;
  process.env.NEXT_PUBLIC_PLANO_GESTOR_PUBLICO = "1";
  g.__e1375Envios = [];
  try {
    const lead = { nome: "Ana <Gestora>", email: "ana@exemplo.com", telefone: "(34) 99999-0000", imoveis: 25 };
    await POST(new Request("http://x/api/plano-gestor", { method: "POST", body: JSON.stringify(lead) }));
  } finally {
    if (antes === undefined) delete process.env.NEXT_PUBLIC_PLANO_GESTOR_PUBLICO;
    else process.env.NEXT_PUBLIC_PLANO_GESTOR_PUBLICO = antes;
  }
  assert.equal(g.__e1375Envios.length, 1);
  const e = g.__e1375Envios[0];
  assert.equal(e.interno, true);
  // A moldura: documento inteiro, o cartão, o rodapé com a identificação.
  assert.match(e.html, /^<!doctype html>/);
  assert.match(e.html, /class="vn-card"/);
  assert.ok(e.html.includes(IDENTIFICACAO_EMAIL), "falta a identificação do rodapé da moldura");
  // O conteúdo, igual ao de antes (byte a byte, com o escape).
  assert.equal(
    conteudo(e.html),
    "<h2>Novo pedido de contato sobre carteiras</h2><p>Nome: Ana &lt;Gestora&gt;<br>E-mail: ana@exemplo.com<br>Telefone: (34) 99999-0000<br>Imóveis ativos (estimativa): 25</p>",
  );
  assert.equal(e.subject, `Contato — carteira (${CARTEIRAS_MINIMO_IMOVEIS}+ imóveis ou administradora)`);
  assert.equal(e.text, "Nome: Ana <Gestora>\nE-mail: ana@exemplo.com\nTelefone: (34) 99999-0000\nImóveis ativos (estimativa): 25");
});

test("empresas (/api/empresas): o aviso à equipa passa pela layoutEmail, com o mesmo título e as mesmas linhas", () => {
  const rota = ler("src/app/api/empresas/route.ts");
  assert.match(rota, /import \{[^}]*\blayoutEmail\b[^}]*\} from "@\/lib\/notifications\/modelo-email"/);
  assert.match(rota, /import \{[^}]*\bSITE_URL\b[^}]*\} from "@\/lib\/site"/);
  // O html é a moldura em volta do conteúdo de antes — e só isso.
  const html = rota.match(/\n\s*html: ([\s\S]*?),\n\s*text:/)?.[1].replace(/\s+/g, " ");
  assert.equal(
    html,
    'layoutEmail( `<h2>Novo contato corporativo</h2><p>${campos .map(([k, v]) => `${esc(k)}: ${esc(v)}`) .join("<br>")}</p>`, { siteUrl: SITE_URL }, )',
  );
  assert.match(rota, /subject: `Lead B2B — \$\{e\}`,/);
  assert.match(rota, /text: campos\.map\(\(\[k, v\]\) => `\$\{k\}: \$\{v\}`\)\.join\("\\n"\),/);
});

test("nenhum dos 2 avisos internos manda HTML cru (fora da moldura)", () => {
  for (const f of ["src/app/api/plano-gestor/route.ts", "src/app/api/empresas/route.ts"]) {
    assert.doesNotMatch(ler(f), /html: `</, `${f}: html cru, sem a moldura`);
  }
});

test("carteiras (Pista 3): a moldura do aviso leva o endereço absoluto do site (logótipo e ligações abrem no cliente de e-mail)", async () => {
  const antes = process.env.NEXT_PUBLIC_PLANO_GESTOR_PUBLICO;
  process.env.NEXT_PUBLIC_PLANO_GESTOR_PUBLICO = "1";
  g.__e1375Envios = [];
  try {
    const lead = { nome: "Ana", email: "ana@exemplo.com", telefone: "(34) 99999-0000", imoveis: 25 };
    await POST(new Request("http://x/api/plano-gestor", { method: "POST", body: JSON.stringify(lead) }));
  } finally {
    if (antes === undefined) delete process.env.NEXT_PUBLIC_PLANO_GESTOR_PUBLICO;
    else process.env.NEXT_PUBLIC_PLANO_GESTOR_PUBLICO = antes;
  }
  const html = g.__e1375Envios[0].html;
  assert.match(html, /<img src="https?:\/\/[^"/]+\/email-mark\.png"/, "o logótipo com endereço absoluto");
  assert.doesNotMatch(html, /(src|href)="\//, "nenhuma imagem nem ligação relativa");
});
