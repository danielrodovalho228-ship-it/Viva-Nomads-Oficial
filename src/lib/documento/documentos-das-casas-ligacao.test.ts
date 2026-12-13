// Menu telas 5 e 12: a ligação em Segurança e verificações.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const pagina = readFileSync(new URL("../../app/(dashboard)/dashboard/conta/seguranca/page.tsx", import.meta.url), "utf8");
const bloco = readFileSync(new URL("../../components/account/documentos-das-casas.tsx", import.meta.url), "utf8");
const leitura = readFileSync(new URL("../data/documentos-das-casas.ts", import.meta.url), "utf8");

test("DCL-1 a página mostra os documentos das casas depois da lista de confiança", () => {
  assert.match(pagina, /<ConfiancaLista \/>[\s\S]*<DocumentosDasCasas \/>/);
});

test("DCL-2 o bloco só aparece com casas, e cada linha leva à casa", () => {
  assert.match(bloco, /if \(itens\.length === 0\) return null;/);
  assert.match(bloco, /data-testid="documentos-das-casas"/);
  assert.match(bloco, /data-testid="documento-da-casa"/);
  assert.match(bloco, /data-estado=\{d\.estado\}/);
  assert.match(bloco, /href=\{d\.href\}/);
});

test("DCL-3 a leitura é só das casas e dos documentos da própria pessoa, da mais recente para a mais antiga", () => {
  assert.match(leitura, /\.from\("properties"\)\.select\("id, title"\)\.eq\("owner_id", user\.id\)/);
  assert.match(leitura, /\.from\("qualification_checklists"\)[\s\S]*\.eq\("owner_id", user\.id\)[\s\S]*\.order\("created_at", \{ ascending: false \}\)/);
});
