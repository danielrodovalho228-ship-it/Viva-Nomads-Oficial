/*
  Fecho da Pista 3 sobre o PR 4310 (E1260, D4): a ROTA do cron do atendimento, executada, chama o arquivamento dos
  pedidos parados — o teste do PR só lia o texto da rota, e o mutante que embrulhava a chamada num "if (false)"
  sobrevivia à suíte inteira. Aqui a rota corre de verdade sobre o banco falso: o pedido aberto parado há 90 dias fica
  arquivado com o evento do texto aprovado; o de 89 dias não; e a rota só corre com o segredo.
  Roda: node --test src/lib/estadia/fecho-4310.test.ts
*/
import test from "node:test";
import assert from "node:assert/strict";
import { register } from "node:module";
import { pathToFileURL } from "node:url";
import { criarBanco } from "../testes/banco-falso.ts";

register(pathToFileURL("src/lib/estadia/fecho-4310-harness/loader.mjs"));
const DIA = 86_400_000;

test("F-D4 — a rota do cron do atendimento, executada, arquiva o pedido parado há 90 dias (e só esse)", async () => {
  const agora = Date.now();
  const db = criarBanco({
    contrato_encerramento_pedidos: [
      { id: "p90", contrato_id: "c1", status: "aberto", criado_em: new Date(agora - 120 * DIA).toISOString(), atualizado_em: new Date(agora - 90 * DIA - 60_000).toISOString() },
      { id: "p89", contrato_id: "c2", status: "em_conducao", criado_em: new Date(agora - 120 * DIA).toISOString(), atualizado_em: new Date(agora - 89 * DIA).toISOString() },
    ],
    contrato_eventos: [],
  });
  (globalThis as Record<string, unknown>).__f4310Admin = db.admin;
  process.env.CRON_SECRET = "segredo-f4310";
  const { GET } = (await import("../../app/api/cron/atendimento/route.ts")) as unknown as { GET: (r: Request) => Promise<{ status: number }> };
  const b = db.banco as Record<string, Record<string, unknown>[]>;

  const sem = await GET(new Request("http://x/api/cron/atendimento"));
  assert.equal(sem.status, 401, "sem o segredo, não corre");
  assert.equal(b.contrato_encerramento_pedidos[0].status, "aberto");

  await GET(new Request("http://x/api/cron/atendimento", { headers: { authorization: "Bearer segredo-f4310" } })).catch(() => undefined);
  assert.equal(b.contrato_encerramento_pedidos.find((p) => p.id === "p90")!.status, "arquivado", "90 dias: arquivado pela rota");
  assert.equal(b.contrato_encerramento_pedidos.find((p) => p.id === "p89")!.status, "em_conducao", "89 dias: não");
  const ev = b.contrato_eventos.filter((e) => e.tipo === "encerramento_arquivado");
  assert.equal(ev.length, 1);
  assert.equal((ev[0].dados as Record<string, unknown>).texto, "Pedido de encerramento arquivado: 90 dias sem andamento na Central.");
});
