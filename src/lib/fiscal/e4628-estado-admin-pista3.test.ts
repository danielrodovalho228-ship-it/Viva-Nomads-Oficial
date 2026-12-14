/*
  Pista 3 — mordida do #4628 (E1460 fatia 6: no admin, só o estado do documento). O mutante que A1–A3/C1–C2 deixavam vivo:
   P3-T1 o atributo data-estado da tela leva o estado do próprio pagamento (o que os testes do lab leem), não um fixo.
  Roda: node --test src/lib/fiscal/e4628-estado-admin-pista3.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";

test("P3-T1 a marca da tela é o estado do pagamento da linha, com o rótulo do mesmo estado", () => {
  const tela = fonteSemComentarios(readFileSync(new URL("../../app/(dashboard)/admin/contratos/[id]/page.tsx", import.meta.url), "utf8"));
  assert.match(tela, /\{c\.estadosDocumento\[i\] && \(\s*<span className="text-muted" data-testid="admin-pagamento-documento" data-estado=\{c\.estadosDocumento\[i\]!\}>\s*\{" "\}\s*· \{ROTULO_ESTADO_DOCUMENTO\[c\.estadosDocumento\[i\]!\]\}/);
});
