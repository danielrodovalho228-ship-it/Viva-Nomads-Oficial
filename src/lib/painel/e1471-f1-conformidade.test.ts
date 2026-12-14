/*
  Pista 4, ronda 7 (#4662, cabeça 699ce644): não conforme contra o mockup (ferramentas-proprietario-celular.html, telas 1
  e 11; desktop d1). A cura da Pista 3 tirou o grupo do dia a dia a quem não tem casa e deixou "Também no seu painel" e a
  Análise da carteira; com casa, as entradas eram cartões altos com foto de banco. Aqui:
   K1 tela 11: subtítulo, "Para decidir, já" (só as que funcionam sem casa) e "Para o dia a dia" com a explicação e
      "Anunciar a minha casa"; nada de "Também no seu painel" nem "Para operar";
   K2 a fonte: a Análise da carteira só com casa (o mockup: "Com 3 imóveis ativos ou mais"); a frase do dia a dia;
   K3 a forma das entradas: linha compacta (ícone num quadrado verde-claro, título, descrição, ›), 2 colunas no
      computador, sem fotografia de banco;
   K4 o subtítulo da tela 1; K5 a nota "calcula, conecta e documenta" não se parte em colunas a 390.
  Roda: node --test src/lib/painel/e1471-f1-conformidade.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";
import { FERRAMENTAS_DONO, ferramentasVisiveis, SEM_CASA_DIA } from "../../config/ferramentas-dono.ts";

const RAIZ = new URL("../../../", import.meta.url);
const P = () => fonteSemComentarios(readFileSync(new URL("src/app/(dashboard)/dashboard/ferramentas/page.tsx", RAIZ), "utf8"));

test("K1 tela 11: subtítulo, 'Para decidir, já' e 'Para o dia a dia' com o convite; sem 'Também' nem 'Para operar'", () => {
  const p = P();
  // Propagado à F5, que escreve o mesmo ramo como `if (semCasa) {` (const semCasa = !temImovel).
  const i = Math.max(p.indexOf("if (!temImovel) {"), p.indexOf("if (semCasa) {"));
  assert.ok(i > 0, "a tela 11 é um ramo próprio");
  const ramo = p.slice(i, p.indexOf("\n  }\n", i));
  assert.match(ramo, /subtitle="Ainda não tem casas ativas\. As ferramentas de decidir já funcionam; as do dia a dia nascem com a primeira casa\."/);
  assert.match(ramo, />\s*Para decidir, já\s*</);
  assert.match(ramo, /ferramentasVisiveis\(\{ temImovel: false \}\)\.map\(/);
  assert.match(ramo, /f\.textoSemCasa/);
  assert.match(ramo, /data-testid="ferramentas-sem-casa"/);
  assert.match(ramo, />\s*Para o dia a dia\s*</);
  assert.match(ramo, /\{SEM_CASA_DIA\}/);
  assert.match(ramo, /href="\/dashboard\/imoveis\/novo"[\s\S]*Anunciar a minha casa/);
  assert.doesNotMatch(ramo, /ferramentas-tambem|ferramentas-operar|TAMBEM|OPERAR/);
});

test("K2 a fonte: a carteira só com casa; sem casa, só as que funcionam sem casa; a frase do dia a dia do mockup", () => {
  assert.equal(FERRAMENTAS_DONO.find((f) => f.id === "carteira")!.soComCasa, true);
  assert.ok(ferramentasVisiveis({ temImovel: false }).every((f) => f.textoSemCasa && f.textoSemCasa.length > 0));
  assert.ok(!ferramentasVisiveis({ temImovel: false }).some((f) => f.id === "carteira"));
  assert.equal(SEM_CASA_DIA, "Ganhos, agenda, recibos e o resumo do mês aparecem aqui quando a primeira casa entrar no ar.");
  assert.equal(FERRAMENTAS_DONO.find((f) => f.id === "simulador")!.textoSemCasa, "Faça a conta com os valores da casa que quer anunciar.");
});

test("K3 a forma das entradas: linha compacta com ícone num quadrado verde-claro e ›, 2 colunas no computador, sem foto", () => {
  const p = P();
  const card = p.slice(p.indexOf("function EntradaFerramenta"), p.indexOf("export default"));
  assert.match(card, /testid = "ferramenta-card"/);
  assert.match(card, /const base = "flex items-start gap-3 rounded-xl[^"]*";/);
  assert.match(card, /h-11 w-11[^"]*rounded-xl bg-sage-100/);
  assert.match(card, /aria-hidden[^>]*>\s*›\s*</);
  assert.doesNotMatch(p, /<Image\b|FOTOS_FERRAMENTAS|FOTO_DO_GRUPO|aspect-\[16\/7\]/, "sem fotografia de banco");
  // ASSERÇÃO ALTERADA (F0-6, Pista 4, 14/12): a grade do mockup é 1fr 1fr — o último cartão de um grupo ímpar não estica.
  assert.match(p, /const GRADE = "grid gap-3 sm:grid-cols-2 sm:gap-4";/);
  assert.doesNotMatch(p, /function CardFerramenta/);
});

test("K4 o subtítulo da tela 1 (com casa)", () => {
  assert.match(P(), /subtitle="Tudo o que o ajuda a decidir e a cuidar das suas casas, num sítio só\."/);
});

test("K5 a nota 'calcula, conecta e documenta' é um bloco de texto só (não se parte em colunas a 390)", () => {
  const p = P();
  const i = p.indexOf("<Sparkles");
  const nota = p.slice(p.lastIndexOf("<p ", i), p.indexOf("</p>", i));
  assert.match(nota, /<Sparkles[^>]*\/>\s*<span>[\s\S]*<strong>calcula, conecta e documenta<\/strong>[\s\S]*<\/span>\s*$/);
});
