/*
  E1427, curas de conformidade das telas do fim do menu (15 a 18) — a letra do mockup aprovado. Matriz da Pista 4
  (#4636, "varredura menu → destino", 13/12): d15 "a letra das linhas tem 16 px contra cerca de 13,5"; d18 "o título tem
  20 px"; d6 (as mesmas peças) "o título do cartão tem 16 px contra 13". Os valores são os do CSS do mockup
  (docs/mockups/menu-destinos-celular.html, ramo `mockups`):
    h2.t 21px · .row b 13.8px · .row span 12.3px · .row .r 12.8px (700 no mockup; a casa só tem 400 e 600, regras-estilo) · .card h3 14.5px · .card p 12.8px · p.intro 13px
  Um sítio só para a letra (LETRA_DO_FIM, na peça comum); as telas usam-no e não escrevem tamanho à mão.
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";
import { violacoesEstilo } from "../estilo/regras-estilo.ts";

const RAIZ = new URL("../../../", import.meta.url).pathname;
const ler = (p: string) => readFileSync(join(RAIZ, p), "utf8");
const PECA = "src/components/menu-unico/tela-do-fim.tsx";
const TELAS = [
  "src/app/(dashboard)/dashboard/fale-com-a-viva/page.tsx",
  "src/app/(dashboard)/dashboard/avalie-o-aplicativo/page.tsx",
  "src/app/(dashboard)/dashboard/configuracoes/page.tsx",
  "src/app/(dashboard)/dashboard/sair/page.tsx",
  "src/components/menu-unico/confirmar-saida.tsx",
  "src/app/(dashboard)/dashboard/imoveis/editar/page.tsx",
];

test("a letra do mockup num sítio só (LETRA_DO_FIM), com os valores do CSS aprovado", () => {
  const f = fonteSemComentarios(ler(PECA));
  const bloco = f.match(/export const LETRA_DO_FIM = \{([\s\S]*?)\} as const;/);
  assert.ok(bloco, "LETRA_DO_FIM exportado da peça comum");
  const valores = Object.fromEntries([...bloco[1].matchAll(/(\w+): "([^"]+)"/g)].map((m) => [m[1], m[2]]));
  assert.deepEqual(valores, {
    titulo: "text-[21px]",
    rotulo: "text-[13.8px]",
    apoio: "text-[12.3px]",
    valor: "text-[12.8px] font-semibold",
    cartao: "text-[14.5px]",
    texto: "text-[12.8px]",
    intro: "text-[13px]",
  });
});

test("as peças usam a letra do mockup: título, título do cartão e a linha (nome, apoio, valor)", () => {
  const f = fonteSemComentarios(ler(PECA));
  // Asserção alterada (decisão do Gerente, MU-9, 14/12: "o mockup vence"): a tinta passa à do mockup (COR_DO_FIM, travas
  // em e1427-cores-telas-do-fim.test.ts); a letra, que é o que esta trava confere, fica a mesma e no mesmo lugar.
  assert.match(f, /<h1 className=\{cn\("font-title font-semibold", COR_DO_FIM\.tinta, LETRA_DO_FIM\.titulo\)\}>/);
  assert.match(f, /<h2 className=\{cn\("mb-1 font-semibold", COR_DO_FIM\.tinta, LETRA_DO_FIM\.cartao\)\}>/);
  assert.match(f, /<span className=\{cn\("block font-semibold", COR_DO_FIM\.tinta, LETRA_DO_FIM\.rotulo\)\}>\{rotulo\}<\/span>/);
  assert.match(f, /<span className=\{cn\("block", COR_DO_FIM\.apoio, LETRA_DO_FIM\.apoio\)\}>\{apoio\}<\/span>/);
  assert.match(f, /cn\("shrink-0", LETRA_DO_FIM\.valor, perigo \? "text-red-700" : COR_DO_FIM\.tinta\)/);
  assert.deepEqual(violacoesEstilo(ler(PECA)), []);
});

test("as telas 15 a 18 (e o Editar anúncio, nas mesmas peças) não escrevem tamanho de letra à mão", () => {
  for (const t of [PECA, ...TELAS]) {
    const f = fonteSemComentarios(ler(t));
    const amao = f.match(/\btext-(xs|sm|base|lg|xl|2xl)\b/g) ?? [];
    assert.deepEqual(amao, [], `${t}: tamanho à mão (${amao.join(", ")}); a letra vem de LETRA_DO_FIM`);
    if (t !== PECA) assert.match(f, /LETRA_DO_FIM\.\w+/, `${t}: usa LETRA_DO_FIM`);
    assert.deepEqual(violacoesEstilo(ler(t)), [], t);
  }
});
