/* E777 — o resumo "R$ X em N meses" existe UMA vez (cartao-preco.ts) e é reusado por cartão, barra fixa, reserva e cartão lateral. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { resumoEmMeses } from "./cartao-preco.ts";

test("resumoEmMeses: plural e singular", () => {
  assert.match(resumoEmMeses(8900, 2), /^R\$\s?8\.900 em 2 meses$/);
  assert.match(resumoEmMeses(4100, 1), /^R\$\s?4\.100 em 1 mês$/);
});

test("nenhum outro arquivo escreve 'em N meses' à mão: todos usam resumoEmMeses", () => {
  const raiz = new URL("../", import.meta.url).pathname;
  const achados: string[] = [];
  const ler = (d: string) => { for (const n of readdirSync(d)) { const p = join(d, n); if (statSync(p).isDirectory()) ler(p); else if (/\.tsx?$/.test(n) && !/\.test\.ts$/.test(n) && !p.endsWith("cartao-preco.ts")) {
    const s = readFileSync(p, "utf8");
    if (/\}\s*em\s*(\$\{[^}]+\}|\{[^}]+\})\s*(meses|\$\{[^}]*m[eê]s)/.test(s) && !/financeiro|modelo-negocio/.test(p)) achados.push(p.slice(raiz.length));
  } } };
  ler(join(raiz, "lib")); ler(join(raiz, "components/property")); ler(join(raiz, "components"));
  assert.deepEqual(achados, []);
});

test("cartão, barra fixa, reserva e cartão lateral importam resumoEmMeses", () => {
  // Asserção alterada (I3 regra final, ORDEM-DUET-2004): o cartão lateral saiu da lista — sem datas, escreve o "Total por N meses" de totalDaPagina (i3-regra-final R1).
  for (const f of ["lib/cartao-estadia.ts", "lib/barra-fixa-imovel.ts", "lib/reserva-imovel.ts"]) {
    assert.match(readFileSync(new URL(`../${f}`, import.meta.url), "utf8"), /resumoEmMeses/, f);
  }
});

// E756 (reprovado ao vivo em 11/11/2026, devolvido à Pista B; vigia 12/11: regra única de composição em todas as superfícies): com 1 mês o cartão lateral dizia o total do MÊS ("resumoEmMeses(preco.total, 1)"), sem as limpezas que a conta logo abaixo
// somava. Agora o total de 1 mês também vem de estadiaDoImovel (a mesma função do cartão da busca e da prévia do dono).
test("E744/E756: o cartão lateral da página do imóvel diz o total de 1 mês pela regra única (igual ao cartão da busca)", () => {
  // Asserção alterada (4420 delta 2, ORDEM-DUET-2006): o topo da caixa saiu para o componente único CaixaDoTotal (página e prévia);
  // o total escrito é o de totalDaPagina (igual ao cartão da busca), também com 1 mês e com datas.
  const src = readFileSync(new URL("../components/property/caixa-do-total.tsx", import.meta.url), "utf8");
  // Asserção alterada (A20, 16/12): a caixa lê valorETotalDoAnuncio (que usa totalDaPagina por dentro) para o "Valor por …" e o "Total da estadia, com as limpezas".
  assert.match(src, /valorETotalDoAnuncio\(property, meses, dias\)/);
  // Asserção alterada (4420 delta 3, t1603): o "·" saiu do texto do total (fica num span aria-hidden à parte). Antes: /· \{total\.texto\}/.
  // Asserção alterada (A20, 16/12): o span leva o "Valor por …" (total.valor.texto); o total da estadia vem por baixo.
  assert.match(src, /<span data-testid="cartao-lateral-estadia">\{total\.valor\.texto\}<\/span>/);
  assert.doesNotMatch(src, /resumoEmMeses\(preco\.total, 1\)/);
});
