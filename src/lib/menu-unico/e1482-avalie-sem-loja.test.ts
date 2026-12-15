/*
  E1482 (Gerente, 12/12/2026) — cura interina da tela 16 (Avalie o aplicativo). O aplicativo Android ainda não está na
  Play: a página br.com.vivanomads.app responde 404 ("Não encontrado"). Até à publicação, o "Avaliar agora" fica inerte,
  com o estado honesto escrito na tela. A chave é a MESMA da faixa "Abrir no app" (links-do-app.tsx):
  NEXT_PUBLIC_APP_ANDROID_PUBLICADO === "on". Ligada a chave, a tela volta a abrir a loja, sem outra mudança.
  Roda: node --test src/lib/menu-unico/e1482-avalie-sem-loja.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { register } from "node:module";
import * as T from "./telas-do-fim.ts";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";

const RAIZ = new URL("../../../", import.meta.url).pathname;
const ler = (p: string) => readFileSync(join(RAIZ, p), "utf8");
const PAGINA = "src/app/(dashboard)/dashboard/avalie-o-aplicativo/page.tsx";

test("a loja só conta como publicada com a chave exatamente em \"on\"", () => {
  assert.equal(T.aplicativoNaLoja("on"), true);
  for (const v of [undefined, "", "off", "ON", " on", "1", "true"]) assert.equal(T.aplicativoNaLoja(v), false, String(v));
});

test("a chave é a mesma da faixa Abrir no app (uma decisão só para os dois atalhos da loja)", () => {
  assert.match(ler("src/components/app/links-do-app.tsx"), /process\.env\.NEXT_PUBLIC_APP_ANDROID_PUBLICADO === "on"/);
  assert.match(fonteSemComentarios(ler(PAGINA)), /aplicativoNaLoja\(process\.env\.NEXT_PUBLIC_APP_ANDROID_PUBLICADO\)/);
});

test("o estado honesto: diz que o aplicativo ainda não está na loja, sem prometer data", () => {
  assert.equal(T.TEXTO_AINDA_NAO_NA_LOJA, "O aplicativo da Viva ainda não está na loja. Quando estiver, é por este botão que você vai avaliá-lo.");
  assert.doesNotMatch(T.TEXTO_AINDA_NAO_NA_LOJA, /\b(em breve|logo|dias?|semanas?)\b/i, "nenhuma data inventada");
});

test("sem a loja: o botão fica inerte (desligado, sem href nem nova aba) e a frase da loja não aparece", () => {
  const fonte = fonteSemComentarios(ler(PAGINA));
  // Os dois ramos estão na página, escolhidos pela chave.
  assert.match(fonte, /naLoja \?/);
  // Ramo sem a loja: um <button disabled> com o mesmo testid, e o estado honesto no cartão.
  assert.match(fonte, /<Button[^>]*\bdisabled\b[^>]*data-testid="avalie-agora"[^>]*>\s*Avaliar agora\s*<\/Button>/);
  assert.match(fonte, /data-testid="avalie-sem-loja"[^>]*>\{TEXTO_AINDA_NAO_NA_LOJA\}/);
  // A frase "Ao tocar em Avaliar agora, a loja … abre" só no ramo com a loja (senão seria falsa).
  const semLoja = fonte.slice(fonte.indexOf(": ("), fonte.lastIndexOf(")}"));
  assert.doesNotMatch(semLoja, /TEXTO_LOJA\b/);
  assert.doesNotMatch(semLoja, /HREF_LOJA_DA_VIVA/);
});

test("com a loja: o ramo de sempre (link para a loja, noutra aba) continua igual", () => {
  const fonte = fonteSemComentarios(ler(PAGINA));
  assert.match(fonte, /<a href=\{HREF_LOJA_DA_VIVA\} target="_blank" rel="noopener noreferrer"[^>]*data-testid="avalie-agora">/);
  assert.match(fonte, /\{TEXTO_LOJA\}/);
});

// A tela REAL, desenhada com a chave desligada e ligada (o harness do painel troca só o next/link e os ícones).
register("../painel/e1425-harness/loader.mjs", import.meta.url);
const { createElement } = await import("react");
const { renderToStaticMarkup } = await import("react-dom/server");
const { default: TelaAvalie } = await import("../../app/(dashboard)/dashboard/avalie-o-aplicativo/page.tsx");
const desenhar = (chave: string | undefined) => {
  const antes = process.env.NEXT_PUBLIC_APP_ANDROID_PUBLICADO;
  if (chave === undefined) delete process.env.NEXT_PUBLIC_APP_ANDROID_PUBLICADO;
  else process.env.NEXT_PUBLIC_APP_ANDROID_PUBLICADO = chave;
  try {
    return renderToStaticMarkup(createElement(TelaAvalie));
  } finally {
    if (antes === undefined) delete process.env.NEXT_PUBLIC_APP_ANDROID_PUBLICADO;
    else process.env.NEXT_PUBLIC_APP_ANDROID_PUBLICADO = antes;
  }
};

test("desenhada sem a chave (hoje, em produção e na prévia): nenhum link para a loja, botão desligado, estado honesto", () => {
  for (const chave of [undefined, "off"]) {
    const html = desenhar(chave);
    assert.doesNotMatch(html, /play\.google\.com/, String(chave));
    assert.doesNotMatch(html, /target="_blank"/);
    assert.match(html, /<button[^>]*disabled=""[^>]*data-testid="avalie-agora"[^>]*>Avaliar agora<\/button>/);
    assert.match(html, /data-testid="avalie-sem-loja">O aplicativo da Viva ainda não está na loja\./);
    assert.doesNotMatch(html, /Ao tocar em Avaliar agora/);
    // Asserção alterada (decisão do Gerente, fatia B, MU-8): "você", nunca "tu"; o título da tela muda de pessoa.
    assert.match(html, /Você gosta da Viva\?/, "o resto da tela fica igual");
  }
});

test("desenhada com a chave em \"on\": volta o link da loja noutra aba, sem o estado de espera", () => {
  const html = desenhar("on");
  assert.match(html, /<a href="https:\/\/play\.google\.com\/store\/apps\/details\?id=br\.com\.vivanomads\.app" target="_blank" rel="noopener noreferrer"[^>]*data-testid="avalie-agora">Avaliar agora<\/a>/);
  assert.match(html, /Ao tocar em Avaliar agora/);
  assert.doesNotMatch(html, /avalie-sem-loja/);
  assert.doesNotMatch(html, /disabled=""/, "o botão não fica desligado");
});
