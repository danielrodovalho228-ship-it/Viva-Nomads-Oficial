/*
  Pista 3 (mordida do #4835, A22): a A22-3 olha a fonte da explicação e só pede que os nomes apareçam. Ficavam soltos: a
  lista do que impede cortada (textosQueImpedem().slice(…)), a frase do A24 escondida, os prazos ou a palavra APAGAR
  escritos à mão, a frase que diz que as pendências IMPEDEM a exclusão, e o título de cada página.
  Esta trava RENDERIZA o componente real (só as bordas são dublês, h17-render-harness/loader.mjs) e prende as portas.
  Roda: node --test --experimental-strip-types src/components/account/e4835-explicacao-pista3.render.test.ts
*/
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { register } from "node:module";
import { test } from "node:test";
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { fonteSemComentarios } from "../../lib/fonte-sem-comentarios.ts";
import { LISTAS, PALAVRA_CONFIRMACAO, PRAZOS, TEXTO_EXCLUSAO_CONTA, TIPOS_PENDENCIA, textosQueImpedem } from "../../lib/conta/apagar-conta.ts";

register("../institucional/h17-render-harness/loader.mjs", import.meta.url);
const { ExplicacaoApagarConta } = await import("./explicacao-apagar-conta.tsx");

const RAIZ = join(import.meta.dirname, "../../..");
const ler = (p: string) => fonteSemComentarios(readFileSync(join(RAIZ, p), "utf8")).replace(/\s+/g, " ");
const html = renderToStaticMarkup(h(ExplicacaoApagarConta, { titulo: "Título de prova" }));
const esc = (t: string) => renderToStaticMarkup(h("i", null, t)).slice(3, -4);
const texto = (s: string) => s.replace(/<[^>]+>/g, "").replace(/&#x27;/g, "'").replace(/\s+/g, " ");
const secao = (titulo: string) => {
  const i = html.indexOf(`>${esc(titulo)}</h2>`);
  assert.ok(i > 0, `secção ${titulo}`);
  return html.slice(i, html.indexOf("</section>", i));
};
const itens = (s: string) => [...s.matchAll(/<li>([^<]*)<\/li>/g)].map((m) => m[1]);

test("P3-1: o título é o que a página passa, e a frase do A24 é mostrada logo abaixo, sem nada que a esconda", () => {
  assert.ok(html.includes(`>Título de prova</h1><p data-testid="apagar-conta-texto-a24">${esc(TEXTO_EXCLUSAO_CONTA)}</p>`));
  assert.doesNotMatch(html, /\bhidden\b|sr-only|aria-hidden/);
});

test("P3-2: o que impede: as cinco pendências inteiras e a frase de que IMPEDEM a exclusão", () => {
  const s = secao("O que impede a exclusão");
  assert.equal(TIPOS_PENDENCIA.length, 5);
  assert.deepEqual(itens(s), textosQueImpedem().map(esc));
  assert.ok(texto(s).includes("Enquanto houver alguma destas pendências, a conta não pode ser apagada."));
});

test("P3-3: as listas certas debaixo de cada título, os prazos e a palavra de confirmação vêm das constantes", () => {
  assert.deepEqual(itens(secao("O que apagamos já")), LISTAS.apaga.map(esc));
  assert.deepEqual(itens(secao("O que fica, sem o seu nome")), LISTAS.fica.map(esc));
  const g = secao("O que guardamos pelo prazo da lei, só com acesso da equipe");
  assert.deepEqual(itens(g), LISTAS.guardado.map(esc));
  assert.ok(texto(g).includes(`Guardamos por ${PRAZOS.anosDepoisDoContrato} anos depois do fim de cada contrato; os registros de acesso, por ${PRAZOS.mesesDosAcessos} meses.`));
  const c = ler("src/components/account/explicacao-apagar-conta.tsx");
  assert.ok(c.includes("por{\" \"} {PRAZOS.mesesDosAcessos} meses."), "os meses dos acessos à mão");
  assert.equal(PALAVRA_CONFIRMACAO, "APAGAR");
  assert.ok(texto(html).includes(`escreva ${PALAVRA_CONFIRMACAO} e o código novo que enviamos para seu e-mail.`));
});

test("P3-4: cada página passa o seu título", () => {
  assert.ok(ler("src/app/(public)/excluir-conta/page.tsx").includes('<ExplicacaoApagarConta titulo="Excluir conta" />'));
  assert.ok(ler("src/app/(public)/privacidade/apagar-conta/page.tsx").includes('<ExplicacaoApagarConta titulo="Como apagar sua conta" />'));
});
