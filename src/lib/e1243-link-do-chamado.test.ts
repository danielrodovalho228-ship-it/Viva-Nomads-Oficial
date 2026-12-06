/*
  E1243 reaberto (ORDEM-DUET 1462): o link do chamado no e-mail. Na perna 6b, o link que a Gerência leu no e-mail do
  VN-000110 (https://vivanomads.com.br/ajuda/chamado-VN-000110) dava 404 nas três condições. O e-mail passa a gerar a
  rota que existe — /ajuda/fale-com-a-viva?chamado=VN-… —, direto, sem depender do redirecionamento do link antigo
  (/ajuda?chamado=…, que continua a valer para os e-mails já enviados). Quem abriu sem conta (visitante) recebe a Central.
  Roda: node --test src/lib/e1243-link-do-chamado.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";

const R = (await import("./ajuda/rotas.ts")) as Record<string, unknown>;
const link = R.linkDoChamado as (p: { siteUrl: string; numero: string; temConta: boolean }) => string;

test("o link do chamado no e-mail é a rota que existe, com o número", () => {
  assert.equal(typeof link, "function", "linkDoChamado existe");
  assert.equal(link({ siteUrl: "https://vivanomads.com.br", numero: "VN-000110", temConta: true }), "https://vivanomads.com.br/ajuda/fale-com-a-viva?chamado=VN-000110");
  assert.equal(link({ siteUrl: "https://vivanomads.com.br", numero: "VN-000110", temConta: false }), "https://vivanomads.com.br/ajuda", "o visitante: a Central");
  assert.equal(link({ siteUrl: "https://x.test", numero: "VN-1 &a=b", temConta: true }), "https://x.test/ajuda/fale-com-a-viva?chamado=VN-1%20%26a%3Db", "o número vai codificado");
  for (const temConta of [true, false]) assert.doesNotMatch(link({ siteUrl: "https://x.test", numero: "VN-000110", temConta }), /\/ajuda\/chamado-/, "nunca a rota que não existe");
});

test("a rota do link existe no app, e o e-mail do chamado usa o link", () => {
  assert.ok(existsSync("src/app/(public)/ajuda/fale-com-a-viva/page.tsx"), "a página do atendimento");
  const s = readFileSync("src/lib/atendimento/servidor.ts", "utf8");
  assert.match(s, /linkDoChamado\(\{ siteUrl: SITE_URL, numero: c\.numero_publico, temConta: !!c\.usuario_id \}\)/);
  assert.doesNotMatch(s, /\/ajuda\?chamado=/, "o e-mail novo não usa o link antigo");
});
