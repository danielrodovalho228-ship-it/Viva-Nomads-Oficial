/*
  t2047 na prévia (E287): o visitante recebia 307 em vez do 403/405 da rota de envio às pioneiras.
  Causa: o `x-vercel-set-bypass-cookie: true` que a suíte manda em cada pedido. Sem o cookie de bypass (sessão vazia), a
  proteção da prévia da Vercel responde com um redirecionamento para o gravar, e a spec lê o código com
  `maxRedirects: 0`. Prova do vermelho: E2E da prévia do #4715 (job 152456932717) e do #4799 (job 152485889110).
  Trava: a t2047 pede por um contexto do visitante sem esse cabeçalho, mantendo a marca de teste e o bypass.
  Roda: node --test src/lib/ci/t2047-previa-sem-redirecionamento.test.ts
*/
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { cabecalhosSemGravarCookie } from "../../../tests/e2e/fixtures/pedido-sem-redirecionamento.ts";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";

const SPEC = readFileSync(new URL("../../../tests/e2e/specs/t2047-e287-rota-so-admin-visitante.spec.ts", import.meta.url), "utf8");
const codigo = fonteSemComentarios(SPEC);

test("t2047-p1: os cabeçalhos do visitante perdem só o pedido para gravar o cookie de bypass", () => {
  const suite = { "x-vn-origem": "e2e", "x-vercel-protection-bypass": "segredo", "x-vercel-set-bypass-cookie": "true" };
  assert.deepEqual(cabecalhosSemGravarCookie(suite), { "x-vn-origem": "e2e", "x-vercel-protection-bypass": "segredo" });
  assert.deepEqual(cabecalhosSemGravarCookie({ "X-Vercel-Set-Bypass-Cookie": "true", "x-vn-origem": "e2e" }), { "x-vn-origem": "e2e" });
  // Fora da prévia (local, produção) não há bypass: os cabeçalhos ficam como estão.
  assert.deepEqual(cabecalhosSemGravarCookie({ "x-vn-origem": "e2e" }), { "x-vn-origem": "e2e" });
  assert.deepEqual(cabecalhosSemGravarCookie(undefined), {});
});

test("t2047-p2: a spec pede pelo contexto do visitante sem o cookie de bypass, e não pelo `request` da suíte", () => {
  assert.match(codigo, /import \{ pedidoDoVisitante \} from "\.\.\/fixtures\/pedido-sem-redirecionamento";/);
  assert.match(codigo, /await pedidoDoVisitante\(playwright, baseURL, extraHTTPHeaders\)/);
  assert.doesNotMatch(codigo, /async \(\{[^}]*\brequest\b[^}]*\}\)/, "o `request` da suíte leva o x-vercel-set-bypass-cookie");
  assert.match(codigo, /\.dispose\(\)/, "o contexto próprio é fechado");
});

test("t2047-p3: a regra da spec não muda (um POST → 403 «Só admin.», um GET → 405, sem seguir redirecionamentos)", () => {
  assert.match(codigo, /\.post\(ROTA, \{ data: \{\}, maxRedirects: 0 \}\)/);
  assert.match(codigo, /\.toBe\(403\)/);
  assert.match(codigo, /toEqual\(\{ erro: "Só admin\." \}\)/);
  assert.match(codigo, /\.get\(ROTA, \{ maxRedirects: 0 \}\)/);
  assert.match(codigo, /\.toBe\(405\)/);
  assert.equal(codigo.match(/\.(post|get)\(ROTA/g)?.length, 2, "um só pedido de cada (condição do Gerente)");
});
