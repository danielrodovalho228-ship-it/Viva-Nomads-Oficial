/*
  E1370 (decisão do Daniel, 09/12; mockup amostras-ilustracoes-viva.html, aprovado): ilustrações PRÓPRIAS da Viva, em
  SVG, nas cores da casa, sem sombra. Três aplicações:
    1. Central de Ajuda — cada cartão de tema com o seu desenho (e o cartão "Fale com a Viva");
    2. estados vazios — Favoritos primeiro (a página pública e a do painel);
    3. passos "Como funciona" de /para-proprietarios e /parceiros/avaliadores (a mesma família).
  Fora: o cartão da busca e a página do anúncio (lá manda a foto), filtros, chips, menus e painéis (ícones de linha).
  Uma trava por superfície. Roda: node --test src/lib/e1370-ilustracoes-viva.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fonteSemComentarios } from "./fonte-sem-comentarios.ts";
import { NOMES_ILUSTRACAO, PALETA_ILUSTRACAO } from "./ilustracoes/nomes.ts";
import { TEMAS_AJUDA } from "./ajuda/temas.ts";

const ler = (p: string) => fonteSemComentarios(readFileSync(new URL(`../${p}`, import.meta.url), "utf8"));
const trecho = (fonte: string, de: string, ate: string) => {
  const i = fonte.indexOf(de);
  assert.ok(i >= 0, `falta: ${de}`);
  const f = fonte.indexOf(ate, i + de.length);
  assert.ok(f > i, `falta o fim: ${ate}`);
  return fonte.slice(i, f);
};

test("E1370 desenhos: um SVG por nome, decorativo, só com as cores da Viva e sem sombra, filtro nem gradiente", () => {
  const f = ler("components/ilustracoes/ilustracao-viva.tsx");
  for (const nome of NOMES_ILUSTRACAO) assert.match(f, new RegExp(`\\n  ${nome}: \\(`), `falta o desenho "${nome}"`);
  const desenhados = [...f.matchAll(/\n  ([a-z]+): \(/g)].map((m) => m[1]);
  assert.deepEqual(desenhados.sort(), [...NOMES_ILUSTRACAO].sort(), "um desenho por nome, nenhum a mais");
  assert.match(f, /<svg[^>]*aria-hidden="true"[^>]*data-ilustracao=\{nome\}/);
  assert.match(f, /viewBox=\{nome === "favoritos" \? "0 0 190 140" : "0 0 120 90"\}/);
  // Cor só por token da casa (classe fill-/stroke- da paleta); nada de hex, rgb ou cor escrita no atributo.
  assert.doesNotMatch(f, /#[0-9a-f]{3,8}\b|rgba?\(|hsl\(/i, "cor fora dos tokens");
  assert.doesNotMatch(f, /\b(?:fill|stroke)="(?!none")[^"]*"/, "cor no atributo em vez do token");
  const classes = [...f.matchAll(/\b((?:fill|stroke)-[a-z0-9-]+)/g)].map((m) => m[1]).filter((c) => !/^stroke-(?:linecap|linejoin|width)/.test(c));
  assert.ok(classes.length > 0);
  for (const c of classes) assert.ok(PALETA_ILUSTRACAO.includes(c), `cor fora da paleta da Viva: ${c}`);
  // Sem sombra (Prompt 45), sem filtro, sem gradiente, sem texto desenhado.
  assert.doesNotMatch(f, /shadow|filter|Gradient|gradient|<text\b|opacity/i);
});

test("E1370 Central de Ajuda: cada tema com o seu desenho, sem foto; o cartão 'Fale com a Viva' com o da conversa", () => {
  const nomes = TEMAS_AJUDA.map((t) => t.ilustracao);
  for (const n of nomes) assert.ok(NOMES_ILUSTRACAO.includes(n), `${n} não é desenho da Viva`);
  assert.equal(new Set(nomes).size, TEMAS_AJUDA.length, "um desenho por tema, sem repetir");
  assert.deepEqual(nomes, ["busca", "anunciar", "contrato", "seguranca"]);
  const temas = readFileSync(new URL("./ajuda/temas.ts", import.meta.url), "utf8");
  assert.doesNotMatch(fonteSemComentarios(temas), /\bfoto\b|fotoPosicao/, "o tema voltou a ter foto");
  const hub = ler("app/(public)/ajuda/page.tsx");
  const lista = trecho(hub, 'aria-labelledby="ajuda-temas-titulo"', "</section>");
  assert.match(lista, /<ul className="mt-4 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">/);
  assert.match(lista, /<IlustracaoViva nome=\{t\.ilustracao\} className="h-18 w-24" \/>/);
  assert.doesNotMatch(lista, /<Image\b|<ChevronRight\b/, "foto ou seta no cartão do tema");
  // O cartão ao centro, como no mockup: desenho em cima, o nome do tema e o resumo por baixo.
  assert.match(lista, /className="flex h-full flex-col items-center gap-2 rounded-xl border border-line bg-white p-3 text-center transition-colors hover:border-forest sm:p-4"/);
  assert.match(lista, /<span className="block font-title text-base font-semibold text-ink">\{t\.titulo\}<\/span>/);
  const fale = trecho(hub, 'data-testid="ajuda-cartao-fale"', "</section>");
  assert.match(fale, /<IlustracaoViva nome="conversa" className="h-18 w-24 shrink-0" \/>/);
  assert.doesNotMatch(fale, /<span className="flex h-14 w-14[^"]*"[^>]*>\s*<MessageSquareText/, "o ícone de linha voltou ao lugar do desenho");
  // Os documentos e o botão continuam com ícone de linha (fora do alcance).
  assert.match(trecho(hub, 'aria-labelledby="ajuda-docs-titulo"', "</section>"), /<Icone className="h-6 w-6" \/>/);
});

test("E1370 Favoritos (estado vazio): o desenho dos favoritos na página pública e na do painel", () => {
  const publica = ler("components/favoritos-lista.tsx");
  const vazio = trecho(publica, 'data-testid="favoritos-vazio"', "</div>");
  assert.match(publica, /<div className="mt-4 flex flex-col items-center rounded-xl border border-line bg-white p-6 text-center" data-testid="favoritos-vazio">/);
  assert.match(vazio, /<IlustracaoViva nome="favoritos" className="h-35 w-48" \/>/);
  assert.ok(vazio.indexOf("<IlustracaoViva") < vazio.indexOf("Nenhum favorito ainda"), "o desenho vem antes do texto");
  const painel = ler("app/(dashboard)/dashboard/favoritos/page.tsx");
  assert.match(painel, /<VazioOnboardingBloco vazio=\{VAZIOS_ONBOARDING\.favoritos\} ilustracao="favoritos" \/>/);
  const bloco = ler("components/onboarding/vazio-onboarding.tsx");
  assert.match(bloco, /\{ilustracao && <IlustracaoViva nome=\{ilustracao\} className="h-35 w-48" \/>\}/);
  assert.match(bloco, /ilustracao \? "flex flex-col items-center text-center" : ""/);
});

test("E1370 Como funciona (/para-proprietarios): cada passo com o seu desenho, numerado no título", () => {
  const pagina = ler("app/(public)/para-proprietarios/page.tsx");
  const fluxo = trecho(pagina, 'data-testid="proprietarios-fluxo"', "</section>");
  const nomes = [...fluxo.matchAll(/\{ t: "[^"]+", d: (?:"[^"]+"|`[^`]+`), ilustracao: "([a-z]+)" as const \}/g)].map((m) => m[1]);
  assert.deepEqual(nomes, ["anunciar", "conversa", "chaves"]);
  const lista = trecho(fluxo, "<ol", "</ol>");
  assert.match(lista, /<IlustracaoViva nome=\{p\.ilustracao\} className="h-17 w-22 shrink-0" \/>/);
  assert.match(lista, /<h3 className="font-title text-lg font-semibold text-ink">\{i \+ 1\}\. \{p\.t\}<\/h3>/);
  assert.match(lista, /<li key=\{p\.t\} className="flex items-center gap-4 md:flex-col md:items-start">/);
});

test("E1370 Como funciona (/parceiros/avaliadores): os 4 cartões com desenho no lugar da foto, sem repetir", () => {
  const pagina = ler("app/(public)/parceiros/avaliadores/page.tsx");
  const como = trecho(pagina, "const COMO = [", "] as const;");
  const nomes = [...como.matchAll(/ilustracao: "([a-z]+)"/g)].map((m) => m[1]);
  assert.deepEqual(nomes, ["checklist", "escolha", "contrato", "criterios"]);
  for (const n of nomes) assert.ok(NOMES_ILUSTRACAO.includes(n as (typeof NOMES_ILUSTRACAO)[number]), n);
  assert.doesNotMatch(como, /foto:|alt:/, "o passo voltou a ter foto");
  const lista = trecho(pagina, 'data-testid="recrutamento-como"', "</ol>");
  assert.doesNotMatch(lista, /<BrandImage\b|<Image\b/);
  assert.match(lista, /<IlustracaoViva nome=\{c\.ilustracao\} className="mx-auto h-18 w-24" \/>/);
});
