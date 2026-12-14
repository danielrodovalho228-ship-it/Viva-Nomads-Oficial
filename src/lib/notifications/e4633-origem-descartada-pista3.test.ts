/*
  Pista 3 — mordida do #4633 (V3: o descarte fecha a origem). Os mutantes que V1–V6 e E1–E2 deixavam vivos:
   P3-D1 antes da 0408, o despacho cai para só enviado_em também com o 42703 (Postgres), não só com o PGRST204;
   P3-D2 só o aviso "pedido_compativel" fecha pedido_avisos: o "pedido_expirando" descartado (ref = o pedido) não toca;
   P3-D3 no envio diário, um erro que não é a coluna em falta (ex.: 57014) não refaz a escrita sem descartado_em: o par
         não fecha como "enviado" por engano; fica para a próxima corrida.
  Roda: node --test src/lib/notifications/e4633-origem-descartada-pista3.test.ts
*/
import { register } from "node:module";
import { test } from "node:test";
import assert from "node:assert/strict";
import { criarBanco } from "../testes/banco-falso.ts";

register("./e1307-harness/loader.mjs", import.meta.url);
register("./e1450-guarda-harness/loader.mjs", import.meta.url);
const { despacharProativos } = await import("./proativos-servidor.ts");
const { enviarResumosAlertaBusca } = await import("../data/alerta-busca-servidor.ts");

const DONO = "d0d0d0d0-0000-4000-8000-000000000001";
const PEDIDO = "e0e0e0e0-0000-4000-8000-000000000001";
const IMOVEL = "f0f0f0f0-0000-4000-8000-000000000001";
const BUSCA = "b0b0b0b0-0000-4000-8000-000000000001";
const AGORA = new Date("2026-12-04T15:00:00Z");
const fila = (id: string, evento: string, ref: string, extra: Record<string, unknown> = {}) => ({ id, usuario_id: DONO, evento, ref_id: ref, extra, criado_em: "2026-12-04T10:00:00Z", enviado_em: null, descartado_em: null });
const perfil = { id: DONO, email: null, full_name: "Pessoa Teste", pausada_em: null, notif_categorias_desligadas: [] };

/** A escrita com descartado_em em alertas_busca_envios responde com este código. */
function updateFalha(admin: ReturnType<typeof criarBanco>["admin"], code: string) {
  const escritas: Record<string, unknown>[] = [];
  const erro = () => {
    const r = { data: null, error: { code, message: "falha forçada" } };
    const q: Record<string, unknown> = {};
    for (const m of ["eq", "in", "is", "select", "limit"]) q[m] = () => q;
    q.then = (ok: (v: unknown) => unknown, ko?: (e: unknown) => unknown) => Promise.resolve(r).then(ok, ko);
    return q;
  };
  const novo = {
    ...admin,
    from(t: string) {
      const q = admin.from(t) as unknown as Record<string, unknown> & { update: (v: Record<string, unknown>) => unknown };
      if (t !== "alertas_busca_envios") return q;
      const original = q.update.bind(q);
      q.update = (v: Record<string, unknown>) => (escritas.push(v), "descartado_em" in v ? erro() : original(v));
      return q;
    },
  };
  return { admin: novo, escritas };
}

test("P3-D1 antes da 0408 (42703): o par da busca descartado fecha só com enviado_em", async () => {
  const b = criarBanco({
    emails_proativos: [fila("L1", "saved_search_match", IMOVEL, { busca_id: BUSCA })],
    profiles: [perfil],
    buscas_salvas: [{ id: BUSCA, usuario_id: DONO, alerta_ativo: true }],
    alertas_busca_envios: [{ busca_id: BUSCA, imovel_id: IMOVEL, criado_em: "2026-12-04T09:00:00Z", enviado_em: null, cortado_em: null }],
  });
  const { admin } = updateFalha(b.admin, "42703");
  assert.equal(await despacharProativos(admin as never, DONO, AGORA), "desligado");
  const p = (b.banco.alertas_busca_envios as Record<string, unknown>[])[0];
  assert.ok(p.enviado_em, "fecha com enviado_em");
  assert.equal(p.descartado_em, undefined);
});

test("P3-D2 o pedido_expirando descartado não fecha a linha de pedido_avisos do mesmo pedido", async () => {
  const b = criarBanco({
    emails_proativos: [fila("L1", "pedido_expirando", PEDIDO)],
    profiles: [perfil],
    pedido_avisos: [{ id: "a1", pedido_id: PEDIDO, dono_id: DONO, imovel_id: IMOVEL, canal: "resumo", enviado_em: null, motivo_nao_envio: "resumo_diario" }],
  });
  assert.equal(await despacharProativos(b.admin as never, DONO, AGORA), "desligado");
  const a = (b.banco.pedido_avisos as Record<string, unknown>[])[0];
  assert.deepEqual([a.canal, a.motivo_nao_envio], ["resumo", "resumo_diario"]);
  assert.ok((b.banco.emails_proativos as Record<string, unknown>[])[0].descartado_em, "a fila descarta, como antes");
});

test("P3-D3 envio diário: um erro que não é a coluna em falta não fecha o par como enviado", async () => {
  const ha = (dias: number) => new Date(Date.now() - dias * 86_400_000).toISOString();
  const MORADOR = "a0000000-0000-4000-8000-000000000001";
  const b = criarBanco({
    buscas_salvas: [{ id: BUSCA, usuario_id: MORADOR, alerta_ativo: true }],
    alertas_busca_envios: [{ id: "p1", busca_id: BUSCA, imovel_id: IMOVEL, criado_em: ha(20), enviado_em: null, cortado_em: null, descartado_em: null }],
    emails_proativos: [{ id: "q1", usuario_id: MORADOR, evento: "saved_search_match", ref_id: IMOVEL, chave: `proativo:saved_search_match:${MORADOR}:${IMOVEL}:x`, criado_em: ha(5), enviado_em: null, descartado_em: ha(5) }],
  });
  const { admin, escritas } = updateFalha(b.admin, "57014");
  (globalThis as Record<string, unknown>).__e1450Admin = admin;
  await enviarResumosAlertaBusca();
  const p = (b.banco.alertas_busca_envios as Record<string, unknown>[])[0];
  assert.equal(p.enviado_em, null, "não fecha como enviado");
  assert.equal(escritas.filter((v) => !("descartado_em" in v)).length, 0, "não refaz a escrita sem descartado_em");
});
