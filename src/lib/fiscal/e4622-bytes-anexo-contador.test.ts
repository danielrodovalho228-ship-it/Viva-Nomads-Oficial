/*
  #4622 (E1460 fatia 3), correções do coordenador antes da fusão:
   B1 segurança: o anexo do contador só passa se os primeiros bytes baterem com o tipo declarado
      (%PDF para PDF; FF D8 FF para JPG; 89 50 4E 47 para PNG). Não bate: "Envie um PDF, JPG ou PNG.";
   B2 o servidor real recusa o arquivo com a extensão certa e o conteúdo errado, e não grava nada;
   B3 a recusa aparece na tela: a ação volta para Recibos e notas com um CÓDIGO fixo (nunca o texto vindo da URL), e a
      tela mostra o texto da tabela junto do recibo;
   B4 o texto de ajuda do coordenador, palavra por palavra.
  Roda: node --test src/lib/fiscal/e4622-bytes-anexo-contador.test.ts
*/
import { register } from "node:module";
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

register("./e1460-f3-harness/loader.mjs", import.meta.url);
const puro = await import("./anexo-contador.ts");
const { anexarDocumentoDoContador } = await import("./anexo-contador-servidor.ts");
const { criarBanco } = await import("../testes/banco-falso.ts");
const p = puro as unknown as Record<string, unknown>;
const tipoPelosBytes = (p.tipoPelosBytes ?? (() => assert.fail("tipoPelosBytes não existe"))) as (b: Uint8Array) => string | null;
const codigoDoErroAnexo = (p.codigoDoErroAnexo ?? (() => assert.fail("codigoDoErroAnexo não existe"))) as (e: string) => string;
const textoDoErroAnexo = (p.textoDoErroAnexo ?? (() => assert.fail("textoDoErroAnexo não existe"))) as (c: unknown) => string | null;

const comInicio = (inicio: number[], tamanho = 1000) => {
  const b = new Uint8Array(tamanho);
  b.set(inicio);
  return b;
};
const PDF = [0x25, 0x50, 0x44, 0x46];
const JPG = [0xff, 0xd8, 0xff];
const PNG = [0x89, 0x50, 0x4e, 0x47];
const ERRO = "Envie um PDF, JPG ou PNG.";

test("B1 os primeiros bytes têm de bater com o tipo declarado", () => {
  assert.equal(tipoPelosBytes(comInicio(PDF)), "application/pdf");
  assert.equal(tipoPelosBytes(comInicio(JPG)), "image/jpeg");
  assert.equal(tipoPelosBytes(comInicio(PNG)), "image/png");
  assert.equal(tipoPelosBytes(comInicio([0xff, 0xd8])), null, "JPG com 2 bytes só");
  assert.equal(tipoPelosBytes(comInicio([0x25, 0x50, 0x44])), null, "PDF com 3 bytes só");
  assert.equal(tipoPelosBytes(new TextEncoder().encode("<html><script>")), null);
  assert.equal(tipoPelosBytes(new Uint8Array(0)), null);
  assert.equal(tipoPelosBytes(new Uint8Array([0x25])), null, "mais curto que a assinatura");

  const ok = (tipo: string, inicio: number[]) => puro.validarAnexoContador({ tipo, tamanho: 1000, bytes: comInicio(inicio) });
  assert.deepEqual(ok("application/pdf", PDF), { ok: true });
  assert.deepEqual(ok("image/jpeg", JPG), { ok: true });
  assert.deepEqual(ok("image/png", PNG), { ok: true });
  assert.deepEqual(ok("application/pdf", [0, 0, 0, 0]), { ok: false, erro: ERRO }, "extensão PDF, conteúdo nenhum");
  assert.deepEqual(ok("application/pdf", PNG), { ok: false, erro: ERRO }, "diz PDF, é PNG");
  assert.deepEqual(ok("image/jpeg", PNG), { ok: false, erro: ERRO }, "diz JPG, é PNG");
  assert.deepEqual(ok("image/png", PDF), { ok: false, erro: ERRO }, "diz PNG, é PDF");
  assert.deepEqual(puro.validarAnexoContador({ tipo: "application/pdf", tamanho: 1000, bytes: new TextEncoder().encode("<html>") }), { ok: false, erro: ERRO });
  assert.deepEqual(puro.validarAnexoContador({ tipo: "application/pdf", tamanho: 1000 } as never), { ok: false, erro: ERRO }, "sem bytes, não passa");
});

