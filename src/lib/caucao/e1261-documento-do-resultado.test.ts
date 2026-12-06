/*
  E1261 PR 3 — a leitura do documento do resultado (F28; PRONTIDAO-E1261-PR3-v7, 3.4; ESPEC-E1261 v21, secção 6, saída (b):
  "a outra parte é avisada e vê o documento"). A mesma rota protegida do comprovante (link assinado, marca de quem vê, sem
  cache), com a regra própria: leem as DUAS partes do contrato, qualquer que seja a pasta de quem o registou; quem não é parte
  não o lê. A equipe não está na regra (lote 28: "só as partes"; Dúvidas do PR).
  Roda: node --test src/lib/caucao/e1261-documento-do-resultado.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const M = (await import("./devolucao-maquina.ts")) as unknown as Record<string, unknown>;
const DONO = "d0d0d0d0-0000-4000-8000-000000000001";
const MORADOR = "a0a0a0a0-0000-4000-8000-000000000002";
const OUTRO = "e0e0e0e0-0000-4000-8000-000000000003";

test("F28: as duas partes leem o documento, venha da pasta de quem vier; ninguém mais", () => {
  const pode = M.podeLerDocumentoDoResultado as (p: { uid: string | null; dono: string | null; morador: string | null }) => boolean;
  assert.equal(typeof pode, "function", "podeLerDocumentoDoResultado existe");
  for (const uid of [DONO, MORADOR]) assert.equal(pode({ uid, dono: DONO, morador: MORADOR }), true, uid);
  assert.equal(pode({ uid: OUTRO, dono: DONO, morador: MORADOR }), false, "quem não é parte");
  assert.equal(pode({ uid: null, dono: DONO, morador: MORADOR }), false, "sem sessão");
  assert.equal(pode({ uid: DONO, dono: null, morador: null }), false, "sem partes lidas");
});

test("a rota protegida entrega o documento do resultado pela linha dos prazos, com a regra própria, depois do acerto e do item", () => {
  const r = readFileSync("src/app/api/protegido/comprovante-devolucao/route.ts", "utf8");
  assert.match(r, /\.from\("caucao_prazos"\)[\s\S]*\.eq\("disputa_documento_path", v\.caminho\)/, "o documento lê-se pelo servidor, pelo caminho");
  const iItem = r.indexOf('from("caucao_desconto_itens")');
  const iPrazo = r.indexOf('from("caucao_prazos")');
  assert.ok(iItem > 0 && iPrazo > iItem, "o acerto, o item, e depois o documento");
  assert.match(r, /podeLerDocumentoDoResultado\(/);
  assert.equal((r.match(/podeLerComprovante\(/g) ?? []).length, 1, "a regra do comprovante fica uma só, para o comprovante");
});
