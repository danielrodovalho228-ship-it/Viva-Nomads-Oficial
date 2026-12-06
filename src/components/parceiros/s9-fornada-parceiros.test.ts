/*
  Fornada C da superfície 9 (parceiros e avaliadores, 06/12): o botão "Enviar o link para indicar" da busca sem parceiro
  tinha 40 px de altura, abaixo dos 44 px de toque. O desenho não muda (segue size="sm"); a área de toque cresce pela
  .alvo-toque, o padrão da casa. A trava confere as CLASSES EXACTAS do botão, não texto solto no fonte.
  Roda: node --test src/components/parceiros/s9-fornada-parceiros.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const indicar = readFileSync(new URL("./indicar-profissional.tsx", import.meta.url), "utf8");
const botao = readFileSync(new URL("../ui/button.tsx", import.meta.url), "utf8");
const classes = (c: string) => c.trim().split(/\s+/).sort();

test("S9-1: o botão Enviar o link para indicar tem área de toque de 44 px, com o mesmo desenho", () => {
  const i = indicar.indexOf('data-testid="indicar-profissional"');
  assert.ok(i >= 0, "falta o botão indicar-profissional");
  const tag = indicar.slice(indicar.lastIndexOf("<Button", i), indicar.indexOf(">", i));
  assert.match(tag, /\bsize="sm"/, "o desenho segue o size sm");
  const m = tag.match(/className="([^"]+)"/);
  assert.ok(m, "falta a classe do botão");
  assert.deepEqual(classes(m[1]), classes("alvo-toque mt-3"));
});

// O executor de testes não importa a peça (alias @/ e JSX), por isso a trava lê o código-fonte de ui/button.tsx.
test("S9-2: a peça comum dos botões passa até ao fim a classe de quem chama (a .alvo-toque chega à página)", () => {
  const sem = (s: string) => s.replace(/\s+/g, " ");
  const fnClasses = sem(botao.slice(botao.indexOf("export function buttonClasses"), botao.indexOf("export function marcaCta")));
  assert.match(fnClasses, /^export function buttonClasses\(\{ variant = "primary", size = "md", className \}: CommonProps = \{\}\)/);
  const retornos = [...fnClasses.matchAll(/return cn\(([^)]*)\);/g)].map((r) => r[1].split(",").map((x) => x.trim()));
  assert.equal(retornos.length, 2, "os dois caminhos (pílula e padrão)");
  for (const args of retornos) assert.equal(args.at(-1), "className", "a classe de quem chama vem por último, para ganhar");
  const fnBotao = sem(botao.slice(botao.indexOf("export function Button("), botao.indexOf("export function ButtonLink")));
  assert.match(fnBotao, /\(\{ variant = "primary", size = "md", className, \.\.\.props \}/, "o Button recebe a className");
  assert.match(fnBotao, /<button className=\{buttonClasses\(\{ variant, size, className \}\)\}/, "e entrega-a ao <button>");
  assert.doesNotMatch(fnBotao, /\{\.\.\.props\}[^>]*className=/, "nada depois do {...props} troca a classe");
});
