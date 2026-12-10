/*
  Item 6 da auditoria anti-"cara de IA" — o corte de textos (julgamento do coordenador, 04/12;
  resposta-coordenador-04-12-corte-textos.md). Os textos novos são os dele, à letra; o que ele mandou cortar sai; o
  regulado (a frase da taxa, a regra da caução, a nota da fonte do comparativo) e o simulador ficam.
  A trava das metas de palavras (inicial ≤ 600, proprietários ≤ 500, visíveis, sem cartões de imóveis nem rodapé) é
  do e2e tests/e2e/specs/corte-textos-metas.spec.ts; aqui, o parágrafo principal de proprietários ≤ 25 palavras.
  Roda: node --test src/lib/corte-textos-04-12.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fonteSemComentarios } from "./fonte-sem-comentarios.ts";

const ler = (p: string) => fonteSemComentarios(readFileSync(new URL(`../${p}`, import.meta.url), "utf8"));
const prop = ler("app/(public)/para-proprietarios/page.tsx");
const home = ler("app/(public)/page.tsx");
const palavras = (s: string) => (s.match(/[\p{L}\p{N}][\p{L}\p{N}'’\-.,/%$]*/gu) ?? []).length;

const PRINCIPAL = "Estadias de 30 a 180 dias, com contrato digital e a negociação registrada na plataforma. Menos meses com o imóvel parado.";

test("proprietários (1): o parágrafo principal, à letra, com 25 palavras ou menos", () => {
  assert.ok(prop.includes(PRINCIPAL));
  assert.ok(palavras(PRINCIPAL) <= 25, `${palavras(PRINCIPAL)} palavras`);
  // O parágrafo do subtítulo do topo é só esta frase.
  const sub = prop.slice(prop.indexOf("subtitulo={"), prop.indexOf("</p>", prop.indexOf("subtitulo={")));
  const texto = sub.replace(/<[^>]*>|\{[^}]*\}|subtitulo=/g, " ").replace(/\s+/g, " ").trim();
  assert.ok(palavras(texto) <= 25, `o parágrafo principal tem ${palavras(texto)} palavras`);
  assert.doesNotMatch(prop, /Menos entra-e-sai|IPTU que podem ser transferidos ao morador/);
});

test("proprietários (3–6): passo 1, custos, caução e 'trabalho chato', à letra", () => {
  // Asserção alterada (fecho do C3 pelo coordenador, 08/12): o passo 1 deixa de mencionar o selo.
  // Asserção alterada (E1370): o passo leva também o nome do seu desenho; o texto não muda.
  assert.ok(prop.includes('d: "Fotos, valor e regras da casa.", ilustracao: "anunciar" as const },'));
  assert.doesNotMatch(prop, /oferecer limpezas/);
  assert.doesNotMatch(prop, /reduz os maiores custos/);
  assert.equal((prop.match(/<Benefit id=/g) ?? []).length, 4, "os quatro blocos de custos ficam");
  assert.ok(prop.includes("text={`Caução documentada. ${CAUCAO_FRASE} ${CAUCAO_REGRA_PUBLICA} A plataforma organiza e documenta; não é a garantidora.`}"));
  assert.doesNotMatch(prop, /Outras modalidades de garantia locatícia|em breve/);
  const lista = prop.slice(prop.indexOf("A plataforma cuida do trabalho chato"), prop.indexOf("].map((item)"));
  assert.deepEqual(
    [...lista.matchAll(/"([^"]+)",/g)].map((m) => m[1]),
    ["Checklist de qualificação que ajuda a declarar a regularidade da locação.", "Selo Pronto para Morar para seu anúncio se destacar na busca.", "Pagamento mensal direto na sua conta."],
  );
});

test("proprietários (2, 7): a frase da taxa e o simulador ficam (regulado / de propósito)", () => {
  assert.match(prop, /Anuncie de graça\./);
  // Asserção alterada (E1361, perna de desenho — Gerente 09/12/2026): o simulador abre com um exemplo; a frase antiga
  // "A Viva não preenche valor nenhum por você" saiu do teaser. O simulador continua no teaser.
  assert.match(prop, /\{TEASER_SIMULADOR\}/);
  assert.doesNotMatch(prop, /não preenche valor nenhum/);
});

test("inicial (1–3): home office, coworkings e 'Uma categoria à parte' sem o parágrafo", () => {
  assert.ok(home.includes('title="Home office no imóvel" text="Cômodo dedicado, mesa e cadeira. Quando a internet é medida no imóvel, o anúncio mostra o número." />'));
  assert.doesNotMatch(home, /sustenta a etiqueta|Internet informada pelo proprietário/);
  assert.ok(home.includes('title="Coworkings e cafés na região" text="A página do imóvel lista os que ficam por perto." />'));
  assert.match(home, /Uma categoria à parte: estadia de meses, com contrato de verdade\.\s*<\/h2>\s*<\/div>/);
  assert.doesNotMatch(home, /Tempo para morar no seu ritmo|conversa registrada na plataforma e o\s+pagamento mensal/);
});
