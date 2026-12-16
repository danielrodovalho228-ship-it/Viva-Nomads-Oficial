/*
  Pista 3 (mordida do #4832, A21): a A21-2 só pede que o nome TEXTO_ENDERECO_EXATO apareça em cada página, e a linha do
  import já o satisfaz. Uma página podia deixar de mostrar a frase (ou mostrar outro texto) e a trava ficava verde.
  Esta trava prende cada sítio onde a frase é mostrada, fora do import, pelo texto que a rodeia.
  Roda: node --test --experimental-strip-types src/lib/visitas/e4832-endereco-nas-paginas-pista3.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";

const RAIZ = join(import.meta.dirname, "../../..");
const ler = (p: string) => fonteSemComentarios(readFileSync(join(RAIZ, p), "utf8")).replace(/\s+/g, " ");
const semImport = (s: string) => s.replace(/import \{[^}]*\} from "@\/lib\/visitas\/endereco-visita";/g, "");
const usos = (s: string) => (semImport(s).match(/\bTEXTO_ENDERECO_EXATO\b/g) ?? []).length;

const SITIOS: [string, number, string[]][] = [
  ["src/components/institucional/cartoes-valor-proprietarios.tsx", 1, ['titulo: "Endereço protegido", texto: TEXTO_ENDERECO_EXATO,']],
  [
    "src/components/property/location-nearby.tsx",
    2,
    [
      'data-testid="mapa-tela-cheia-legenda"',
      "Área aproximada de {property.neighborhood}. {TEXTO_ENDERECO_EXATO} </p>",
      '({property.neighborhood}).{" "} {TEXTO_ENDERECO_EXATO} </span>',
    ],
  ],
  ["src/components/property/price-card.tsx", 1, ["{TEXTO_ENDERECO_EXATO} Antes, mostramos a região aproximada ({property.neighborhood}). </p>"]],
  [
    "src/app/(public)/seguranca/page.tsx",
    1,
    ['protecao: `A documentação do imóvel passa por conferência antes da publicação (selo “Documentação conferida”). ${TEXTO_ENDERECO_EXATO}`,'],
  ],
];

test("P3-1: cada página mostra a frase única onde a mostrava, fora do import", () => {
  for (const [p, n, trechos] of SITIOS) {
    const s = ler(p);
    assert.equal(usos(s), n, `${p}: a frase devia ser mostrada ${n} vez(es) fora do import`);
    for (const t of trechos) assert.ok(s.includes(t), `${p}: falta ${t}`);
  }
});

test("P3-2: nenhuma das páginas escreve à mão outra regra do endereço exato", () => {
  for (const [p] of SITIOS) {
    const s = semImport(ler(p));
    assert.doesNotMatch(s, /endere[çc]o exato[^`"{]*(?:liberad|aparece|aceit|assinad)/i, `${p}: regra do endereço escrita à mão`);
    assert.doesNotMatch(s, /(?:endere[çc]o|localiza[çc][ãa]o)[^`"{]{0,40}(?:ap[óo]s|depois d)o aceite/i, `${p}: endereço liberado pelo aceite`);
  }
});
