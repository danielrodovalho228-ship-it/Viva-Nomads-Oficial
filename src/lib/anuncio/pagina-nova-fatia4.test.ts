/*
  Página nova do anúncio, fatia 4: a fidelidade ao mockup pagina-anuncio-ube003-completa (17/12), 0,5% a 390 e a 1280,
  pelo método da tela 6 do check-in (t2487):
   • uma rota de laboratório com o componente REAL (AnuncioNovo) e os dados do exemplo UBE-003, na moldura do mockup;
   • as capturas de referência do mockup em docs/capturas/anuncio-novo, sem as etiquetas e os contornos "melhoria"
     (são anotação do mockup, não página), com o LEIA-ME a dizer de onde saíram;
   • a t9612 compara as duas com TOLERANCIA_FIDELIDADE e diferencaDePixels, com as zonas de dados tapadas.
  Roda: node --test src/lib/anuncio/pagina-nova-fatia4.test.ts
*/
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";

const RAIZ = new URL("../../../", import.meta.url);
const caminho = (rel: string) => new URL(rel, RAIZ);
const ler = (rel: string) => readFileSync(caminho(rel), "utf8");

const ROTA = "src/app/laboratorio/prototipos/anuncio/[largura]/page.tsx";
const PASTA = "docs/capturas/anuncio-novo";
const SPEC = "tests/e2e/specs/t9612-anuncio-novo-fidelidade.spec.ts";

test("F4-1: a rota de laboratório existe, só fora da produção, sem indexar, com o componente real", () => {
  assert.ok(existsSync(caminho(ROTA)), `falta ${ROTA}`);
  const s = fonteSemComentarios(ler(ROTA));
  assert.match(s, /if \(emProducaoVercel\(\)\) notFound\(\);/, "em produção a rota dá 404");
  assert.match(s, /robots:\s*\{\s*index:\s*false,\s*follow:\s*false\s*\}/, "o protótipo não é indexado");
  assert.match(s, /<AnuncioNovo\b/, "o componente real da página nova");
  assert.match(s, /data-testid="anuncio-prototipo"/, "o quadro que a t9612 recorta");
  assert.doesNotMatch(s, /createClient|cookies\(|getUser/, "sem sessão");
});

test("F4-2: as capturas de referência do mockup e o LEIA-ME", () => {
  for (const l of [390, 1280]) assert.ok(existsSync(caminho(`${PASTA}/referencia-${l}.png`)), `falta referencia-${l}.png`);
  const leia = ler(`${PASTA}/LEIA-ME.md`);
  assert.match(leia, /61b432542/, "o commit do mockup no ramo mockups");
  assert.match(leia, /melhoria/, "diz que as etiquetas e os contornos \"melhoria\" saem da referência");
});

test("F4-3: a t9612 mede bloco a bloco nas duas larguras, com a tolerância da casa e as cinco cercas", () => {
  assert.ok(existsSync(caminho(SPEC)), `falta ${SPEC}`);
  const s = fonteSemComentarios(ler(SPEC));
  assert.match(s, /import \{[^}]*TOLERANCIA_FIDELIDADE[^}]*diferencaDePixels[^}]*\} from "[^"]*src\/lib\/cadastro-v2\/fidelidade"/);
  assert.match(s, /for \(const largura of \[390, 1280\]/);
  assert.match(s, /\/laboratorio\/prototipos\/anuncio\//);
  // Cerca 2: píxeis do bloco com a tolerância da casa, e a estrutura acima de 25% tapado.
  assert.match(s, /d\.fracao <= TOLERANCIA_FIDELIDADE/);
  assert.match(s, /modoDoBloco\(/);
  // Grupo 1: os textos nas zonas tapadas saem da estrutura, dos dois lados; a zona que é o bloco todo não tira textos.
  assert.match(s, /medirEstrutura\(\s*semZonas\(r\.textos, notas\.filter\(\(z\) => z\.bloco === r\.id\)\),\s*semZonas\(p\.textos, tapar\.filter\(\(z\) => z\.bloco === r\.id && !z\.oBlocoTodo\)\),?\s*\)/);
  assert.match(s, /oBlocoTodo: e\.hasAttribute\("data-bloco"\)/);
  assert.match(s, /const notas: Zona\[\] = json\.zonasDaReferencia;/);
  // Cerca 1: a cobertura na referência e na página.
  assert.equal(s.match(/toBeGreaterThanOrEqual\(COBERTURA_MINIMA\)/g)?.length, 2);
  assert.match(s, /return ehCorDoFundo\(img\.data\[i\], img\.data\[i \+ 1\], img\.data\[i \+ 2\], fundo\)/, "o fundo usa a cor estrita");
  // Cercas 4 e 5: os aprovados e o arranjo entre eles fazem a t9612 falhar.
  assert.match(s, /aprovados\.includes\(b\.id\) && !b\.ok[\s\S]*\.toEqual\(\[\]\)/);
  assert.match(s, /expect\(exigido[^)]*\)\.toEqual\(\[\]\)/);
  assert.doesNotMatch(s, /test\.skip\(\s*(true|\))/, "sem skip incondicional");
  assert.doesNotMatch(s, /test\.fixme|\.only\(/);
});

test("F4-4: a cobertura liga a rota de laboratório à t9612", () => {
  const cob = JSON.parse(ler("tests/e2e/cobertura.json"));
  const entrada = JSON.stringify(cob.paginas["/laboratorio/prototipos/anuncio/[largura]"] ?? null);
  assert.match(entrada, /t9612/);
});
