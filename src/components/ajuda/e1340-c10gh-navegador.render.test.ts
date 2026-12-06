/*
  E1340 C10g/C10h (ORDEM-DUET-2078) — a SEGUNDA PASSAGEM da trava de render da Central de Ajuda, a simular o NAVEGADOR.

  A primeira passagem (e1340-c10-central.render.test.ts) dá o modo ao componente por um dublê do detetor
  (useModoApp → globalThis.__modoApp). O modo app, porém, só o navegador o sabe: a marca <html data-app="1"> é lida pelo
  src/lib/use-native.ts depois de montar (useEffect). Com o dublê, essa leitura ficava de fora — um detetor partido
  (lê outra marca, nunca diz "app") passava a trava. Aqui o detetor é o REAL: o harness (com { navegador: true }) carrega
  o use-native.ts verdadeiro e corre o useEffect dele como o navegador depois de montar; o documento é o que o teste põe.

   • C10g — navegador DENTRO do app (<html data-app="1">): zero links do site desenhados; os da pergunta são exatamente
     linksParaOApp(p.links), na ordem.
   • C10h — navegador no SITE (sem a marca, ou com outra): os links do site aparecem, todos, na ordem (as portas dos
     planos incluídas).

  A página de preços está suspensa (E563); a trava corre com ela religada (NEXT_PUBLIC_PRECOS_VISIVEL=1), o caso em que
  o app tem o que esconder. Roda: node --test src/components/ajuda/e1340-c10gh-navegador.render.test.ts
*/
import assert from "node:assert/strict";
import { register } from "node:module";
import { test } from "node:test";
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";

process.env.NEXT_PUBLIC_PRECOS_VISIVEL = "1";
const { FAQ } = await import("../../lib/atendimento/faq.ts");
const { linksParaOApp } = await import("../../lib/planos/app-sem-planos.ts");
register("./e1340-render-harness/loader.mjs", import.meta.url, { data: { navegador: true } });
const { PerguntasDaCentral } = await import("./central-ajuda.tsx");

const g = globalThis as { __modoApp?: boolean | null; __aberta?: string | null; document?: unknown };
const COM_LINKS = FAQ.filter((p) => (p.links ?? []).length > 0);
const PORTA = /^(?:\/precos|\/planos|\/dashboard\/assinatura)(?:[?#]|$)|#(?:carteiras|taxa)$/;

/** O documento do navegador: só o que o detetor lê (a marca do <html>). */
function documento(dataApp: string | null) {
  return { documentElement: { getAttribute: (k: string) => (k === "data-app" ? dataApp : null) } };
}

function desenharNoNavegador(id: string, dataApp: string | null): string {
  g.document = documento(dataApp);
  g.__aberta = id;
  g.__modoApp = undefined; // nenhum dublê: o modo vem do detetor real
  try {
    return renderToStaticMarkup(h(PerguntasDaCentral, { ids: [id], titulo: "Perguntas" }));
  } finally {
    delete g.document;
    g.__aberta = undefined;
  }
}
const anchors = (html: string) => [...html.matchAll(/<a\b([^>]*)>/g)].map((m) => m[1]);
const hrefDe = (attrs: string) => (attrs.match(/\shref="([^"]*)"/)?.[1] ?? "").replace(/&amp;/g, "&");
const daPergunta = (html: string, id: string) => anchors(html).filter((a) => a.includes(`data-testid="faq-link-${id}"`)).map(hrefDe);

test("C10g/C10h — há perguntas com links e algumas levam às portas dos planos (a trava tem o que morder)", () => {
  assert.ok(COM_LINKS.length >= 3, `perguntas com links: ${COM_LINKS.length}`);
  assert.ok(COM_LINKS.some((p) => p.links!.some((l) => PORTA.test(l.href))), "nenhuma pergunta com porta de planos");
});

test("C10g — navegador dentro do app (<html data-app=\"1\">), detetor real: zero links do site; só os do app, na ordem", () => {
  for (const p of COM_LINKS) {
    const html = desenharNoNavegador(p.id, "1");
    assert.match(html, /aria-expanded="true"/, `${p.id}: a pergunta não abriu`);
    const todos = anchors(html).map(hrefDe);
    assert.deepEqual(todos.filter((x) => PORTA.test(x)), [], `${p.id}: links do site (planos) desenhados no app`);
    const doApp = linksParaOApp(p.links!).map((l) => l.href);
    assert.deepEqual(daPergunta(html, p.id), doApp, `${p.id}: links da pergunta`);
    const soDoSite = p.links!.map((l) => l.href).filter((x) => !doApp.includes(x));
    assert.deepEqual(todos.filter((x) => soDoSite.includes(x)), [], `${p.id}: links só do site desenhados no app`);
  }
});

for (const [rotulo, marca] of [["sem a marca", null], ["com outra marca (data-app=\"0\")", "0"]] as const) {
  test(`C10h — navegador no site (${rotulo}), detetor real: os links do site aparecem, todos, na ordem`, () => {
    let portas = 0;
    for (const p of COM_LINKS) {
      const html = desenharNoNavegador(p.id, marca);
      assert.match(html, /aria-expanded="true"/, `${p.id}: a pergunta não abriu`);
      const doSite = p.links!.map((l) => l.href);
      assert.deepEqual(daPergunta(html, p.id), doSite, `${p.id}: links do site`);
      portas += doSite.filter((x) => PORTA.test(x)).length;
    }
    assert.ok(portas > 0, "no site, as portas dos planos aparecem");
  });
}
