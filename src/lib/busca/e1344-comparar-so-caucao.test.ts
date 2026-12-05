/* Roda: node --test src/lib/busca/e1344-comparar-so-caucao.test.ts
  E1344 (L-067 da Lótus, classe B; ORDEM-DUET-1951): no comparar, o seguro-fiança aparecia listado como garantia com a
  bandeira do garantidor desligada. A linha "Caução" segue a regra do resto do site (E1317): bandeira desligada → só a
  caução, com {REGRA_CAUCAO}; bandeira ligada → a caução e, se o dono o aceitou, o seguro-fiança.
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";
import { garantiasDoComparar, montarTabela } from "./comparar.ts";
import { REGRA_CAUCAO } from "../caucao-regra.ts";
import type { Property } from "../types.ts";

const SO_CAUCAO = `Caução: ${REGRA_CAUCAO}`;
const imovel = (o: Partial<Property>): Property => ({ id: "x", title: "t", monthlyPrice: 2000, bedrooms: 1, bathrooms: 1, rating: 0, reviewCount: 0, prepFee: 0, ...o }) as Property;
const linhaCaucao = (ps: Property[], fiancaAtiva: boolean) => montarTabela(ps, { fiancaAtiva }).find((l) => l.chave === "caucao")!.valores;

test("K1 bandeira desligada: só a caução, com a regra — o seguro-fiança aceito não aparece", () => {
  assert.equal(garantiasDoComparar(["caucao_avista", "seguro_fianca"], false), SO_CAUCAO);
  assert.equal(garantiasDoComparar(["seguro_fianca"], false), SO_CAUCAO);
  assert.equal(garantiasDoComparar(["caucao_avista"], false), SO_CAUCAO);
  const c = linhaCaucao([imovel({ garantiasAceitas: ["caucao_avista", "seguro_fianca"] }), imovel({ garantiasAceitas: ["caucao_avista"] })], false);
  assert.deepEqual(c, [SO_CAUCAO, SO_CAUCAO]);
  for (const v of c) assert.doesNotMatch(v, /seguro/i);
});

test("K2 bandeira ligada: a caução e, só se o dono o aceitou, o seguro-fiança", () => {
  assert.equal(garantiasDoComparar(["caucao_avista", "seguro_fianca"], true), `${SO_CAUCAO} · Seguro-fiança`);
  assert.equal(garantiasDoComparar(["caucao_avista"], true), SO_CAUCAO);
  assert.deepEqual(linhaCaucao([imovel({ garantiasAceitas: ["caucao_avista", "seguro_fianca"] }), imovel({ garantiasAceitas: ["caucao_avista"] })], true), [`${SO_CAUCAO} · Seguro-fiança`, SO_CAUCAO]);
});

test("K3 a caução é a regra de todos: sem lista gravada (ou com chaves aposentadas) mostra a caução, nunca outra garantia", () => {
  for (const f of [false, true]) {
    assert.equal(garantiasDoComparar([], f), SO_CAUCAO);
    assert.equal(garantiasDoComparar(null, f), SO_CAUCAO);
    assert.equal(garantiasDoComparar(["caucao_parcelada", "titulo"], f), SO_CAUCAO);
  }
});

test("K4 o reforço do pet continua a mandar na linha", () => {
  const pet = imovel({ garantiasAceitas: ["caucao_avista", "seguro_fianca"], petsRegras: { especies: ["cao"], porteMax: "M", qtdMax: 1, reforcoCaucao: 500, regrasCondominio: "", valorPet: 0, valorPetTipo: "reembolsavel" } });
  assert.match(linhaCaucao([pet], false)[0], /Reforço de R\$ 500/);
});

test("K5 a página usa a bandeira do site: montarTabela tem a bandeira por padrão e a página não a força", () => {
  const c = fonteSemComentarios(readFileSync("src/lib/busca/comparar.ts", "utf8"));
  assert.match(c, /import \{ GARANTIDOR_DIGITAL_ATIVO \} from "\.\.\/guarantees\.ts";/);
  assert.match(c, /export function montarTabela\(imoveis: readonly Property\[\], opts: \{ fiancaAtiva: boolean \} = \{ fiancaAtiva: GARANTIDOR_DIGITAL_ATIVO \}\)/);
  assert.match(c, /garantiasDoComparar\(p\.garantiasAceitas, opts\.fiancaAtiva\)/);
  assert.doesNotMatch(c, /garantiaLabel/, "a linha já não lista as chaves gravadas");
  const pagina = fonteSemComentarios(readFileSync("src/app/(public)/comparar/page.tsx", "utf8"));
  assert.doesNotMatch(pagina, /fiancaAtiva/, "a página não força a bandeira");
});