test("B2 o servidor real recusa a extensão certa com o conteúdo errado e não grava nada", async () => {
  const DONO = "d0d0d0d0-0000-4000-8000-000000000001";
  const DOC = "b0b0b0b0-0000-4000-8000-000000000001";
  const banco = criarBanco({
    documentos_fiscais: [{ id: DOC, tipo: "recibo_aluguel", owner_id: DONO, tenant_id: "a0a0a0a0-0000-4000-8000-000000000002", anulado_em: null }],
    profiles: [{ id: DONO, person_type: "pj" }],
  });
  const gravados: string[] = [];
  const admin = { ...banco.admin, storage: { from: () => ({ upload: async (c: string) => (gravados.push(c), { data: { path: c }, error: null }) }) } };
  const c = { sessao: banco.admin as never, admin: admin as never, userId: DONO };
  assert.deepEqual(await anexarDocumentoDoContador(c, DOC, { tipo: "application/pdf", tamanho: 6, bytes: new TextEncoder().encode("<html>") }), { ok: false, erro: ERRO });
  assert.deepEqual(gravados, [], "nada gravado");
  assert.deepEqual(await anexarDocumentoDoContador(c, DOC, { tipo: "application/pdf", tamanho: 1000, bytes: comInicio(PDF) }), { ok: true });
  assert.equal(gravados.length, 1);
});

test("B3 a recusa aparece na tela por código fixo; a URL nunca leva o texto", () => {
  assert.equal(codigoDoErroAnexo(ERRO), "formato");
  assert.equal(textoDoErroAnexo("formato"), ERRO);
  assert.equal(codigoDoErroAnexo("qualquer outra coisa"), "geral");
  assert.match(String(textoDoErroAnexo("geral")), /Tente de novo/);
  for (const c of [undefined, "", "<script>", "Envie um PDF, JPG ou PNG.", ["formato"]]) assert.equal(textoDoErroAnexo(c), null, String(c));

  const acao = readFileSync("src/lib/data/anexo-contador-actions.ts", "utf8");
  assert.match(acao, /import \{ redirect \} from "next\/navigation";/);
  assert.match(acao, /if \(!r\.ok\) \{[\s\S]{0,400}?redirect\(`\/dashboard\/recibos\?\$\{new URLSearchParams\(\{[^`]*anexo_erro: codigoDoErroAnexo\(r\.erro\) \}\)\}`\);\s*\}\s*\}\s*$/);

  const tela = readFileSync("src/app/(dashboard)/dashboard/recibos/page.tsx", "utf8");
  assert.match(tela, /const erroAnexo = textoDoErroAnexo\(sp\.anexo_erro\);/, "o texto vem da tabela, pelo código");
  assert.match(tela, /\{erroAnexo && erroAnexoDoc === r\.id && \(/, "só no recibo a que pertence");
  assert.match(tela, /data-testid="recibo-anexo-contador-erro"/);
  assert.match(tela, /role="alert"/);
  assert.match(tela, /<input type="hidden" name="mes" value=\{mes\} \/>/, "volta ao mesmo mês");
});

test("B4 o texto de ajuda do coordenador", () => {
  assert.equal(puro.AJUDA_ANEXO_CONTADOR, "Opcional: o documento que seu contador emitiu para este aluguel. O recibo vale sem ele.");
});
