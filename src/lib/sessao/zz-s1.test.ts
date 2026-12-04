/*
  E1315 — S1 (estática) da folha do coordenador (resposta-coordenador-04-12-e1315.md; ORDEM-DUET-1820): a guarda das rotas
  (src/proxy.ts) e o vigia das 24 horas (src/components/auth-provider.tsx) decidem o que é protegido pela MESMA função pura
  rotaProtegida(caminho), num só módulo que os dois importam. Não há outra lista: nenhum dos dois volta a escrever os
  prefixos à mão. E a função extraída guarda o comportamento de hoje da guarda (o /pedidos/novo é público).
  Vermelha na main 321388844 (antes da correção). Roda: node --test src/lib/sessao/e1315-sessao-vence-em-pagina-publica.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";

const RAIZ = join(import.meta.dirname, "..", "..", "..");
const ler = (p: string) => fonteSemComentarios(readFileSync(join(RAIZ, p), "utf8"));
const PROXY = "src/proxy.ts";
const VIGIA = "src/components/auth-provider.tsx";

/** O módulo de onde um ficheiro importa rotaProtegida (resolvido a partir de "@/" ou relativo). */
function origemDe(rel: string): string | null {
  const m = ler(rel).match(/import\s*\{[^}]*\brotaProtegida\b[^}]*\}\s*from\s*["']([^"']+)["']/);
  if (!m) return null;
  const esp = m[1];
  const base = esp.startsWith("@/") ? join(RAIZ, "src", esp.slice(2)) : join(dirname(join(RAIZ, rel)), esp);
  for (const c of [base, `${base}.ts`, `${base}.tsx`, join(base, "index.ts")]) if (/\.tsx?$/.test(c) && existsSync(c)) return c;
  return base;
}

test("E1315 S1: a guarda das rotas e o vigia das 24h importam rotaProtegida do MESMO módulo", () => {
  const doProxy = origemDe(PROXY);
  const doVigia = origemDe(VIGIA);
  assert.ok(doProxy, "src/proxy.ts importa rotaProtegida");
  assert.ok(doVigia, "auth-provider.tsx importa rotaProtegida");
  assert.equal(doVigia, doProxy, "o mesmo módulo nos dois");
  assert.match(ler(VIGIA), /rotaProtegida\(/, "o vigia chama a função");
  assert.match(ler(PROXY), /rotaProtegida\(/, "a guarda chama a função");
});

test("E1315 S1: não há outra lista — nem a guarda nem o vigia escrevem os prefixos protegidos à mão", () => {
  for (const rel of [PROXY, VIGIA]) {
    const f = ler(rel);
    for (const p of ["/dashboard", "/qualificar", "/pedidos"]) {
      assert.doesNotMatch(f, new RegExp(`startsWith\\(["'\`]${p}`), `${rel}: o prefixo ${p} vem de rotaProtegida`);
    }
  }
});

test("E1315 S1: rotaProtegida guarda o comportamento de hoje da guarda", async () => {
  const origem = origemDe(PROXY);
  assert.ok(origem && existsSync(origem), "o módulo de rotaProtegida existe");
  const { rotaProtegida } = (await import(origem!)) as { rotaProtegida: (c: string) => boolean };
  for (const c of ["/dashboard", "/dashboard/conta/dados", "/qualificar", "/qualificar/abc", "/admin", "/admin/usuarios", "/pedidos", "/pedidos/123"]) {
    assert.equal(rotaProtegida(c), true, `${c} é protegida`);
  }
  for (const c of ["/", "/buscar", "/imoveis/apto-centro-1", "/pedidos/novo", "/auth", "/parceiros/avaliadores", "/favoritos", "/sobre"]) {
    assert.equal(rotaProtegida(c), false, `${c} é pública`);
  }
});
