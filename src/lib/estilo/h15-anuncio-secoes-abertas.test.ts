/*
  H15 (auditoria Hallmark das páginas públicas, 05/12; julgamento do Gerente: ABRIR as secções). Na página do anúncio,
  quase todas as secções da coluna principal eram caixas com borda, sempre o mesmo degrau. O mockup aprovado (imovel-cta,
  24/10) tem o mesmo problema; o Gerente julgou: as secções INFORMATIVAS perdem a borda e ficam como listas com ícone, no
  padrão aberto que "O que está incluído" já usa — as 3 caixas do topo (destaques), as regras da estadia, o Bom saber, o
  Nível, o Padrão mínimo e a Privacidade. A caixa fica só para o que é ação ou aviso: a caução e o pagamento, a coluna do
  preço e os avisos. O PR fica em rascunho até o Daniel ver (afasta-se do mockup aprovado).
  Roda: node --test src/lib/estilo/h15-anuncio-secoes-abertas.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";

const ler = (f: string) => fonteSemComentarios(readFileSync(new URL(`../../components/${f}`, import.meta.url), "utf8"));
const INFORMATIVAS = {
  "as 3 caixas do topo (destaques)": "property/destaques-imovel.tsx",
  "regras da estadia": "property/stay-rules.tsx",
  "Bom saber": "property/bom-saber.tsx",
  "Nível": "niveis/nivel-imovel.tsx",
  "Padrão mínimo": "conforto/padrao-minimo-imovel.tsx",
  "Privacidade": "property/privacidade-acesso.tsx",
} as const;

/** As listas de classes que desenham uma caixa: raio com borda, ou o fundo branco de cartão. */
function caixas(src: string): string[] {
  return [...src.matchAll(/className=(?:"([^"]*)"|\{`([^`]*)`\})/g)]
    .map((m) => m[1] ?? m[2])
    .filter((c) => {
      const t = c.split(/\s+/);
      const raio = t.some((x) => /^rounded(-|$)/.test(x));
      const borda = t.some((x) => /^border(-(?!t\b|b\b|none\b)[\w-]+)?$/.test(x));
      return (raio && borda) || t.includes("bg-white");
    });
}

for (const [nome, f] of Object.entries(INFORMATIVAS)) {
  test(`${nome}: aberta, sem caixa (nem raio com borda, nem fundo branco de cartão)`, () => {
    assert.deepEqual(caixas(ler(f)), []);
  });
}

// Asserção alterada (E1454 fatia 1, 12/12): a caução e o pagamento saíram da caixa das Regras e são o 1º tema do Bom saber
// (aberto, mockup aprovado); as Regras ficam só com a lista aberta.
test("a caução e o pagamento: 1º tema do Bom saber; as Regras sem caixa", () => {
  assert.doesNotMatch(ler("property/stay-rules.tsx"), /rounded-xl bg-sage-100\/60 p-4|Caução e pagamento/);
  assert.match(readFileSync(new URL("../anuncio/resumos-imovel.ts", import.meta.url), "utf8"), /titulo: "Caução e pagamento"/);
});

test("as secções abertas seguem o padrão de 'O que está incluído': ícone à esquerda e o texto ao lado", () => {
  assert.match(ler("property/destaques-imovel.tsx"), /<li key=\{d\.chave\} className="flex items-start gap-3"/);
  // Asserção alterada (E1454 fatia 1, 12/12): a chave da linha é a chave da regra (regrasDaEstadia); o desenho é o mesmo.
  assert.match(ler("property/stay-rules.tsx"), /<li key=\{r\.chave\} className="flex items-start gap-3 sm:odd:last:col-span-2"/);
});

test("o detector de caixas apanha a caixa e deixa passar o aberto", () => {
  assert.equal(caixas('<li className="flex gap-3 rounded-xl border border-sage-200 px-3" />').length, 1);
  assert.equal(caixas('<ul className="divide-y divide-line rounded-xl border border-line bg-white" />').length, 1);
  assert.equal(caixas('<section className="bg-white p-4" />').length, 1);
  assert.equal(caixas('<li className="flex items-start gap-3" />').length, 0);
  assert.equal(caixas('<dl className="mt-3 divide-y divide-line border-t border-line text-sm" />').length, 0);
  assert.equal(caixas('<div className="mt-4 rounded-xl bg-sage-100/60 p-4" />').length, 0);
});
