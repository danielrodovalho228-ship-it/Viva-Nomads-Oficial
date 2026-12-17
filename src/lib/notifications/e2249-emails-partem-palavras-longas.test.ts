/*
  ORDEM-DUET-2249 (diagnóstico ORDEM-DUET-2248): o modelo único de e-mail parte palavras longas.
  Uma "palavra" sem ponto de quebra — um código, um endereço, "(GITHUB_WATCHDOG_TOKEN_VALIDADE)." — alargava a tabela
  do e-mail além da tela do celular (t206: 8 px de rolagem lateral a 390 px no alerta_vigia_validade). A regra vai na
  célula do conteúdo do layoutEmail (o MODELO ÚNICO: e-mails do app E os 6 de conta do Supabase), não num e-mail só.
  overflow-wrap:anywhere entra na largura mínima da tabela (break-word não entra); word-break:break-word cobre os
  clientes que não conhecem "anywhere". A prova desenhada (Chromium, 390 px) é a t206 inteira, que fica como está.
  Roda: node --test src/lib/notifications/e2249-emails-partem-palavras-longas.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { layoutEmail, QUEBRA_PALAVRAS_LONGAS } from "./modelo-email.ts";
import { corpoNotificacao } from "./corpo-email.ts";
import { templatesSupabase } from "./templates-supabase.ts";

// Asserção alterada (E1416, 13/12): a célula do conteúdo segue o mockup (26px 30px 14px). Antes: padding:32px;
const CELULA = /<tr><td style="padding:26px 30px 14px;([^"]*)">/;

test("a regra de quebra é overflow-wrap:anywhere + word-break:break-word", () => {
  assert.equal(QUEBRA_PALAVRAS_LONGAS, "overflow-wrap:anywhere;word-break:break-word;");
});

test("a célula do conteúdo do modelo único leva a regra (uma vez, no layoutEmail)", () => {
  const m = layoutEmail("<p>x</p>", { siteUrl: "https://x" }).match(CELULA);
  assert.ok(m, "a célula do conteúdo existe");
  assert.equal(m[1], QUEBRA_PALAVRAS_LONGAS);
  const fonte = readFileSync(new URL("./modelo-email.ts", import.meta.url), "utf8");
  assert.equal(fonte.match(/\$\{QUEBRA_PALAVRAS_LONGAS\}/g)?.length, 1, "a regra mora num lugar só");
});

test("o e-mail de notificação (todo evento do notify) sai com a regra", () => {
  const html = corpoNotificacao("https://x", { title: "T", intro: "A chave (GITHUB_WATCHDOG_TOKEN_VALIDADE).", cta: { label: "Ir", url: "https://x/y" } });
  assert.match(html, CELULA);
  assert.equal(html.match(CELULA)![1], QUEBRA_PALAVRAS_LONGAS);
});

test("os 6 e-mails de conta do Supabase (gerados do mesmo modelo) saem com a regra, no repositório e gerados", () => {
  const ts = templatesSupabase();
  assert.equal(ts.length, 6);
  for (const t of ts) {
    assert.equal(t.html.match(CELULA)?.[1], QUEBRA_PALAVRAS_LONGAS, t.arquivo);
    const emDisco = readFileSync(new URL(`../../../supabase/templates/${t.arquivo}`, import.meta.url), "utf8");
    assert.equal(emDisco.match(CELULA)?.[1], QUEBRA_PALAVRAS_LONGAS, `${t.arquivo} em disco`);
  }
});
