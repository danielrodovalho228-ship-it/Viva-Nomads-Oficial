/*
  Grupo C do laboratório, "fora da tela" (17/12/2026; corridas completas 49743267858 e 49965951503 da main). Três varreduras
  davam "caiu fora da tela" porque cobravam o endereço antigo de duas rotas que hoje redirecionam por decisão registrada:
    - E1391 D4: com sessão, /pedidos/novo abre na casca do painel (/dashboard/pedidos/novo). t2343 e t2345, linha
      "morador-pedir", com a conta INQUILINA.
    - E1487 (perfil único): /dashboard/conta/perfil-publico abre o Perfil. t329, "inquilina — Conta · Perfil público".
  A cura é na suíte, como no E744: a varredura cobra o destino registrado pela MESMA função do proxy (caminhoEsperado).
  Nenhuma tela saiu da varredura e nenhuma cobrança das seis classes mudou.

  Roda: node --test --experimental-strip-types tests/laboratorio/grupo-c-fora-da-tela.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { caminhoEsperado } from "../e2e/fixtures/destino-da-conta.ts";

const ler = (f: string) => readFileSync(`tests/e2e/specs/${f}`, "utf8");

test("GC-1: com sessão, /pedidos/novo cobra a casca do painel; sem sessão, a página pública", () => {
  for (const largura of [390, 1280]) {
    assert.equal(caminhoEsperado("/pedidos/novo", largura, { logado: true }), "/dashboard/pedidos/novo", `${largura}: logado`);
    assert.equal(caminhoEsperado("/pedidos/novo?editar=abc", largura, { logado: true }), "/dashboard/pedidos/novo", `${largura}: logado, edição`);
    assert.equal(caminhoEsperado("/pedidos/novo", largura, { logado: false }), "/pedidos/novo", `${largura}: visitante`);
    assert.equal(caminhoEsperado("/pedidos/novo", largura), "/pedidos/novo", `${largura}: o padrão é o visitante`);
  }
});

test("GC-2: /dashboard/conta/perfil-publico cobra o Perfil (E1487), nos dois tamanhos", () => {
  for (const largura of [390, 1280]) {
    assert.equal(caminhoEsperado("/dashboard/conta/perfil-publico", largura, { logado: true }), "/dashboard/conta/perfil");
  }
});

test("GC-3: t2343 e t2345 varrem a INQUILINA como logada; t329 cobra o destino pela função do proxy", () => {
  for (const f of ["t2343-s6-painel-morador-varredura.spec.ts", "t2345-s6-4-compactos-toque.spec.ts"]) {
    assert.match(ler(f), /\.toBe\(caminhoEsperado\(t\.rota, tam\.width, \{ logado: true \}\)\)/, f);
  }
  const t329 = ler("t329-varredura-bloco11.spec.ts");
  assert.match(t329, /\.toBe\(caminhoEsperado\(rota, tam\.width, \{ logado: t\.conta !== "VISITANTE" \}\)\)/);
  assert.doesNotMatch(t329, /\.toBe\(rota\.split\("\?"\)\[0\]\)/, "t329 não cobra mais o endereço cru");
});
