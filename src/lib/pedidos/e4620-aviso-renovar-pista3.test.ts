/*
  Pista 3, mordida do #4620 (V2 da varredura). Os testes do PR deixavam vivos:
   - a prova lida sem o filtro da chave: qualquer linha da pessoa na fila (outro pedido, ou o MESMO pedido num ciclo
     anterior) passava por prova e o pedido ficava marcado sem o aviso deste ciclo;
   - a marca sem await (a resposta saía antes de a marca gravar);
   - a chamada em getMeusPedidos (a validade como ciclo, a marca só deste pedido, na tabela pedidos_moradia, com as duas
     colunas, e o despacho depois), que o teste R6 do PR não prendia linha a linha.
  Corre o código REAL pelo harness do PR (./v2-harness/loader.mjs) sobre src/lib/testes/banco-falso.ts.
*/
import { register } from "node:module";
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { criarBanco } from "../testes/banco-falso.ts";

register("./v2-harness/loader.mjs", import.meta.url);
const { avisarRenovacaoDosPedidos } = await import("./aviso-renovar-servidor.ts");

const MORADOR = "a0000000-0000-4000-8000-000000000001";
const P1 = "e0000000-0000-4000-8000-000000000001";
const P2 = "e0000000-0000-4000-8000-000000000002";
const EXPIRA = "2026-12-15T12:00:00.000Z";
const ANTIGA = "2026-11-15T12:00:00.000Z";
const linha = (pedido: string, expira: string) => ({ id: `${pedido}-${expira}`, usuario_id: MORADOR, evento: "pedido_expirando", ref_id: pedido, chave: `proativo:pedido_expirando:${MORADOR}:${pedido}:${expira}` });

test("P3-A1 só a chave DESTE pedido NESTE ciclo é prova: a do ciclo anterior ou a de outro pedido não marcam", async () => {
  const b = criarBanco({ emails_proativos: [linha(P1, ANTIGA), linha(P2, EXPIRA)] });
  b.falhas.add("emails_proativos:insert");
  const marcados: string[] = [];
  const n = await avisarRenovacaoDosPedidos(b.admin as never, MORADOR, [{ id: P1, expira_em: EXPIRA }], async (id) => void marcados.push(id));
  assert.equal(n, 0);
  assert.deepEqual(marcados, []);
  // controlo: com a chave deste ciclo na fila, marca
  const c = criarBanco({ emails_proativos: [linha(P1, EXPIRA)] });
  c.falhas.add("emails_proativos:insert");
  assert.equal(await avisarRenovacaoDosPedidos(c.admin as never, MORADOR, [{ id: P1, expira_em: EXPIRA }], async () => {}), 1);
});

test("P3-A2 a marca grava-se antes de o aviso responder (await)", async () => {
  const b = criarBanco({ emails_proativos: [] });
  const marcados: string[] = [];
  const lenta = (id: string) => new Promise<void>((r) => setTimeout(() => (marcados.push(id), r()), 20));
  await avisarRenovacaoDosPedidos(b.admin as never, MORADOR, [{ id: P1, expira_em: EXPIRA }], lenta);
  assert.deepEqual(marcados, [P1]);
});

test("P3-G1 getMeusPedidos: a validade é o ciclo, a marca é só deste pedido (as duas colunas) e o despacho vem depois", () => {
  const f = readFileSync("src/lib/data/pedidos-actions.ts", "utf8");
  const corpo = f.slice(f.indexOf("export async function getMeusPedidos"));
  const bloco = corpo.slice(corpo.indexOf("if (aExpirar.length > 0) {"), corpo.indexOf("await despacharProativos(admin, user.id);") + 60);
  assert.ok(bloco.includes("aExpirar.map((p: Record<string, unknown>) => ({ id: p.id as string, expira_em: (p.expira_em as string | null) ?? null })),"));
  assert.ok(bloco.includes('(id) => supabase.from("pedidos_moradia").update({ lembrete_expira_em: quando(), aviso_renovar_em: quando() }).eq("id", id).then(undefined, () => null),'));
  assert.match(bloco, /await avisarRenovacaoDosPedidos\([\s\S]*?\);\s*await despacharProativos\(admin, user\.id\);\s*\}/);
});
