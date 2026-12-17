// E1418, conformidade com o mockup pedido-moradia-sequencia-completa (ramo mockups, 135ee7f8, aprovado a 12/12/2026).
// Fecha as diferenças da Pista 4 (ronda 8, #4647 e #4670): telas 1 a 5 no celular e a tela 8.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { rotuloSaida } from "./passos-pedido.ts";

const ler = (p: string) => readFileSync(new URL(`../../../${p}`, import.meta.url), "utf8");
const PAGINA = "src/app/(public)/pedidos/novo/page.tsx";

test("C1: a saída diz a data por extenso e os meses (tela 2: «10 de abril de 2027 · 4 meses»)", () => {
  assert.equal(rotuloSaida("2026-12-10", 4), "10 de abril de 2027 · 4 meses");
  assert.equal(rotuloSaida("2026-12-10", 1), "10 de janeiro de 2027 · 1 mês");
  // Sem a entrada ainda não há data: fica só a duração.
  assert.equal(rotuloSaida("", 4), "4 meses");
  assert.equal(rotuloSaida("", 1), "1 mês");
});

test("C2: sem herói — a faixa verde com foto sai do pedido (o mockup abre no «← Voltar» e no título)", () => {
  const d = ler(PAGINA);
  assert.doesNotMatch(d, /Deixe os imóveis virem até você/);
  assert.doesNotMatch(d, /data-testid="pedido-lateral"/);
  assert.doesNotMatch(d, /pedido-lateral\.webp/);
});

test("C3: o começo também tem «← Voltar» (tela 1)", () => {
  const d = ler(PAGINA);
  assert.match(d, /data-testid="pedido-voltar-comeco"/);
});

test("C4: passo 1 — os campos são cartões com o rótulo dentro (Cidade, Entrada, Saída) e o orçamento também", () => {
  const d = ler(PAGINA);
  for (const r of ["Cidade", "Entrada", "Saída", "Até quanto por mês, tudo incluído"]) {
    assert.match(d, new RegExp(`<CartaoCampo rotulo="${r}"`), r);
  }
  // O rótulo fica dentro do cartão, em maiúsculas pequenas (.field .fl do mockup; sem espaçamento, pela regra da casa).
  assert.match(d, /const ROTULO_NO_CARTAO = "block text-\[11\.5px\] font-semibold uppercase text-muted"/);
});

test("C5: passo 1 — sai o «Por quanto tempo»; a duração escolhe-se na Saída; os bairros vão para «Mais detalhes»", () => {
  const d = ler(PAGINA);
  assert.doesNotMatch(d, /Por quanto tempo/);
  assert.match(d, /rotuloSaida\(dataInicio, m\)/);
  const passo1 = d.slice(d.indexOf("{passo === 1 && ("), d.indexOf("{passo === 2 && ("));
  assert.doesNotMatch(passo1, /pedido-bairro"/, "os bairros saem do passo 1");
  // A validade (E370) fica no passo 1: a Pista 4 não a apontou e é regra própria.
  assert.match(passo1, /data-testid="pedido-validade"/);
  const mais = d.indexOf('data-testid="pedido-mais-detalhes"');
  assert.ok(mais > 0 && d.indexOf('data-testid="pedido-bairro"') > mais, "os bairros ficam dentro de «Mais detalhes»");
});

test("C6: rever — sem «Alterar» em cada linha (a revisão é só a leitura)", () => {
  const d = ler(PAGINA);
  const rever = d.slice(d.indexOf('data-testid="pedido-revisao"'), d.indexOf("</dl>", d.indexOf('data-testid="pedido-revisao"')));
  assert.doesNotMatch(rever, /Alterar/);
});

test("C7: tela 8 — «← Voltar» em vez do caminho; botões de largura total; sem o terceiro botão", () => {
  const d = ler("src/app/(public)/cidades/[cidade]/page.tsx");
  const tela8 = d.slice(d.indexOf("function CidadeSemOperacao"));
  assert.match(tela8, /data-testid="cidade-sem-operacao-voltar"/);
  assert.doesNotMatch(tela8, /<nav/);
  assert.doesNotMatch(tela8, /cidade-sem-operacao-cidades/);
  assert.match(tela8, /data-testid="cidade-sem-operacao-pedido"/);
  assert.match(tela8, /className="w-full"[^>]*data-testid="cidade-sem-operacao-pedido"|data-testid="cidade-sem-operacao-pedido"[^>]*className="w-full"/);
  const lista = ler("src/components/pedidos/lista-de-interessados.tsx");
  assert.match(lista, /className="mt-3 w-full"\s+disabled=\{enviando\}\s+data-testid="interessados-entrar"/);
});
