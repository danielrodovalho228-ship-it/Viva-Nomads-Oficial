/*
  §28 parte 1 (desempenho do morador) — a lista de Mensagens não lê em cascata.
  Medido no laboratório (raio-x do servidor, main 6ce5963e7): o GET de /dashboard/mensagens fazia 29 pedidos ao Supabase
  em 11–12 ondas seguidas; só o listConversations esperava, uma a uma, mensagens → anexos → imóveis → contratos →
  candidaturas → nomes → foto/contrato → adiadas. As leituras que não dependem umas das outras saem juntas.
  Regra provada aqui, com o listConversations REAL (dublês só nas bordas, ver src/lib/messages/conversa-harness/):
    • com cada leitura a demorar o mesmo, a lista do morador (sem imóveis) fica pronta em 2 ondas (antes: 9): tudo o que
      só depende de quem sou, e depois anexos, nomes e foto/contrato juntos (quem também é dono tem mais uma: os seus imóveis);
    • o resultado é o mesmo de antes (as regras de origem/nome/adiada seguem nos testes e200, e481, e721).
  Roda: node --test src/lib/mensagens/s28-lista-sem-cascata.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { U, novoMundo } from "../messages/conversa-harness/supabase-falso.ts";
import { conversationId } from "../messages/conversation-id.ts";

const { listConversations } = await import("../data/messages.ts");
const ATRASO = 15;

type Cliente = { from: (t: string) => Record<string, unknown>; rpc: (...a: unknown[]) => Promise<unknown> };

/** Cada leitura demora ATRASO ms; guarda o instante em que começou. Ondas = grupos de leituras que começaram juntas. */
function comAtraso(c: Cliente, inicios: { t: number; o: string }[]) {
  const from = c.from.bind(c);
  const rpc = c.rpc.bind(c);
  c.from = (tabela: string) => {
    const b = from(tabela);
    const then = b.then as (ok: (r: unknown) => unknown, e?: (x: unknown) => unknown) => Promise<unknown>;
    b.then = (ok: (r: unknown) => unknown, e?: (x: unknown) => unknown) => {
      inicios.push({ t: performance.now(), o: tabela });
      return new Promise((r) => setTimeout(r, ATRASO)).then(() => then(ok, e));
    };
    return b;
  };
  c.rpc = async (...a: unknown[]) => {
    inicios.push({ t: performance.now(), o: "rpc" });
    await new Promise((r) => setTimeout(r, ATRASO));
    return rpc(...a);
  };
}

function ondas(inicios: { t: number }[]) {
  const ts = inicios.map((i) => i.t).sort((a, b) => a - b);
  let n = 0;
  let base = -Infinity;
  for (const t of ts) if (t - base > ATRASO / 2) ((n += 1), (base = t));
  return n;
}

const IMOVEL = { id: U.imovel, owner_id: U.dono, title: "Apto Centro" };
const CONV = conversationId(U.morador, U.dono, U.imovel);
function mundo() {
  return novoMundo(
    {
      properties: [{ ...IMOVEL }],
      messages: [
        { id: "m1", conversation_id: CONV, sender_id: U.dono, receiver_id: U.morador, property_id: U.imovel, body: "Bem-vinda!", created_at: "2026-11-10T12:00:00Z", proposta_id: null, parceiro_pedido_id: null, lido_em: null, property: { title: IMOVEL.title, owner_id: U.dono } },
      ],
      contratos: [{ id: "ct-1", tenant_id: U.morador, property_id: U.imovel, status: "ativo", created_at: "2026-11-01", properties: { title: IMOVEL.title, owner_id: U.dono }, contrato_blocos: [] }],
      leads: [{ id: "ld-1", owner_id: U.dono, tenant_id: U.morador, property_id: U.imovel, status: "accepted", created_at: "2026-10-01", property: { title: IMOVEL.title } }],
      conversas_adiadas: [{ user_id: U.morador, conversation_id: CONV, adiada_em: "2026-11-11T00:00:00Z", ate: "2026-11-20T00:00:00Z" }],
      mensagens_anexos: [],
      property_photos: [{ property_id: U.imovel, url: "https://x/capa.jpg", sort_order: 0 }],
    },
    U.morador,
  );
}

test("§28: a lista de Mensagens do morador fica pronta em 2 ondas de leitura (antes: 9)", async () => {
  mundo();
  const g = globalThis as unknown as { __CONVERSA: { sessao: Cliente; servico: Cliente } };
  const inicios: { t: number; o: string }[] = [];
  comAtraso(g.__CONVERSA.sessao, inicios);
  comAtraso(g.__CONVERSA.servico, inicios);
  const l = await listConversations({ exigir: true });
  const n = ondas(inicios);
  assert.ok(n <= 2, `ondas: ${n} — ${inicios.map((i) => `${Math.round(i.t)}:${i.o}`).join(" ")}`);
  // o resultado não muda: a conversa do contrato (com a mensagem), a foto, o contrato e a adiada
  assert.equal(l.length, 1);
  assert.deepEqual(
    [l[0].id, l[0].otherId, l[0].contratoId, l[0].messages.length, l[0].foto, l[0].adiadaAte],
    [CONV, U.dono, "ct-1", 1, "https://x/capa.jpg", "2026-11-20T00:00:00Z"],
  );
});

test("§28: falha numa leitura paralela não derruba a lista (candidaturas e adiadas seguem best-effort)", async () => {
  const { registro } = mundo();
  registro.falhar.add("select:leads");
  registro.falhar.add("select:conversas_adiadas");
  const l = await listConversations({ exigir: true });
  assert.equal(l.length, 1);
  assert.equal(l[0].adiadaAte, undefined);
});
