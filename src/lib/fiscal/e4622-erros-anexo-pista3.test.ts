/*
  Pista 3 (#4622, mordida da junção, 17/12): as linhas da cura 79abfbf6a deixavam sobreviver três mutantes:
  a assinatura do PNG encurtada, a leitura do código da URL que aceita chaves do protótipo ("constructor") e a tabela dos
  códigos desalinhada dos textos do validador (a recusa de tamanho chegava à tela como "geral").
  Roda: node --test --experimental-strip-types src/lib/fiscal/e4622-erros-anexo-pista3.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { TAMANHO_MAX_ANEXO_CONTADOR, codigoDoErroAnexo, textoDoErroAnexo, tipoPelosBytes, validarAnexoContador } from "./anexo-contador.ts";

const bytes = (...b: number[]) => new Uint8Array([...b, 0, 0, 0, 0]);

test("P3-4622-1: a assinatura inteira de cada formato; metade não basta", () => {
  assert.equal(tipoPelosBytes(bytes(0x89, 0x50, 0x4e, 0x47)), "image/png");
  assert.equal(tipoPelosBytes(bytes(0x89, 0x50, 0x00, 0x00)), null);
  assert.equal(tipoPelosBytes(bytes(0x25, 0x50, 0x44, 0x46)), "application/pdf");
  assert.equal(tipoPelosBytes(bytes(0x25, 0x50, 0x44, 0x00)), null);
  assert.equal(tipoPelosBytes(bytes(0xff, 0xd8, 0xff)), "image/jpeg");
  assert.equal(tipoPelosBytes(bytes(0xff, 0xd8, 0x00)), null);
});

test("P3-4622-2: da URL só saem os códigos da tabela, nunca as chaves do protótipo", () => {
  for (const c of ["constructor", "toString", "__proto__", "hasOwnProperty", "valueOf"]) assert.equal(textoDoErroAnexo(c), null, c);
  assert.equal(textoDoErroAnexo(undefined), null);
  assert.equal(textoDoErroAnexo(["formato"]), null);
});

test("P3-4622-3: cada recusa do validador volta à tela com o seu texto (código ↔ texto, sem cair em 'geral')", () => {
  const recusas = [
    validarAnexoContador({ tipo: "text/plain", tamanho: 10, bytes: bytes(0x25, 0x50, 0x44, 0x46) }),
    validarAnexoContador({ tipo: "application/pdf", tamanho: 0, bytes: bytes(0x25, 0x50, 0x44, 0x46) }),
    validarAnexoContador({ tipo: "application/pdf", tamanho: TAMANHO_MAX_ANEXO_CONTADOR + 1, bytes: bytes(0x25, 0x50, 0x44, 0x46) }),
    validarAnexoContador({ tipo: "image/png", tamanho: 10, bytes: bytes(0x25, 0x50, 0x44, 0x46) }),
  ];
  for (const r of recusas) {
    assert.equal(r.ok, false);
    if (r.ok) continue;
    const codigo = codigoDoErroAnexo(r.erro);
    assert.notEqual(codigo, "geral", r.erro);
    assert.equal(textoDoErroAnexo(codigo), r.erro);
  }
});
