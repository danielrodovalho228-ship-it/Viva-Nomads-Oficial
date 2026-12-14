/*
  Trava Pista 3 (#4747): sem sessão (ou sem cliente), a leitura do perfil devolve null, "não se sabe", e nunca false.
  Com false, quem perdeu a sessão veria a revisão dizer que falta o perfil de proprietário e o Publicar travado por
  isso; o servidor é quem decide. A mordida de 14/12 trocou `return null` por `return false` e nada falhou.
  Roda: node --test src/lib/anuncio/e4747-perfil-sem-sessao-pista3.test.ts
*/
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";

const A = fonteSemComentarios(readFileSync("src/lib/data/perfil-dono-actions.ts", "utf8"));

test("sem cliente ou sem utilizador, meuPerfilDonoCompleto devolve null (não se sabe), nunca false", () => {
  assert.match(A, /if \(!supabase\) return null;/);
  assert.match(A, /if \(!user\) return null;/);
  assert.doesNotMatch(A, /return false;/, "nenhum caminho de 'não se sabe' devolve false");
});
