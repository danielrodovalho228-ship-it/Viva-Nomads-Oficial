/*
  E1361 — a perna de DESENHO do simulador do imóvel (Gerente, 09/12/2026; o cálculo já está provado ao vivo, #4471).
  (a) O exemplo abre PRÉ-preenchido e editável, com o aviso de que é exemplo, e nunca entra no anúncio (coordenador).
      O botão do exemplo só aparece depois de "Limpar", para voltar a ele.
  (b) A linha visível "o que esta conta não inclui", pedida pelo Daniel — o rodapé "Estimativa ilustrativa" não a
      substitui. Fica no topo da coluna do resultado, à vista com ou sem conta.
  (c) O teaser de /para-proprietarios perde "A Viva não preenche valor nenhum por você" e alinha com a leitura nova.
  Roda: node --test src/lib/e1361-desenho-simulador.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fonteSemComentarios } from "./fonte-sem-comentarios.ts";
import { O_QUE_NAO_INCLUI } from "./exemplo-simulador.ts";
import { TEASER_SIMULADOR } from "./simulador-na-conta.ts";

const ler = (rel: string) => fonteSemComentarios(readFileSync(new URL(`../${rel}`, import.meta.url), "utf8"));
const TELA = ler("app/(dashboard)/dashboard/simulador/page.tsx");
const PROP = ler("app/(public)/para-proprietarios/page.tsx");

test("E1361 (a): a tela abre com o exemplo preenchido, editável e com o aviso", () => {
  assert.match(TELA, /useState<EntradaImovel>\(entradaDoExemplo\)/);
  assert.match(TELA, /const \[exemplo, setExemplo\] = useState\(true\);/);
  assert.match(TELA, /\{exemplo && \(\s*<p [^>]*data-testid="sim-exemplo-aviso">\s*\{AVISO_EXEMPLO\}/);
  // Voltar ao exemplo só depois de limpar (ou de usar o anúncio).
  assert.match(TELA, /\{!exemplo && \(\s*<button\s+type="button"\s+onClick=\{usarExemplo\}\s+data-testid="sim-exemplo"[\s\S]{0,300}?>\s*Voltar ao exemplo\s*<\/button>/);
  assert.doesNotMatch(TELA, /Ver um exemplo preenchido/);
  // O hero e o "Como calculamos" não dizem mais que nada vem preenchido.
  assert.doesNotMatch(TELA, /Nada vem preenchido|não preenche nenhum valor|não preenche valor nenhum/);
});

test("E1361 (b): a linha 'o que esta conta não inclui' fica à vista no topo do resultado, com ou sem conta", () => {
  assert.equal(
    O_QUE_NAO_INCLUI,
    "O que esta conta não inclui: imposto de renda sobre o aluguel, manutenção e reparos do imóvel (além da reposição da mobília), seguro, limpeza, valorização do imóvel e financiamento.",
  );
  assert.match(TELA, /<p [^>]*data-testid="sim-nao-inclui">\s*\{O_QUE_NAO_INCLUI\}\s*<\/p>/);
  const resultado = TELA.indexOf('className="space-y-4" data-testid="sim-resultado"');
  const linha = TELA.indexOf('data-testid="sim-nao-inclui"');
  const vazio = TELA.indexOf('data-testid="sim-vazio"');
  assert.ok(resultado > 0 && resultado < linha && linha < vazio, "dentro da coluna do resultado, antes do estado vazio e da conta");
});

test("E1361 (c): o teaser de /para-proprietarios alinha com o exemplo e perde a frase antiga", () => {
  assert.equal(TEASER_SIMULADOR, "Estime quanto o seu imóvel pode render por mês. O simulador abre com um exemplo que você ajusta aos seus números, e nada do exemplo vai para o seu anúncio.");
  assert.doesNotMatch(PROP, /não preenche valor nenhum/);
  assert.match(PROP, /<p className="mt-1 text-base text-white\/85">\{TEASER_SIMULADOR\}<\/p>/);
});
