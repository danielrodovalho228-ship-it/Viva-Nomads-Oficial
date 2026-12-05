/*
  H17 (auditoria Hallmark das páginas públicas, 05/12; decisão do Gerente, a seguir à comparação com o mockup
  publico-proprietarios aprovado pelo Daniel a 24/10): em /para-proprietarios, logo a seguir ao topo, havia 4 caixas
  seguidas com o mesmo degrau (pedidos, "Publicamos para você", simulador, "Quanto você paga"). A correção segue o
  mockup, que alterna três tratamentos diferentes:
  1. uma fileira de 4 cartões de valor (pedidos, contrato, identidade, recebe direto), com os textos do mockup; o da
     identidade diz o estado verdadeiro do produto: "Identidade verificada — em breve" (decisão do Gerente);
  2. "Publicamos para você" numa faixa cinzenta SEM borda, com uma foto de imóvel mobiliado da biblioteca à direita
     (nada de fotógrafo: o E718 tirou a promessa de fotos profissionais);
  3. o simulador na faixa verde (igual).
  "Quanto você paga" sai da sequência: vai para depois do simulador, em largura total e sem moldura de caixa, com o
  conteúdo igual (nenhuma palavra muda; a comparação com concorrentes segue por outra via).
  Roda: node --test src/lib/estilo/h17-proprietarios-sem-caixas-iguais.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";

const pagina = fonteSemComentarios(readFileSync(new URL("../../app/(public)/para-proprietarios/page.tsx", import.meta.url), "utf8"));
const comparativo = fonteSemComentarios(readFileSync(new URL("../../components/precos/comparativo-precos.tsx", import.meta.url), "utf8"));
const blocos = pagina.slice(pagina.indexOf('data-testid="proprietarios-blocos-mockup"'), pagina.indexOf('data-testid="proprietarios-quanto-paga"'));
const cartoes = pagina.slice(pagina.indexOf("const CARTOES_VALOR"), pagina.indexOf("];", pagina.indexOf("const CARTOES_VALOR")));
const elemento = (testid: string) => {
  const i = pagina.indexOf(`data-testid="${testid}"`);
  assert.ok(i > 0, `falta ${testid}`);
  return pagina.slice(pagina.lastIndexOf("<", i), pagina.indexOf(">", i) + 1);
};

test("a fileira de 4 cartões de valor do mockup, na ordem e com os textos do mockup (o da identidade com o estado verdadeiro)", () => {
  assert.ok(blocos.includes("{CARTOES_VALOR.map("), "a fileira usa a lista CARTOES_VALOR");
  assert.match(elemento("proprietarios-cartoes-valor"), /className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4"/);
  const titulos = [...cartoes.matchAll(/titulo: "([^"]+)"/g)].map((m) => m[1]);
  assert.deepEqual(titulos, [
    "Pedidos de moradia da sua cidade chegam até você",
    "Contrato digital e recibos automáticos",
    "Identidade verificada — em breve",
    "Você recebe direto, sem a Viva segurar o pagamento",
  ]);
  assert.match(cartoes, /texto: "Receba solicitações compatíveis perto do seu imóvel"/);
  assert.match(cartoes, /texto: "Assine e envie tudo digitalmente, sem burocracia"/);
  assert.match(cartoes, /texto: "Transferência direto para sua conta, de forma segura"/);
  // O cartão da identidade fica só com o estado ("em breve"): nenhum texto que afirme um perfil já validado.
  assert.match(cartoes, /\{ id: "identidade", icone: ShieldCheck, titulo: "Identidade verificada — em breve" \}/);
  assert.doesNotMatch(cartoes, /Perfil validado/);
  // A porta do E718 segue no cartão dos pedidos (ligação de texto, sem botão cheio).
  assert.match(blocos, /href="\/dashboard\/pedidos-cidade"[^>]*data-testid="proprietarios-ver-pedidos"/);
});

test('"Publicamos para você" é uma faixa cinzenta sem borda, com uma foto de imóvel mobiliado (sem fotógrafo)', () => {
  const faixa = elemento("proprietarios-publicamos");
  assert.match(faixa, /bg-surface-2/);
  assert.doesNotMatch(faixa, /\bborder\b|border-line/);
  const i = pagina.indexOf('data-testid="proprietarios-publicamos"');
  const bloco = pagina.slice(i, pagina.indexOf('data-testid="proprietarios-simulador"'));
  assert.match(bloco, /<BrandImage\s+src="\/images\/imoveis\/placeholder-imovel-sala\.webp"/);
  assert.doesNotMatch(bloco, /fot[oó]graf|c[aâ]mera|profission/i);
});

test("os três blocos seguidos têm tratamentos diferentes (cartões com borda · faixa cinzenta sem borda · faixa verde)", () => {
  const cartao = blocos.slice(blocos.indexOf("{CARTOES_VALOR.map("), blocos.indexOf('data-testid="proprietarios-publicamos"'));
  assert.match(cartao, /<li key=\{c\.id\} className="[^"]*rounded-xl border border-line bg-white[^"]*"/);
  assert.match(elemento("proprietarios-simulador"), /bg-forest/);
  assert.doesNotMatch(blocos, /rounded-xl border border-line bg-white p-6 sm:flex-row/, "a caixa larga antiga dos pedidos voltou");
});

test('"Quanto você paga" sai da sequência: depois do simulador, em largura total, sem moldura, com o conteúdo igual', () => {
  const iSim = pagina.indexOf('data-testid="proprietarios-simulador"');
  const iPaga = pagina.indexOf('data-testid="proprietarios-quanto-paga"');
  assert.ok(iPaga > iSim, "o Quanto você paga tem de vir depois do simulador");
  const secao = pagina.slice(pagina.lastIndexOf("<section", iPaga), pagina.indexOf("</section>", iPaga));
  assert.doesNotMatch(secao, /max-w-2xl/);
  assert.match(secao, /<ComparativoPrecos variante="curto" semMoldura \/>/);
  // O componente só ganha a opção de apresentação: as palavras do curto ficam.
  assert.match(comparativo, /semMoldura \? "text-ink" : "rounded-xl border border-sage-200 bg-white p-4 text-ink"/);
  for (const t of ["Quanto você paga", "Viva Nomads (contrato de 3 meses)", "Airbnb (taxa sobre o período)", "QuintoAndar (contrato de 30 meses)", "do total pago, referência"])
    assert.ok(comparativo.includes(t), t);
});
