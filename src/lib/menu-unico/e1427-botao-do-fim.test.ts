/*
  E1427, curas das telas 15 a 18 — fatia B, MU-7 (decisão do Gerente): "vale o mockup, botão #0B5136, 15px, peso 800,
  raio 12". O botão principal das telas do fim do menu (Fale com a Viva, Avalie o aplicativo, Configurações, Sair) e da
  escolha da casa em "Editar anúncio" é a variante "fim" do Button: o .btn do mockup docs/mockups/menu-destinos-celular.html.

  A regra da casa é um primário só (verde-marca, raio 8, peso 600). A variante "fim" é uma exceção NOMEADA e estreita:
  o tom e o peso são tokens do tema (nada de cor à mão), só o Button os usa e só estas telas usam a variante.
  Roda: node --test src/lib/menu-unico/e1427-botao-do-fim.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync, existsSync } from "node:fs";
import { join } from "node:path";
import { register } from "node:module";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";

register("../../components/cadastro-v2/render-harness/loader.mjs", import.meta.url);
const { createElement: h } = await import("react");
const { renderToStaticMarkup } = await import("react-dom/server");
const { Button, ButtonLink, buttonClasses } = await import("../../components/ui/button.tsx");

const SRC = new URL("../../", import.meta.url).pathname;
const ler = (p: string) => readFileSync(join(SRC, p), "utf8");
const classes = (html: string) => (html.match(/class="([^"]*)"/)?.[1] ?? "").split(/\s+/);

test("MU-7: o tom e o peso do botão do fim são tokens do tema (#0B5136 e 800), com a fonte de 800 carregada", () => {
  const css = ler("app/globals.css");
  const tema = css.slice(css.indexOf("@theme"), css.indexOf("\n}", css.indexOf("@theme")));
  assert.match(tema, /--color-forest-800: #0b5136;/);
  assert.match(tema, /--font-weight-botao-fim: 800;/);
  // O peso de 800 tem arquivo próprio (sem ele o navegador desenharia 700 ou um negrito falso).
  assert.ok(existsSync(join(SRC, "app/fonts/inter-latin-800-normal.woff2")));
  assert.match(ler("app/layout.tsx"), /\{ path: "\.\/fonts\/inter-latin-800-normal\.woff2", weight: "800", style: "normal" \}/);
});

test("MU-7: a variante fim é o .btn do mockup — #0B5136, 15 px, peso 800, raio 12 — e continua o primário da tela", () => {
  for (const html of [renderToStaticMarkup(h(Button, { variant: "fim" }, "x")), renderToStaticMarkup(h(ButtonLink, { variant: "fim", href: "/" }, "x"))]) {
    const c = classes(html);
    for (const tem of ["bg-forest-800", "text-white", "text-[15px]", "font-botao-fim", "rounded-xl"]) assert.ok(c.includes(tem), `${tem}: ${html}`);
    for (const nao of ["bg-forest", "font-semibold", "rounded-lg", "text-sm"]) assert.ok(!c.includes(nao), `${nao}: ${html}`);
    assert.match(html, /data-cta="primary"/, "a varredura de um primário por tela segue a contá-lo");
    assert.doesNotMatch(html, /data-pilula/);
  }
  // Quem chama acrescenta a largura e a margem, nunca a cor.
  assert.ok(classes(`class="${buttonClasses({ variant: "fim", className: "mt-3 w-full" })}"`).includes("bg-forest-800"));
});

test("MU-7: as telas 15 a 18 e a escolha da casa usam a variante fim no botão principal", () => {
  const fonte = (p: string) => fonteSemComentarios(ler(p));
  assert.match(fonte("app/(dashboard)/dashboard/fale-com-a-viva/page.tsx"), /<ButtonLink href=\{HREF_ENVIAR_MENSAGEM\} variant="fim"[^>]*data-testid="fale-enviar"/);
  const avalie = fonte("app/(dashboard)/dashboard/avalie-o-aplicativo/page.tsx");
  assert.match(avalie, /className=\{buttonClasses\(\{ variant: "fim", className: "mt-3 w-full" \}\)\}[^>]*data-testid="avalie-agora"/);
  assert.match(avalie, /<Button type="button" variant="fim" disabled[^>]*data-testid="avalie-agora"/);
  // Asserção alterada (decisão do Gerente, fatia B, d17): Guardar fica activo e grava; mora no formulário (cliente) das
  // Configurações, com a mesma variante.
  assert.match(fonte("components/menu-unico/form-configuracoes.tsx"), /<Button[^>]*variant="fim"[^>]*data-testid="config-guardar"/);
  assert.match(fonte("components/menu-unico/confirmar-saida.tsx"), /<Button\s+type="button"\s+variant="fim"(?:(?!<\/Button>)[\s\S])*?data-testid="sair-confirmar"/);
  assert.match(fonte("app/(dashboard)/dashboard/imoveis/editar/page.tsx"), /<ButtonLink href=\{HREF_ANUNCIAR_OUTRA\} variant="fim"[^>]*data-testid="escolher-casa-anunciar"/);
});

test("MU-7: a exceção não se espalha — o tom e o peso só no Button; a variante fim só nestas telas", () => {
  const PERMITIDAS = new Set([
    "app/(dashboard)/dashboard/fale-com-a-viva/page.tsx",
    "app/(dashboard)/dashboard/avalie-o-aplicativo/page.tsx",
    // Asserção alterada (fatia B, d17): o Guardar das Configurações passou ao formulário dela, a mesma lista curta.
    "components/menu-unico/form-configuracoes.tsx",
    "components/menu-unico/confirmar-saida.tsx",
    "app/(dashboard)/dashboard/imoveis/editar/page.tsx",
    // Asserção alterada (cura CD-5 da Pista 4, tela 10): o "Ver o extrato" é o botão do fim, como no mockup.
    "app/(dashboard)/dashboard/conta/taxas-e-pagamentos/page.tsx",
    // Asserção alterada (menu, tela 11): o Guardar da Notificações, como no mockup.
    "components/account/tela-notificacoes.tsx",
    // Asserção alterada (cura TD-3 da Pista 4, #4768): a tela 12 do mesmo mockup (Documentos e verificação).
    "app/(dashboard)/dashboard/conta/documentos-e-verificacao/page.tsx",
    // Asserção alterada (menu, tela 5): As minhas verificações, do mesmo mockup.
    "app/(dashboard)/dashboard/verificacoes/page.tsx",
    // Asserção alterada (menu, tela 13): o botão do fim da Dados fiscais, como no mockup.
    "app/(dashboard)/dashboard/conta/dados-fiscais/page.tsx",
  ]);
  const todos = (dir: string): string[] =>
    readdirSync(join(SRC, dir)).flatMap((n) => {
      const p = join(dir, n);
      if (statSync(join(SRC, p)).isDirectory()) return todos(p);
      return /\.tsx?$/.test(n) && !/\.test\.tsx?$/.test(n) ? [p] : [];
    });
  const tons: string[] = [];
  const variantes: string[] = [];
  for (const f of [...todos("app"), ...todos("components"), ...todos("lib")]) {
    const s = fonteSemComentarios(ler(f));
    // Asserção alterada (seguimento da casca da Conta, ordem do coordenador de 16/12; decisão do Gerente na mesma ronda: "alargar o MU-7 à casca"): o #0B5136 e o peso 800 do mockup também no ≡, na aba atual
    // e na marca do item atual do menu — só na casca, e todos num arquivo (lib/menu-unico/casca-estilo.ts). Fora dele e do
    // Button, a exceção continua proibida (a mesma procura em app, components e lib).
    if (f !== "components/ui/button.tsx" && f !== "lib/menu-unico/casca-estilo.ts" && /\b(forest-800|font-botao-fim)\b/.test(s)) tons.push(f);
    if (/variant(=|: )"fim"/.test(s) && !PERMITIDAS.has(f)) variantes.push(f);
  }
  assert.deepEqual(tons, []);
  assert.deepEqual(variantes, []);
});
