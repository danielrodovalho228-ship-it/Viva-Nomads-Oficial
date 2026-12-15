/*
  Pista 4, ronda F0 de 14/12 (comentário 7683104541 no #4685), cabeça f4c8c9e7c: as linhas F0-1 a F0-6 e a tela 18.
   F0-1 os porquês (sr-only) dos passos fechados do Fechamento escapavam à faixa com rolagem e alargavam a página a 390;
   F0-2 o demo do Fechamento mostrava "← Voltar" e "← Interessados" seguidos;
   F0-3 nas ferramentas (decisão do Gerente, 14/12: vale o mockup — peso 800, raio 16 e a sombra do mockup): h1 22 px/800,
   cartões com raio 16, sem contorno e com a sombra, e o voltar #177245 (o "bold" da casa é 600: a classe é a do 600);
   F0-4 Respostas rápidas abre na lista e em "Nova resposta rápida", nunca com o formulário de saída;
   F0-5 Garantia e Mensagens sem o estado vazio ilustrado; a Garantia das ferramentas sem "Como funciona a caução";
   F0-6 no computador, o cartão sozinho de um grupo fica numa coluna (a grade do mockup é 1fr 1fr);
   tela 18: o demo mostra os 3 passos da verificação.
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { formularioAberto } from "./respostas-tela.ts";
import { paginaDeFerramenta } from "../../config/ferramentas-dono.ts";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";

const ler = (p: string) => readFileSync(p, "utf8");
const src = (p: string) => fonteSemComentarios(ler(p));
const D = "src/app/(dashboard)/dashboard";

test("F0-1 a faixa dos passos e cada passo são o referencial do porquê escondido (não escapa à rolagem)", () => {
  const f = src(`${D}/fechamento/closing-flow.tsx`);
  assert.match(f, /className="relative mb-6 flex items-center gap-2 overflow-x-auto/);
  assert.match(f, /"relative flex items-center gap-2 rounded-full px-3 py-2 text-sm whitespace-nowrap/);
  assert.match(f, /<span id=\{`passo-porque-\$\{i\}`\} className="sr-only">/);
});

test("F0-2 o demo do Fechamento recebe o mesmo voltar do assistente (um voltar só dentro de Ferramentas)", () => {
  const c = src(`${D}/fechamento/closing-client.tsx`);
  assert.match(c, /if \(demo\) return <ClosingFlow ctx=\{SAMPLE_CTX\} demo voltar=\{voltarDoAssistente\(pathname\)\} \/>;/);
});

test("F0-3 nas ferramentas: o título, os cartões e o voltar na forma do mockup, em toda página de ferramenta", () => {
  const sh = src("src/components/layout/dashboard-shell.tsx");
  assert.match(sh, /data-ferramenta=\{paginaDeFerramenta\(pathname\) \? "" : undefined\}/);
  // A mesma fonte do Voltar e do título: as ferramentas que moram fora de /dashboard/ferramentas/ também contam.
  for (const p of ["/dashboard/ferramentas", "/dashboard/carteira", "/dashboard/comparar-casas", "/dashboard/ferramentas/ganhos"]) assert.ok(paginaDeFerramenta(p), p);
  assert.equal(paginaDeFerramenta("/dashboard/garantias"), false);
  const css = ler("src/app/globals.css");
  assert.match(css, /main\[data-ferramenta\] h1\[data-titulo-pagina\] \{\s*font-size: 22px;\s*font-weight: 800;\s*line-height: 1\.2;\s*\}/);
  assert.match(css, /main\[data-ferramenta\] \[data-cartao\] \{\s*border-color: transparent;\s*border-radius: 16px;\s*box-shadow: 0 2px 10px rgba\(20, 50, 40, 0\.06\);\s*\}/);
  assert.match(src("src/components/dashboard/primitives.tsx"), /<section \{\.\.\.resto\} data-cartao className=/);
  const v = src("src/components/layout/voltar-painel.tsx");
  assert.match(v, /text-\[14\.5px\] font-semibold text-\[#177245\] hover:underline" data-testid="voltar-ferramentas"/);
});

test("F0-4 Respostas rápidas: o formulário só quando se pede ou se edita, mesmo sem nenhuma salva", () => {
  assert.equal(formularioAberto({ pedido: false, editando: false, salvas: 0 }), false);
  assert.equal(formularioAberto({ pedido: true, editando: false, salvas: 0 }), true);
  assert.equal(formularioAberto({ pedido: false, editando: true, salvas: 0 }), true);
});

test("F0-5 Garantia e Mensagens sem o vazio ilustrado; a Garantia das ferramentas sem o acordeão", () => {
  const g = src(`${D}/garantias/garantias-client.tsx`);
  assert.match(g, /const naFerramenta = \(usePathname\(\) \?\? ""\)\.startsWith\("\/dashboard\/ferramentas\/"\);/);
  assert.match(g, /linhas\.length === 0 && naFerramenta \? \(\s*<p className="mb-4 text-sm text-muted" data-testid="caucao-vazio">/);
  assert.match(g, /\{!naFerramenta && \(\s*<details/);
  const m = src(`${D}/ferramentas/mensagens-programadas/page.tsx`);
  assert.doesNotMatch(m, /EmptyState/);
  assert.match(m, /contratos\.length > 0 && \(/);
});

test("F0-6 a grade dos grupos é a do mockup (1fr 1fr): o último cartão de um grupo ímpar não estica", () => {
  const p = src(`${D}/ferramentas/page.tsx`);
  assert.match(p, /const GRADE = "grid gap-3 sm:grid-cols-2 sm:gap-4";/);
  assert.doesNotMatch(p, /col-span-full/);
});

test("tela 18: o demo da verificação mostra os 3 passos, e a ação dos passos chega ao botão do demo", () => {
  const v = src(`${D}/verificacao/page.tsx`);
  const demo = v.slice(v.indexOf("function DemoFlow("));
  // ASSERÇÃO ALTERADA (veredito DEFEITO da Pista 4 à F6, 7717579466: a tela 18 na forma do mockup, o estado em vez dos 3 passos): o demo mostra o estado, e o botão de verificar fica dentro do painel.
  assert.match(demo, /<EstadoDaVerificacaoPainel/);
  assert.match(demo, /<Button id="verificacao-acao" variant="gold"/);
});
