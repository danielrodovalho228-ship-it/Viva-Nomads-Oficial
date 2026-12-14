/*
  E1427 atualizado (correcção do Gerente, 12/12/2026): "Quem somos" vive DENTRO da Ajuda e leva a /sobre, a página que já
  existe. "Novidades" não está no desenho aprovado: não há item nem destino para ele.
  Roda: node --test src/lib/ajuda/e1427-quem-somos-na-ajuda.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";

const RAIZ = new URL("../../../", import.meta.url);
const ler = (p: string) => fonteSemComentarios(readFileSync(new URL(p, RAIZ), "utf8"));
const AJUDA = "src/app/(public)/ajuda/page.tsx";

test("a Central de Ajuda tem 'Quem somos', que leva a /sobre (página que existe)", () => {
  const s = ler(AJUDA);
  assert.match(s, /href: "\/sobre", rotulo: "Quem somos"/);
  assert.match(s, /data-testid="ajuda-quem-somos"/);
  assert.ok(existsSync(new URL("src/app/(public)/sobre/page.tsx", RAIZ)), "/sobre existe");
});

test("nada de 'Novidades' na Ajuda", () => {
  assert.doesNotMatch(ler(AJUDA), /Novidades/i);
});
