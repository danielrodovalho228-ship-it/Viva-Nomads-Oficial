/*
  A16 (auditoria pública 03 do Astra; decisão do coordenador, 16/12): o contador de imóveis da busca só aparece depois de
  o filtro estar aplicado. Até lá, mostra o estado de carregamento no lugar do número, e nunca um número que depois muda.
  Trava: ao abrir por um atalho, o primeiro número mostrado já é o número filtrado (E2E t9608; aqui, a regra e a fiação).
  Roda: node --test --experimental-strip-types src/lib/busca/a16-contador-depois-do-filtro.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";
import * as titulo from "./titulo-busca.ts";

const T = titulo as unknown as Record<string, unknown>;
const cliente = fonteSemComentarios(readFileSync(new URL("../../app/(public)/buscar/search-client.tsx", import.meta.url), "utf8"));

test("A16-1: a contagem só fica pronta com a URL aplicada e, com 'até N min', com os tempos chegados", () => {
  const pronta = T.contagemPronta as ((s: { urlAplicada: boolean; aguardandoTempos: boolean }) => boolean) | undefined;
  assert.equal(typeof pronta, "function", "falta contagemPronta em titulo-busca");
  assert.equal(pronta!({ urlAplicada: false, aguardandoTempos: false }), false, "antes de aplicar a URL, sem número");
  assert.equal(pronta!({ urlAplicada: true, aguardandoTempos: true }), false, "à espera dos tempos do 'até N min', sem número");
  assert.equal(pronta!({ urlAplicada: true, aguardandoTempos: false }), true);
  assert.equal(T.CONTAGEM_CARREGANDO, "Buscando imóveis…");
});

test("A16-2: a página nasce sem número (urlAplicada começa falsa e só vira depois de restaurar os filtros)", () => {
  assert.match(cliente, /const \[urlAplicada, setUrlAplicada\] = useState\(false\);/);
  assert.match(cliente, /restaurarFiltrosDaURL\(\);\s*setUrlAplicada\(true\);/);
  assert.match(
    cliente,
    // Asserção alterada (Pista 3, mordida do #4840, 16/12): a contagem espera também o local de trabalho salvo na conta.
    /const contagemOk = contagemPronta\(\{ urlAplicada: urlAplicada && localTrabalhoLido, aguardandoTempos: !!\(estadoDestino\.destino && estadoDestino\.ate && calculandoTempos\) \}\);/
  );
});

test("A16-3: o título mostra o carregamento no lugar do número; a pílula do mapa só com a contagem pronta", () => {
  const i = cliente.indexOf('data-testid="titulo-busca"');
  const h1 = cliente.slice(i, cliente.indexOf("</h1>", i));
  assert.match(h1, /\{!contagemOk \? \(\s*<span data-testid="contagem-carregando" role="status" aria-live="polite"[^>]*>\s*\{CONTAGEM_CARREGANDO\}\s*<\/span>\s*\) : \(/);
  assert.ok(h1.indexOf("contagemDaBusca(") > h1.indexOf("!contagemOk"), "o número só no ramo pronto");
  assert.match(cliente, /\{contagemOk && results\.length > 0 && \(\s*<span className="w-full text-sm text-muted sm:w-auto" data-testid="complemento-busca">/);
  assert.match(cliente, /\{contagemOk && mostraPilulaMapa\(\{ n: results\.length, mapaNoCelular \}\) && \(\s*<PilulaMapaFlutuante n=\{results\.length\}/);
});
