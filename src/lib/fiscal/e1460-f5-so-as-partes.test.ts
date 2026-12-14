/*
  E1460 fatia 5 — cadeado 3: quem não é parte do contrato não abre o documento. Os documentos (recibo, comprovante,
  termo) ficam no armazenamento privado e saem por ligação assinada curta, só para as duas partes. O admin, que o RLS
  deixa ler a linha (para o estado), não abre o conteúdo.
   S1 a regra pura: o proprietário e o morador do documento sim; o terceiro, o admin, sem sessão e sem linha não;
   S2 a rota de download lê as partes da linha e devolve 404 a quem não é parte, antes de assinar a ligação;
   S3 a ligação ao PDF é curta (≤ 120 s) e o bucket continua privado;
   S4 nenhum outro caminho do servidor assina a ligação a um PDF de documento.
  Roda: node --test src/lib/fiscal/e1460-f5-so-as-partes.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";

const acesso = (await import("./acesso-documento.ts").catch(() => null)) as typeof import("./acesso-documento.ts") | null;
const sem = () => assert.fail("a regra das partes não existe");
const souParteDoDocumento = acesso?.souParteDoDocumento ?? sem;

const DONO = "d0d0d0d0-0000-4000-8000-000000000001";
const MORADOR = "a0a0a0a0-0000-4000-8000-000000000002";
const ADMIN = "adadadad-0000-4000-8000-0000000000ad";
const DOC = { owner_id: DONO, tenant_id: MORADOR };

test("S1 só as duas partes do documento; o terceiro, o admin, sem sessão e sem linha não", () => {
  assert.equal(souParteDoDocumento(DOC, DONO), true);
  assert.equal(souParteDoDocumento(DOC, MORADOR), true);
  assert.equal(souParteDoDocumento(DOC, ADMIN), false, "o admin não é parte");
  assert.equal(souParteDoDocumento(DOC, null), false);
  assert.equal(souParteDoDocumento(DOC, ""), false);
  assert.equal(souParteDoDocumento(null, DONO), false);
  assert.equal(souParteDoDocumento({ owner_id: null, tenant_id: null }, DONO), false);
  assert.equal(souParteDoDocumento({ owner_id: DONO, tenant_id: null }, MORADOR), false);
});

test("S2 a rota lê as partes e responde 404 a quem não é parte, antes de assinar", () => {
  const rota = readFileSync("src/app/api/documentos/[id]/route.ts", "utf8");
  assert.match(rota, /supabase\.from\("documentos_fiscais"\)\.select\("pdf_path, owner_id, tenant_id"\)/);
  assert.match(rota, /if \(!doc \|\| !souParteDoDocumento\(doc, user\.id\)\) return NextResponse\.json\(\{ error: "Documento não encontrado\." \}, \{ status: 404 \}\);/);
  assert.ok(rota.indexOf("souParteDoDocumento(doc, user.id)") < rota.indexOf("urlAssinadaDoDocumento(doc.pdf_path"), "confere antes de assinar");
  assert.doesNotMatch(rota, /createAdminClient/);
});

test("S3 a ligação ao PDF é curta e o bucket continua privado", () => {
  assert.ok(acesso && acesso.SEGUNDOS_LINK_DOCUMENTO > 0 && acesso.SEGUNDOS_LINK_DOCUMENTO <= 120, String(acesso?.SEGUNDOS_LINK_DOCUMENTO));
  const emitir = readFileSync("src/lib/fiscal/emitir.ts", "utf8");
  assert.match(emitir, /createSignedUrl\(pdfPath, SEGUNDOS_LINK_DOCUMENTO, \{ download: true \}\)/);
  assert.doesNotMatch(emitir, /createSignedUrl\(pdfPath, \d/);
  const sql = readFileSync("supabase/migrations/0074_documentos_fiscais.sql", "utf8");
  assert.match(sql, /'documentos', 'documentos', false/);
});

function ts(dir: string): string[] {
  return readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    return statSync(p).isDirectory() ? ts(p) : /\.tsx?$/.test(n) && !n.includes(".test.") ? [p] : [];
  });
}

test("S4 só a rota das partes assina a ligação a um PDF de documento", () => {
  const quem = ts("src").filter((f) => /urlAssinadaDoDocumento\(/.test(readFileSync(f, "utf8")) && !f.endsWith("fiscal/emitir.ts"));
  assert.deepEqual(quem, ["src/app/api/documentos/[id]/route.ts"]);
  const assinam = ts("src").filter((f) => /from\(BUCKET_DOCUMENTOS\)\.createSignedUrl/.test(readFileSync(f, "utf8")));
  // ASSERÇÃO ALTERADA (S4 alargado, ordem do Gerente para a junção com o #4622): o anexo do contador da fatia 3 também
  // assina, só para as partes (a sua rota confere o proprietário ou o morador). Fica na lista quando existe.
  const ANEXO_CONTADOR = "src/lib/fiscal/anexo-contador-servidor.ts";
  assert.deepEqual(assinam, [...(existsSync(ANEXO_CONTADOR) ? [ANEXO_CONTADOR] : []), "src/lib/fiscal/emitir.ts"]);
});
