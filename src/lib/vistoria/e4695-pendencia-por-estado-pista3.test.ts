/*
  Pista 3, mordida do #4695 (@08781ac2a, 16/12/2026). Com o E3, o ramo do credenciado mostra o aviso âmbar da pendência
  sempre que `pendencias.length > 0`. Quem decide para que estados há pendência é uma linha só da página:
    const pendencias = !cred || solicitado || em_teste || suspenso ? pendenciasDoCredenciamento(...) : [];
  A trava E3 diz "Ativo e descredenciado não têm pendência (a página não a calcula)", mas nada prendia essa linha: calcular a
  pendência para todos (o aviso a aparecer a um descredenciado ou a um ativo sem identidade, o S5 por outra porta) ou tirar
  o "suspenso" (a volta à atividade sem o aviso) passavam todas as travas. Esta trava prende a porta.
  Roda: node --test src/lib/vistoria/e4695-pendencia-por-estado-pista3.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";

const PAGINA = fonteSemComentarios(readFileSync(new URL("../../app/(dashboard)/dashboard/parceiro/avaliacao/page.tsx", import.meta.url), "utf8"));

function portaDasPendencias(): string {
  const i = PAGINA.indexOf("const pendencias =");
  assert.ok(i >= 0, "a página calcula as pendências numa linha própria");
  assert.equal(PAGINA.indexOf("const pendencias =", i + 1), -1, "só uma vez");
  return PAGINA.slice(i, PAGINA.indexOf(";", i) + 1);
}

test("P3-1 a pendência da identidade só se calcula antes do pedido e nos estados solicitado, em teste e suspenso", () => {
  const porta = portaDasPendencias();
  const estados = [...porta.matchAll(/cred\.status === "([a-z_]+)"/g)].map((m) => m[1]).sort();
  assert.deepEqual(estados, ["em_teste", "solicitado", "suspenso"]);
  assert.match(porta, /^const pendencias = !cred \|\| cred\.status === "solicitado" \|\| cred\.status === "em_teste" \|\| cred\.status === "suspenso" \? pendenciasDoCredenciamento\(\{ identidadeVerificada: identidadeOk \}\) : \[\];$/);
  assert.doesNotMatch(porta, /"ativo"|"descredenciado"/, "ativo e descredenciado não têm pendência");
});

test("P3-2 os dois avisos (pedido e credenciado) dependem dessa porta, e de nada mais", () => {
  const avisos = [...PAGINA.matchAll(/\{([^{}]*?) && \(\s*<div role="status" data-testid="credenciamento-pendencia"/g)].map((m) => m[1].trim());
  assert.deepEqual(avisos, ["pendencias.length > 0", "pendencias.length > 0"]);
  assert.equal((PAGINA.match(/const pendencias\b|let pendencias\b|pendencias =(?!=)/g) ?? []).length, 1, "ninguém reescreve as pendências depois");
});
