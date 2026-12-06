/*
  E1340 C10c/C10d (ORDEM-DUET-2020) — trava de COMPORTAMENTO dos links da Central de Ajuda: a Central de verdade (o .tsx
  real, no harness) desenhada com cada pergunta que tem links aberta, nos três modos do detetor:
   • app (true) e dúvida (null): ZERO links do site desenhados (nenhuma porta de planos em nenhum <a>), e os links da
     pergunta são exatamente linksParaOApp(p.links) — apanha os links lidos por outro caminho (C10c: colchete com escape
     unicode) e o `app` sombreado que chega sempre falso (C10d);
   • site (false): os links do site aparecem, todos, na ordem.
  A pergunta aberta é simulada pelo estado inicial (o harness começa o useState(null) da central-ajuda.tsx no id dado).
  A página de preços está suspensa (E563): sem a chave, o FAQ nem tem as portas dos planos. A trava corre com a página
  religada (NEXT_PUBLIC_PRECOS_VISIVEL=1, posta antes de carregar o FAQ), o caso em que o app tem o que esconder.
  Roda: node --test src/components/ajuda/e1340-c10-central.render.test.ts
*/
import assert from "node:assert/strict";
import { register } from "node:module";
import { test } from "node:test";
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";

process.env.NEXT_PUBLIC_PRECOS_VISIVEL = "1";
const { FAQ } = await import("../../lib/atendimento/faq.ts");
const { linksParaOApp } = await import("../../lib/planos/app-sem-planos.ts");
register("./e1340-render-harness/loader.mjs", import.meta.url);
const { PerguntasDaCentral } = await import("./central-ajuda.tsx");

const g = globalThis as { __modoApp?: boolean | null; __aberta?: string | null };
const COM_LINKS = FAQ.filter((p) => (p.links ?? []).length > 0);
const PORTA = /^(?:\/precos|\/planos|\/dashboard\/assinatura)(?:[?#]|$)|#(?:carteiras|taxa)$/;

function desenhar(id: string, modo: boolean | null): string {
  g.__modoApp = modo;
  g.__aberta = id;
  try {
    return renderToStaticMarkup(h(PerguntasDaCentral, { ids: [id], titulo: "Perguntas" }));
  } finally {
    g.__modoApp = undefined;
    g.__aberta = undefined;
  }
}
const anchors = (html: string) => [...html.matchAll(/<a\b([^>]*)>/g)].map((m) => m[1]);
const hrefDe = (attrs: string) => (attrs.match(/\shref="([^"]*)"/)?.[1] ?? "").replace(/&amp;/g, "&");
const daPergunta = (html: string, id: string) => anchors(html).filter((a) => a.includes(`data-testid="faq-link-${id}"`)).map(hrefDe);

test("C10c/C10d — há perguntas com links e algumas levam às portas dos planos (a trava tem o que morder)", () => {
  assert.ok(COM_LINKS.length >= 3, `perguntas com links: ${COM_LINKS.length}`);
  assert.ok(COM_LINKS.some((p) => p.links!.some((l) => PORTA.test(l.href))), "nenhuma pergunta com porta de planos");
});

for (const modo of [true, null] as const) {
  test(`C10c/C10d — modo ${modo === true ? "app" : "dúvida (null)"}: zero links do site desenhados; só os do app, na ordem`, () => {
    for (const p of COM_LINKS) {
      const html = desenhar(p.id, modo);
      assert.match(html, /aria-expanded="true"/, `${p.id}: a pergunta não abriu`);
      const todos = anchors(html).map(hrefDe);
      assert.deepEqual(todos.filter((x) => PORTA.test(x)), [], `${p.id}: links do site (planos) desenhados no app`);
      const doApp = linksParaOApp(p.links!).map((l) => l.href);
      assert.deepEqual(daPergunta(html, p.id), doApp, `${p.id}: links da pergunta`);
      const soDoSite = p.links!.map((l) => l.href).filter((x) => !doApp.includes(x));
      assert.deepEqual(todos.filter((x) => soDoSite.includes(x)), [], `${p.id}: links só do site desenhados no app`);
    }
  });
}

test("C10c/C10d — modo site (false): os links do site aparecem, todos, na ordem", () => {
  let portas = 0;
  for (const p of COM_LINKS) {
    const html = desenhar(p.id, false);
    assert.match(html, /aria-expanded="true"/, `${p.id}: a pergunta não abriu`);
    const doSite = p.links!.map((l) => l.href);
    assert.deepEqual(daPergunta(html, p.id), doSite, `${p.id}: links do site`);
    portas += doSite.filter((x) => PORTA.test(x)).length;
  }
  assert.ok(portas > 0, "no site, as portas dos planos aparecem");
});

test("C10c/C10d — fechada, a pergunta não desenha link nenhum (a abertura é o que mostra)", () => {
  for (const modo of [true, false, null]) {
    g.__modoApp = modo;
    try {
      const html = renderToStaticMarkup(h(PerguntasDaCentral, { ids: [COM_LINKS[0].id], titulo: "Perguntas" }));
      assert.deepEqual(anchors(html), [], String(modo));
    } finally {
      g.__modoApp = undefined;
    }
  }
});
