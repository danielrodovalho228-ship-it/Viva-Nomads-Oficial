/*
  A fonte única da guarda de anfitrião (o registo pequeno do E1282; ORDEM-DUET 1625). A semente (elenco.mjs,
  travaDaSemente) e o leitor da caixa (ler-caixa.mjs, travaDoLeitor) recusam correr contra o banco de produção comparando
  o endereço de testes com PRODUCAO_SUPABASE_HOST — mas cada um tinha a sua conta: a semente o `hostname`, o leitor o
  `host` (com a porta), e os dois comparavam com o valor da variável CRU. Um PRODUCAO_SUPABASE_HOST escrito como
  "https://<ref>.supabase.co/", com maiúsculas ou com a porta, deixava a guarda passar em silêncio.
    H1  normalizarAnfitriao: o nome do anfitrião, em minúsculas, sem esquema, porta, caminho nem espaços; vazio ou
        inválido → null;
    H2  mesmoAnfitriao: o mesmo anfitrião em qualquer das formas; anfitriões diferentes não;
    H3  executado: a semente e o leitor recusam quando a variável de produção aponta para o mesmo projeto em QUALQUER
        forma (hoje passavam com "https://…/", com a porta ou com maiúsculas);
    H4  uma só fonte: os dois guiões usam a função partilhada e já não têm conta própria.
  Roda: node --test tests/teste/guarda-anfitriao.test.ts
*/
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { mesmoAnfitriao, normalizarAnfitriao } from "../../scripts/teste/guarda-anfitriao.mjs";
import { travaDaSemente } from "../../scripts/teste/elenco.mjs";
import { travaDoLeitor } from "../../scripts/teste/ler-caixa.mjs";
import { fonteSemComentarios } from "../../src/lib/fonte-sem-comentarios.ts";

const TESTE = "https://abcteste.supabase.co";
const PROD = "prodref.supabase.co";

test("H1 — normalizarAnfitriao: só o nome, em minúsculas; vazio ou inválido é null", () => {
  for (const v of ["prodref.supabase.co", "PRODREF.supabase.co", "https://prodref.supabase.co", "https://prodref.supabase.co/", "prodref.supabase.co:443", "https://prodref.supabase.co:443/rest/v1", " prodref.supabase.co\n", "prodref.supabase.co:5432"]) {
    assert.equal(normalizarAnfitriao(v), PROD, JSON.stringify(v));
  }
  for (const v of ["", "   ", undefined, null, "http://", "::::"]) assert.equal(normalizarAnfitriao(v as string), null, JSON.stringify(v));
});

test("H2 — mesmoAnfitriao: o mesmo anfitrião em qualquer forma; diferentes não; um lado vazio não é 'o mesmo'", () => {
  assert.equal(mesmoAnfitriao("https://prodref.supabase.co", "PRODREF.supabase.co"), true);
  assert.equal(mesmoAnfitriao("https://prodref.supabase.co:443/", "https://prodref.supabase.co/"), true);
  assert.equal(mesmoAnfitriao(TESTE, PROD), false);
  assert.equal(mesmoAnfitriao("", PROD), false);
  assert.equal(mesmoAnfitriao(TESTE, ""), false);
  // Apertado depois do produto (declarado — o mutante "vazios são o mesmo" sobrevivia): dois lados vazios não são o mesmo.
  assert.equal(mesmoAnfitriao("", ""), false);
  assert.equal(mesmoAnfitriao(undefined, "   "), false);
});

const base = { TESTE_SENHA: "x".repeat(16), TESTE_SUPABASE_SERVICE_ROLE_KEY: "k" };
const RECUSA_SEMENTE = /é o de produção: recusado/;
const RECUSA_LEITOR = /aponta para o banco de produção: recusado/;

test("H3 — executado: a semente e o leitor recusam o projeto de produção em qualquer forma da variável", () => {
  for (const producao of ["prodref.supabase.co", "https://prodref.supabase.co/", "PRODREF.SUPABASE.CO", "prodref.supabase.co:443"]) {
    const env = { ...base, TESTE_SUPABASE_URL: "https://prodref.supabase.co", PRODUCAO_SUPABASE_HOST: producao };
    assert.ok(travaDaSemente(env).some((e) => RECUSA_SEMENTE.test(e)), `a semente, com ${producao}`);
    assert.ok(travaDoLeitor(env).some((e) => RECUSA_LEITOR.test(e)), `o leitor, com ${producao}`);
  }
  const certo = { ...base, TESTE_SUPABASE_URL: TESTE, PRODUCAO_SUPABASE_HOST: "https://prodref.supabase.co/" };
  assert.deepEqual(travaDaSemente(certo), [], "o banco de testes com a variável em forma de endereço: passa");
  assert.deepEqual(travaDoLeitor(certo), []);
  const semProd = { ...base, TESTE_SUPABASE_URL: TESTE, PRODUCAO_SUPABASE_HOST: "https://" };
  assert.ok(travaDaSemente(semProd).some((e) => /falta PRODUCAO_SUPABASE_HOST/.test(e)), "a variável inválida conta como em falta");
  assert.ok(travaDoLeitor(semProd).some((e) => /falta PRODUCAO_SUPABASE_HOST/.test(e)));
});

test("H4 — uma só fonte: a semente e o leitor usam a guarda partilhada e não têm conta própria", () => {
  for (const f of ["scripts/teste/elenco.mjs", "scripts/teste/ler-caixa.mjs"]) {
    const g = fonteSemComentarios(readFileSync(f, "utf8"));
    assert.match(g, /from "\.\/guarda-anfitriao\.mjs"/, f);
    assert.doesNotMatch(g, /const hostDe = /, `${f}: sem conta própria`);
    assert.doesNotMatch(g, /String\(env\.PRODUCAO_SUPABASE_HOST \?\? ""\)\.trim\(\)\.toLowerCase\(\)/, `${f}: a variável não se compara crua`);
  }
});
