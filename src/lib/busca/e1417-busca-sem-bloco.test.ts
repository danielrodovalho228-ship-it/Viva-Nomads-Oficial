/*
  E1417 (escolha do Daniel, 11/12/2026: Sugestão A, com as três correções do coordenador). O bloco por cima da lista
  (contagem + "R$ 0 de taxa para você" + "Descrever o que procuro" + "Publicar pedido" + a caixa verde dos exemplos) sai.
  Fica uma linha pequena com a contagem e uma nota de uma linha sobre os exemplos (sem caixa); o pedido de moradia vira
  um cartão no fim da lista e, na busca vazia, no topo.
  Roda: node --test src/lib/busca/e1417-busca-sem-bloco.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as fonte from "./exemplos-e-pedido.ts";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";

const BUSCA = readFileSync("src/app/(public)/buscar/search-client.tsx", "utf8");
const CARTAO = (() => {
  try {
    return readFileSync("src/components/busca/cartao-pedido-busca.tsx", "utf8");
  } catch {
    return "";
  }
})();

test("E1417-1: o texto do cartão do pedido é exatamente o do coordenador", () => {
  const f = fonte as Record<string, unknown>;
  assert.equal(f.TITULO_CARTAO_PEDIDO, "Não achou o que procurava?");
  assert.equal(f.TEXTO_CARTAO_PEDIDO, "Publique seu pedido e avisamos os proprietários com imóveis compatíveis.");
  assert.equal(`${f.TITULO_CARTAO_PEDIDO} ${f.TEXTO_CARTAO_PEDIDO}`, "Não achou o que procurava? Publique seu pedido e avisamos os proprietários com imóveis compatíveis.");
  assert.equal(f.TEXTO_PUBLICAR_PEDIDO, "Publicar pedido");
});

test("E1417-2: a nota dos exemplos é de uma linha e vem da fonte única", () => {
  assert.equal(fonte.TEXTO_VITRINE_SO_EXEMPLOS, "Anúncios de exemplo, para você ver como a Viva funciona.");
  // A condição é a fonte única (soHaExemplos): só exemplos → nota; um imóvel real → some sozinha.
  const ehEx = (x: { id: string }) => x.id.startsWith("ube-");
  assert.equal(fonte.soHaExemplos([{ id: "ube-1" }, { id: "ube-2" }], ehEx), true);
  assert.equal(fonte.soHaExemplos([{ id: "ube-1" }, { id: "r1" }], ehEx), false);
  const nota = BUSCA.slice(BUSCA.indexOf('data-testid="busca-so-exemplos"') - 200, BUSCA.indexOf('data-testid="busca-so-exemplos"') + 120);
  assert.match(nota, /soHaExemplos\(results, \(p\) => isExemplo\(p\.id\)\) && !exemplosForcados && \(\s*<p className="mb-3 text-sm text-muted" data-testid="busca-so-exemplos">/);
  // Sem a caixa verde; por cima do primeiro cartão.
  assert.doesNotMatch(nota, /bg-sage-100/);
  assert.ok(BUSCA.indexOf('data-testid="busca-so-exemplos"') < BUSCA.indexOf('data-testid="grade-resultados"'));
});

test("E1417-3: os elementos do bloco antigo não aparecem na busca", () => {
  for (const velho of ['data-testid="complemento-busca"', "R$ 0 de taxa para você", 'data-testid="abrir-descrever"', 'data-testid="linha-publicar-pedido"', 'data-testid="busca-vazia-pedido"'])
    assert.ok(!BUSCA.includes(velho), `ainda aparece: ${velho}`);
  // "Descrever o que procuro" sai da tela: nada abre a folha (o código da folha fica, para a entrada poder voltar).
  assert.doesNotMatch(BUSCA, /setDescreverAberto\(true\)/);
  // A contagem fica, discreta, com o lugar em verde.
  assert.match(BUSCA, /data-testid="linha-contagem"/);
  assert.match(BUSCA, /data-testid="titulo-busca-local"/);
});

test("E1417-4: o cartão leva ao formulário do pedido (já preenchido) e é um só componente", () => {
  assert.match(CARTAO, /export function CartaoPedidoBusca\(\{ href, testId, testIdLink \}: \{ href: string; testId: string; testIdLink: string \}\)/);
  assert.match(CARTAO, /<Link href=\{href\} className=\{buttonClasses\(\{ className: "mt-4" \}\)\} data-testid=\{testIdLink\}>\s*\{TEXTO_PUBLICAR_PEDIDO\}\s*<\/Link>/);
  assert.match(CARTAO, /\{TITULO_CARTAO_PEDIDO\}/);
  assert.match(CARTAO, /\{TEXTO_CARTAO_PEDIDO\}/);
  assert.match(CARTAO, /border-dashed/);
  assert.match(BUSCA, /const pedidoHref = useMemo\(/);
});

test("E1417-5: no fim da lista sempre (com resultados) e, na busca vazia, no topo", () => {
  assert.match(BUSCA, /\{PEDIDO_MORADIA_ON && results\.length > 0 && <CartaoPedidoBusca href=\{pedidoHref\} testId="busca-cartao-pedido" testIdLink="busca-cartao-pedido-ir" \/>\}/);
  // Na busca vazia (não a do nível, que tem o "Ver todos"), o cartão vem antes de todo o bloco do vazio.
  assert.match(BUSCA, /\{PEDIDO_MORADIA_ON && results\.length === 0 && !vazioPorNivel && \(\s*<CartaoPedidoBusca href=\{pedidoHref\} testId="busca-vazia-cartao-pedido" testIdLink="busca-vazia-pedido" \/>\s*\)\}\s*\{vazioPorNivel \? \(/);
  assert.match(BUSCA, /const vazioPorNivel = results\.length === 0 && !!nivelMin && contarComPainel\(\{ \.\.\.filtrosPainel, nivelMin: "" \}\) > 0;/);
  assert.ok(BUSCA.indexOf('testId="busca-cartao-pedido"') > BUSCA.indexOf('data-testid="nao-medidos"'), "no fim da lista");
});

test("E1417-6: a taxa sai da busca mas fica no resumo do anúncio", () => {
  assert.match(readFileSync("src/lib/reserva-imovel.ts", "utf8"), /rotulo: "Taxa da Viva para você", valor: formatBRL\(0\)/);
});

test("E1417-7: nenhum texto novo com formas de português de Portugal", () => {
  const PT_PT = /\b(ecrã|telemóvel|utilizador|registo|contacto|facto|equipa|directo|acção|óptimo|receção|está a [a-z]+r)\b/i;
  const novos = [fonte.TITULO_CARTAO_PEDIDO, fonte.TEXTO_CARTAO_PEDIDO, fonte.TEXTO_PUBLICAR_PEDIDO, fonte.TEXTO_VITRINE_SO_EXEMPLOS];
  for (const t of novos) assert.doesNotMatch(String(t), PT_PT);
  assert.doesNotMatch(fonteSemComentarios(CARTAO), PT_PT);
});
