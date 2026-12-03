/*
  E1291 (ORDEM-DUET-1708) — a carga fixa de preços de Uberlândia no LABORATÓRIO, e os specs que deixam de mexer nela.
   • L1  a carga fixa grava a cidade como na produção ("Uberlandia", sem acento), os 3 portes, todos em vigor, com
         valores que NÃO são os do mockup (150/250/350) nem os da produção — é assim que o ecrã prova que lê a tabela
   • L2  semear é idempotente e só toca nas linhas da carga fixa (apaga por cidade exata "Uberlandia" e volta a inserir)
   • L3  só o seed do laboratório (scripts/lab/seed-lab.mjs, com a trava de banco LOCAL) usa a carga fixa; nenhum script
         de teste/produção a importa
   • L4  nenhum spec apaga nem escreve as linhas fixas (nenhuma escrita em vistoria_precos com a cidade "Uberlandia")
   • L5  a t303 usa uma cidade com sufixo próprio e não apaga nem semeia "Uberlândia"
   • L6  nenhum spec procura a cidade da Central do admin por data-cidade="Uberlândia": com a carga fixa, o nome que a
         Central mostra para a chave "uberlandia" é o da linha mais antiga da tabela ("Uberlandia"); a t1718 e a t341
         passam a uma cidade com sufixo próprio
   • L7  a t1838 exige, como pré-condição, uma linha de Uberlândia gravada SEM acento (o ecrã prova o mapa do nome)
  Roda: node --test tests/laboratorio/e1291-carga-fixa-precos.test.ts
*/
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { test } from "node:test";
import { PORTES, precoVigente, type LinhaPreco } from "../../src/lib/vistoria/regras.ts";
import { fonteSemComentarios } from "../../src/lib/fonte-sem-comentarios.ts";

const MODULO = "scripts/lab/precos-lab.mjs";
const SPECS = "tests/e2e/specs";
const spec = (nome: string) => fonteSemComentarios(readFileSync(`${SPECS}/${nome}`, "utf8"));
const todosOsSpecs = readdirSync(SPECS).filter((f) => f.endsWith(".spec.ts"));

async function carregar() {
  assert.ok(existsSync(MODULO), `${MODULO} existe`);
  return (await import(`../../${MODULO}`)) as {
    CARGA_FIXA_PRECOS: { cidade: string; vigenteDesde: string; linhas: { porte: string; valor: number }[] };
    semearPrecosDoLaboratorio: (admin: unknown) => Promise<void>;
  };
}

test("L1: Uberlandia sem acento, os 3 portes em vigor, valores fora do mockup e da produção", async () => {
  const { CARGA_FIXA_PRECOS: c } = await carregar();
  assert.equal(c.cidade, "Uberlandia", "gravada como na produção, sem acento");
  assert.deepEqual(c.linhas.map((l) => l.porte).sort(), [...PORTES].sort());
  for (const l of c.linhas) {
    assert.ok(Number.isInteger(l.valor) && l.valor > 0, `${l.porte}: valor positivo`);
    assert.ok(![150, 250, 350].includes(l.valor), `${l.porte}: ${l.valor} não pode ser valor do mockup/produção`);
  }
  assert.equal(new Set(c.linhas.map((l) => l.valor)).size, 3, "um valor por porte");
  assert.ok(Date.parse(c.vigenteDesde) < Date.parse("2026-12-01T00:00:00Z"), "em vigor (data fixa no passado)");
  const tabela: LinhaPreco[] = c.linhas.map((l) => ({ cidade: c.cidade, porte: l.porte as LinhaPreco["porte"], valor: l.valor, incluiTexto: null, vigenteDesde: c.vigenteDesde, retornoDias: null, retornoPercentual: null }));
  for (const l of c.linhas) assert.equal(precoVigente(tabela, "Uberlândia", l.porte as LinhaPreco["porte"], new Date())?.valor, l.valor, `${l.porte} em vigor pela chave de Uberlândia`);
});

test("L2: semear apaga só cidade = 'Uberlandia' (exata) e insere as 3 linhas, com erro propagado", async () => {
  const { CARGA_FIXA_PRECOS: c, semearPrecosDoLaboratorio } = await carregar();
  const chamadas: unknown[][] = [];
  const cliente = {
    from(tabela: string) {
      chamadas.push(["from", tabela]);
      return {
        delete() {
          chamadas.push(["delete"]);
          return { eq: async (col: string, v: string) => (chamadas.push(["eq", col, v]), { error: null }) };
        },
        insert: async (linhas: unknown) => (chamadas.push(["insert", linhas]), { error: null }),
      };
    },
  };
  await semearPrecosDoLaboratorio(cliente);
  assert.deepEqual(chamadas.slice(0, 3), [["from", "vistoria_precos"], ["delete"], ["eq", "cidade", "Uberlandia"]]);
  assert.deepEqual(chamadas.slice(3, 4), [["from", "vistoria_precos"]]);
  assert.deepEqual(chamadas[4], ["insert", c.linhas.map((l) => ({ cidade: "Uberlandia", porte: l.porte, valor: l.valor, vigente_desde: c.vigenteDesde }))]);
  assert.equal(chamadas.length, 5);

  const falha = { from: () => ({ delete: () => ({ eq: async () => ({ error: null }) }), insert: async () => ({ error: { message: "x" } }) }) };
  await assert.rejects(semearPrecosDoLaboratorio(falha), /carga fixa de preços/);
});

