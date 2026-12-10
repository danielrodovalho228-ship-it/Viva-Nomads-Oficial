/*
  Fornada C da superfície 3 (busca, 06/12): área de toque de 44 px nos controles da /buscar e o texto do "Outro local"
  que saía cortado a 390 px. Aparência e texto, sem mudar a estrutura nem o desenho (os chips seguem com 40 px de
  altura visível; a área de toque cresce pela .alvo-toque, o padrão da casa).
  As travas conferem as CLASSES EXACTAS de cada elemento, não texto solto no fonte.
  Roda: node --test src/components/busca/s3-fornada-busca.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const ler = (p: string) => readFileSync(new URL(`../../../${p}`, import.meta.url), "utf8");
const barra = ler("src/components/busca/barra-pilulas.tsx");
const painel = ler("src/components/busca/painel-filtros-celular.tsx");
const busca = ler("src/app/(public)/buscar/search-client.tsx");
const destino = ler("src/components/busca/campo-destino.tsx");

const classes = (c: string) => c.trim().split(/\s+/).sort();
/** Classes (string literal ou o 1º argumento de cn("…")) do elemento que tem `marca` (ex.: data-testid="pilula-mais"). */
function classesDoElemento(fonte: string, marca: string, abertura: string) {
  const i = fonte.indexOf(marca);
  assert.ok(i >= 0, `falta: ${marca}`);
  const tag = fonte.slice(fonte.lastIndexOf(abertura, i), fonte.indexOf(">", i));
  const m = tag.match(/className=(?:"([^"]+)"|\{cn\("([^"]+)")/);
  assert.ok(m, `falta a classe em ${marca}`);
  return classes(m[1] ?? m[2]);
}

test("S3-1: as pílulas da barra (Datas…Nível, Ordenar) têm área de toque de 44 px", () => {
  const pilula = barra.slice(barra.indexOf("const pilula"), barra.indexOf("const opcao"));
  assert.deepEqual(classesDoElemento(pilula, "data-testid={`pilula-${id}`}", "<Chip"), classes("alvo-toque shrink-0 gap-2 whitespace-nowrap"));
});

test("S3-2: Mais filtros e Mapa têm área de toque de 44 px", () => {
  assert.deepEqual(classesDoElemento(barra, 'data-testid="pilula-mais"', "<Chip"), classes("alvo-toque shrink-0 gap-2 whitespace-nowrap"), "pilula-mais");
  // F4/F5 (06/12): a pílula Mapa ativa é verde (mockups busca-mapa-*); a área de toque é a mesma.
  // Asserção alterada (E1373, 09/12): a pílula Mapa da fila só aparece no computador (hidden … lg:inline-flex).
  assert.deepEqual(
    classesDoElemento(barra, 'data-testid="pilula-mapa"', "<Chip"),
    classes("alvo-toque hidden shrink-0 gap-2 whitespace-nowrap aria-pressed:border-forest aria-pressed:bg-forest lg:inline-flex"),
    "pilula-mapa"
  );
});

test("S3-3: a fileira de filtros do tablet para cima deixa 4 px em cima e embaixo (a área de toque não é cortada pela rolagem)", () => {
  assert.deepEqual(
    classesDoElemento(barra, 'data-testid="pilulas-filtros"', "<div"),
    classes("flex min-w-0 flex-wrap items-center gap-2 sm:flex-1 sm:flex-nowrap sm:overflow-x-auto sm:py-1"),
  );
});

test("S3-4: as opções dos painéis (período, tipo, preço, nível) têm área de toque de 44 px", () => {
  const opcao = barra.slice(barra.indexOf("const opcao"), barra.indexOf("return (", barra.indexOf("const opcao")));
  assert.deepEqual(classesDoElemento(opcao, "data-testid={testId}", "<Chip"), classes("alvo-toque disabled:cursor-not-allowed disabled:opacity-50"));
});

test("S3-5: as opções da folha Mais filtros têm área de toque de 44 px", () => {
  const chip = painel.slice(painel.indexOf("function ChipFaceta"));
  assert.deepEqual(classesDoElemento(chip, "data-testid={testId}", "<Chip"), classes("alvo-toque disabled:cursor-not-allowed disabled:opacity-50"));
});

test("S3-6: os botões − e + de Moradores têm área de toque de 44 px (desenho de 32 px igual)", () => {
  const stepper = busca.slice(busca.indexOf("function Stepper"));
  const botoes = [...stepper.matchAll(/<button[\s\S]*?className="([^"]+)"/g)].slice(0, 2).map((m) => classes(m[1]));
  assert.equal(botoes.length, 2);
  const esperado = classes(
    "alvo-toque grid h-8 w-8 place-items-center rounded-lg border border-line text-lg leading-none text-ink transition-colors hover:border-ink disabled:cursor-not-allowed disabled:opacity-40",
  );
  for (const b of botoes) assert.deepEqual(b, esperado);
});

test("S3-8: o formulário do Outro local é coluna no celular e fileira com quebra a partir do tablet (o campo não encolhe a 390 px)", () => {
  const bloco = destino.slice(destino.indexOf('<div data-testid="outro-local">'));
  const form = bloco.slice(bloco.indexOf("<form"), bloco.indexOf("onSubmit"));
  const m = form.match(/className="([^"]+)"/);
  assert.ok(m, "falta a classe do formulário do Outro local");
  assert.deepEqual(classes(m[1]), classes("flex flex-col gap-2 sm:flex-row sm:flex-wrap"));
});

test("S3-7: o campo Outro local não corta o texto de exemplo a 390 px; o nome acessível continua completo", () => {
  const campo = destino.slice(destino.indexOf('id="outro-local-texto"'), destino.indexOf('data-testid="outro-local-texto"'));
  assert.match(campo, /placeholder="Nome do lugar ou endereço"/);
  assert.doesNotMatch(destino, /placeholder="Outro local:/i);
  assert.match(destino, /<label htmlFor="outro-local-texto" className="sr-only">\s*Outro local: nome do lugar ou endereço\s*<\/label>/);
});
