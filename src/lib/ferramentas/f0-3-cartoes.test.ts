/*
  F0-3 completo (ronda do Gerente de 14/12, reverificação F0 da Pista 4): nas páginas das ferramentas vale o cartão do
  mockup aprovado — raio 16, a sombra do mockup e sem borda (`.card` e `.tool` do mockup; só os campos têm contorno).
  A regra de estilo (`main[data-ferramenta] [data-cartao]`, e a classe `vn-caixa` no Fechamento, globals.css) só pega no que leva `data-cartao`: antes só o
  `Panel` levava, e ficaram com contorno e raio 12 os cartões do Desempenho, de Orçamentos, da Carteira, do Simulador,
  dos Recibos e do Fechamento (e os mesmos blocos das outras ferramentas). Esta trava lê os arquivos que desenham as
  páginas das ferramentas: toda caixa `rounded-xl`/`rounded-2xl` com borda neutra (sage-200, line, forest) é cartão e
  leva `data-cartao`. Os avisos de cor (âmbar, champanhe, azul, vermelho) não são cartões e ficam como estão; os
  botões e as linhas de dentro (`rounded-lg`) também.
  Roda: node --test src/lib/ferramentas/f0-3-cartoes.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const D = "../../app/(dashboard)/dashboard/";
const ARQUIVOS_DAS_FERRAMENTAS = [
  `${D}ferramentas/page.tsx`,
  `${D}ferramentas/desempenho-do-anuncio/page.tsx`,
  `${D}ferramentas/orcamentos/page.tsx`,
  `${D}ferramentas/importar-calendario/importar-da-casa.tsx`,
  `${D}ferramentas/preco-justo/page.tsx`,
  `${D}ferramentas/solicitacoes-de-manutencao/page.tsx`,
  `${D}ferramentas/mensagens-programadas/page.tsx`,
  `${D}ferramentas/resumo-do-mes/page.tsx`,
  `${D}carteira/carteira-client.tsx`,
  `${D}comparar-casas/page.tsx`,
  `${D}simulador/page.tsx`,
  `${D}mobilia/mobilia-client.tsx`,
  `${D}tributacao/impostos-client.tsx`,
  `${D}recibos/page.tsx`,
  `${D}fechamento/closing-flow.tsx`,
  `${D}agenda/agenda-client.tsx`,
  `${D}ganhos/page.tsx`,
  `${D}garantias/garantias-client.tsx`,
  `${D}contratos/contratos-client.tsx`,
  `${D}verificacao/page.tsx`,
  "../../components/dashboard/primitives.tsx",
  "../../components/ferramentas/graficos.tsx",
  "../../components/property/exportar-calendario.tsx",
  "../../components/property/importar-calendario.tsx",
  "../../components/ajuda/resposta-rapida.tsx",
  // Os blocos do Simulador e dos Impostos que vêm de componentes (o varrimento no lab achou-os depois da 1.ª cura).
  "../../components/simulador/ui.tsx",
  "../../components/simulador/compartilhar-simulacao.tsx",
  "../../components/reforma/enquadramento-reforma.tsx",
  "../../components/legal-notice.tsx",
];

/** Uma caixa de cartão: raio xl/2xl e a borda neutra da casa (não a de um aviso de cor). */
const CAIXA = /"[^"\n]*\brounded-(?:xl|2xl)\b[^"\n]*"|`[^`\n]*\brounded-(?:xl|2xl)\b[^`\n]*`/g;
const NEUTRA = /(?:^|\s)border(?:\s[^"]*)?\sborder-(?:sage-200|line|forest)(?:\/\d+)?(?:\s|")|(?:^|\s)border-(?:sage-200|line|forest)(?:\/\d+)?\s(?:[^"]*\s)?border(?:\s|")/;

/** O texto da tag JSX que contém a posição `i`: do último "<" seguido de letra até ao fecho da tag. */
function tagEm(fonte: string, i: number): string {
  const ini = fonte.lastIndexOf("<", i);
  let fim = i;
  for (let prof = 0; fim < fonte.length; fim++) {
    const c = fonte[fim];
    if (c === "{") prof++;
    else if (c === "}") prof--;
    else if (c === ">" && prof <= 0 && fonte[fim - 1] !== "=") break;
  }
  return fonte.slice(ini, fim + 1);
}

/** Campos e botões não são cartões: no mockup o campo (`.field`) tem contorno e raio 12; os botões são da família MU-7. */
const NAO_CARTAO = /^<(?:select|input|textarea|button)\b/;

function caixasSemCartao(fonte: string): string[] {
  const fora: string[] = [];
  const linha = (i: number) => fonte.slice(0, i).split("\n").length;
  for (const m of fonte.matchAll(CAIXA)) {
    const cls = ` ${m[0].slice(1, -1)} `;
    if (!NEUTRA.test(`${cls}"`)) continue;
    // Botões e links em pílula (inline-flex) são da família MU-7, não cartões.
    if (/\binline-flex\b/.test(cls)) continue;
    // Uma constante de classes (const base = "…"): contam as tags que a usam.
    const nome = /\bconst\s+(\w+)\s*=\s*$/.exec(fonte.slice(Math.max(0, m.index! - 80), m.index))?.[1];
    const tags = nome
      ? [...fonte.matchAll(new RegExp(`className=\\{\`?\\$?\\{?${nome}\\b`, "g"))].map((u) => tagEm(fonte, u.index!))
      : [tagEm(fonte, m.index!)];
    if (nome && tags.length === 0) fora.push(`${linha(m.index!)}: a constante ${nome} não é usada em className`);
    for (const tag of tags) {
      if (NAO_CARTAO.test(tag)) continue;
      if (!/\bdata-cartao\b/.test(tag) && !/["`\s]vn-caixa\s/.test(tag)) fora.push(`${linha(m.index!)}: ${m[0].slice(0, 90)}`);
    }
  }
  return fora;
}

test("F0-3: nas ferramentas, toda caixa de borda neutra é cartão (data-cartao)", () => {
  for (const f of ARQUIVOS_DAS_FERRAMENTAS) {
    const fonte = readFileSync(new URL(f, import.meta.url), "utf8");
    assert.deepEqual(caixasSemCartao(fonte), [], f);
  }
});

test("F0-3: a trava sabe o que é cartão e o que não é", () => {
  assert.deepEqual(caixasSemCartao(`<div className="rounded-xl border border-sage-200 bg-white p-4">`).length, 1);
  assert.deepEqual(caixasSemCartao(`<li data-cartao className="rounded-xl border border-line p-3">`), []);
  assert.deepEqual(caixasSemCartao(`<div\n  className="rounded-2xl border border-forest bg-forest"\n  data-cartao\n  onClick={() => x > 1}\n>`), []);
  assert.deepEqual(caixasSemCartao(`<div className="rounded-xl border border-amber-200 bg-amber-50 p-4">`), [], "aviso de cor não é cartão");
  assert.deepEqual(caixasSemCartao(`<div className="rounded-lg border border-sage-200 p-3">`), [], "linha de dentro não é cartão");
  assert.deepEqual(caixasSemCartao(`<div className="rounded-xl bg-surface-2 p-4">`), [], "sem borda não é cartão");
  assert.deepEqual(caixasSemCartao(`<div className="vn-caixa rounded-xl border border-sage-200 p-4">`), [], "no Fechamento, a classe vn-caixa");
  assert.deepEqual(caixasSemCartao(`<select className="h-11 rounded-xl border border-line px-3">`), [], "campo não é cartão");
  assert.deepEqual(caixasSemCartao(`<button className="rounded-xl border border-sage-200 px-4">`), [], "botão não é cartão");
  assert.deepEqual(caixasSemCartao(`<a className="inline-flex min-h-11 rounded-xl border border-sage-200 px-4">`), [], "link em pílula não é cartão");
  assert.equal(caixasSemCartao("<div className={`rounded-xl border border-sage-200 p-4 ${className ?? \"\"}`}>").length, 1, "classe em template também conta");
  assert.deepEqual(caixasSemCartao(`<span className="text-xs">\n  x\n</span>\n<div className="text-amber-700">`), [], "nada atravessa linhas");
  const base = `const base = "rounded-xl border border-sage-200 p-4";\n`;
  assert.equal(caixasSemCartao(`${base}<Link href={h} className={\`\${base} x\`}>`).length, 1, "a constante conta pela tag que a usa");
  assert.deepEqual(caixasSemCartao(`${base}<Link data-cartao className={\`\${base} x\`}><div data-cartao className={base}>`), []);
  assert.deepEqual(caixasSemCartao(`const campo = "h-11 rounded-xl border border-line";\n<select className={campo}>`), []);
});

test("F0-3: o padrão do cartão é o do mockup, e só dentro das ferramentas", () => {
  const css = readFileSync(new URL("../../app/globals.css", import.meta.url), "utf8");
  assert.match(css, /main\[data-ferramenta\] \.vn-caixa,\s*main\[data-ferramenta\] \[data-cartao\] \{\s*border-color: transparent;\s*border-radius: 16px;\s*box-shadow: 0 2px 10px rgba\(20, 50, 40, 0\.06\);\s*\}/);
  assert.match(css, /main\[data-ferramenta\] h1\[data-titulo-pagina\] \{\s*font-size: 22px;\s*font-weight: 800;/);
});