test("L3: só o seed do laboratório (trava de banco LOCAL) chama a carga fixa", () => {
  const seed = readFileSync("scripts/lab/seed-lab.mjs", "utf8");
  assert.match(seed, /import \{ semearPrecosDoLaboratorio \} from "\.\/precos-lab\.mjs";/);
  assert.match(seed, /await semearPrecosDoLaboratorio\(admin\);/);
  assert.ok(seed.indexOf('["127.0.0.1", "localhost"].includes(host)') < seed.indexOf("await semearPrecosDoLaboratorio(admin)"), "a trava de banco LOCAL vem antes");
  const quem: string[] = [];
  const varrer = (dir: string) => {
    for (const e of readdirSync(dir, { withFileTypes: true })) {
      const p = `${dir}/${e.name}`;
      if (e.isDirectory()) varrer(p);
      else if (/\.(m?js|ts|ya?ml)$/.test(e.name) && /(?:from\s*|import\s*\(\s*)["'][^"']*precos-lab(?:\.mjs)?["']/.test(readFileSync(p, "utf8"))) quem.push(p);
    }
  };
  for (const d of ["scripts", "src", ".github", "tests/e2e"]) varrer(d);
  assert.deepEqual(quem.sort(), ["scripts/lab/seed-lab.mjs"], "quem importa a carga fixa");
});

test("L4: nenhum spec escreve nem apaga as linhas fixas ('Uberlandia' exata em vistoria_precos)", () => {
  for (const f of todosOsSpecs) {
    const s = spec(f);
    if (!/from\("vistoria_precos"\)\s*\.(delete|insert|update|upsert)\(/.test(s)) continue;
    assert.doesNotMatch(s, /["'`]Uberlandia["'`]/, `${f}: a cidade exata da carga fixa`);
    assert.doesNotMatch(s, /from\("vistoria_precos"\)\s*\.delete\(\)\s*\.(?!eq\("cidade"|in\("cidade"|in\("id"|eq\("id")/, `${f}: apagar vistoria_precos só por cidade/id exatos`);
  }
});

test("L5: a t303 usa uma cidade com sufixo próprio e não apaga nem semeia 'Uberlândia'", () => {
  const s = spec("t303-avaliadores-credenciados-62b1.spec.ts");
  assert.match(s, /const CIDADE = `Uberlândia t303 \$\{sufixo\}`;/);
  assert.doesNotMatch(s, /"Uberlândia"/, "nenhuma escrita nem leitura com a cidade partilhada");
  assert.match(s, /\.from\("vistoria_precos"\)\.delete\(\)\.eq\("cidade", CIDADE\)/);
  assert.match(s, /\.from\("properties"\)\.update\(\{ city: CIDADE \}\)/, "o imóvel na cidade do spec");
  assert.match(s, /siglaCidade\(CIDADE\)/, "o número do credenciado pela sigla da cidade do spec");
});

test("L6: nenhum spec procura a cidade da Central por data-cidade=\"Uberlândia\"; t1718 e t341 com cidade própria", () => {
  for (const f of todosOsSpecs) assert.doesNotMatch(spec(f), /data-cidade="Uberl[aâ]ndia"\]/, f);
  assert.match(spec("t1718-e1079-central-avaliadores-pelos-mockups.spec.ts"), /const CIDADE = `Uberlândia t1718 \$\{sufixo\}`;/);
  const t341 = spec("t341-credenciamento-avaliador-62a.spec.ts");
  assert.match(t341, /const CIDADE = `Uberlândia t341 \$\{sufixo\}`;/);
  assert.doesNotMatch(t341, /"Uberlândia"/);
  assert.match(t341, /\.from\("properties"\)\.update\(\{ city: CIDADE \}\)/);
});

test("L7: a t1838 exige uma linha de Uberlândia gravada sem acento (o mapa do nome provado no ecrã)", () => {
  const s = spec("t1838-e1291-recrutamento.spec.ts");
  assert.match(s, /\.some\(\(l\) => l\.cidade === "Uberlandia"\)/);
  assert.doesNotMatch(s, /\.from\("vistoria_precos"\)\.(delete|insert|update|upsert)/, "a t1838 só lê");
});
