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

// Asserção alterada (E1390, 10/12): a barra à FF trocou as pílulas Datas…Ordenar pela linha de resumo (um botão de 44 px)
// e pelo ícone de filtros (44 × 44); Tipo, Preço, Nível e Ordenar moram na folha "Filtros" (S3-5). A regra continua: todo
// controle da barra e da linha de controles tem 44 px de área de toque.
test("S3-1: a linha de resumo da barra (local e datas) tem 44 px de altura", () => {
  assert.ok(classesDoElemento(barra, 'data-testid="barra-abrir"', "<button").includes("min-h-11"));
  assert.ok(classesDoElemento(barra, 'data-testid="barra-voltar"', "<Link").includes("h-11"));
});

test("S3-2: ícone de filtros, Quartos e banheiros, Pets e Mapa têm área de toque de 44 px", () => {
  const mais = classesDoElemento(barra, 'data-testid="pilula-mais"', "<button");
  assert.ok(mais.includes("h-11") && mais.includes("w-11"), "pilula-mais");
  assert.ok(classesDoElemento(barra, 'data-testid="pilula-quartos"', "<Chip").includes("alvo-toque"), "pilula-quartos");
  const pets = classesDoElemento(barra, 'data-testid="pilula-pets"', "<button");
  assert.ok(pets.includes("alvo-toque") && pets.includes("min-h-11"), "pilula-pets");
  // F4/F5 (06/12): a pílula Mapa ativa é verde (mockups busca-mapa-*); a área de toque é a mesma.
  // Asserção alterada (E1373, 09/12): a pílula Mapa da fila só aparece no computador (hidden … lg:inline-flex).
  assert.deepEqual(
    classesDoElemento(barra, 'data-testid="pilula-mapa"', "<Chip"),
    classes("alvo-toque hidden shrink-0 gap-2 whitespace-nowrap aria-pressed:border-forest aria-pressed:bg-forest lg:inline-flex"),
    "pilula-mapa"
  );
});

test("S3-3: a linha de controles não rola (nenhuma área de toque cortada pela rolagem)", () => {
  assert.ok(!classesDoElemento(barra, 'data-testid="linha-controles"', "<div").some((c) => /overflow/.test(c)));
});

// Asserção alterada (E1397, 11/12): as opções da duração moram na folha "Buscar" (folha-busca.tsx); mesmas classes.
test("S3-4: as opções da duração (folha Buscar) e as barras de quartos têm área de toque de 44 px", () => {
  const folhaBusca = ler("src/components/busca/folha-busca.tsx");
  const estadia = folhaBusca.slice(folhaBusca.indexOf("cinzaEstadia.map"));
  assert.deepEqual(classesDoElemento(estadia, "data-testid={`pilula-datas-estadia-${o.valor}`}", "<Chip"), classes("alvo-toque disabled:cursor-not-allowed disabled:opacity-50"));
  const quartos = ler("src/components/busca/folha-quartos.tsx");
  assert.match(quartos, /"min-h-11 min-w-0 flex-1 border-l/);
});

test("S3-5: as opções da folha Mais filtros têm área de toque de 44 px", () => {
  const chip = painel.slice(painel.indexOf("function ChipFaceta"));
  assert.deepEqual(classesDoElemento(chip, "data-testid={testId}", "<Chip"), classes("alvo-toque disabled:cursor-not-allowed disabled:opacity-50"));
});

// Asserção alterada (E1397, 11/12): o Stepper mudou-se da search-client para a folha "Buscar" (folha-busca.tsx).
test("S3-6: os botões − e + de Moradores têm área de toque de 44 px (desenho de 32 px igual)", () => {
  const folhaBusca = ler("src/components/busca/folha-busca.tsx");
  const stepper = folhaBusca.slice(folhaBusca.indexOf("function Stepper"));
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
