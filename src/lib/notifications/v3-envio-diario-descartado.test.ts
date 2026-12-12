/*
  V3 — no envio diário, o par cujo aviso foi descartado na fila (o fecho V1 do #4614) fecha como DESCARTADO: grava
  descartado_em (0408) junto com enviado_em; antes da 0408 aplicada, só enviado_em. Corre o código REAL pelo harness do
  E1450 sobre o banco falso da casa.
  Roda: node --test src/lib/notifications/v3-envio-diario-descartado.test.ts
*/
import { register } from "node:module";
import { test } from "node:test";
import assert from "node:assert/strict";
import { criarBanco } from "../testes/banco-falso.ts";

register("./e1450-guarda-harness/loader.mjs", import.meta.url);
const { enviarResumosAlertaBusca } = await import("../data/alerta-busca-servidor.ts");

const MORADOR = "a0000000-0000-4000-8000-000000000001";
const IMOVEL = "c0000000-0000-4000-8000-000000000001";
const BUSCA = "d0000000-0000-4000-8000-000000000001";
const ha = (dias: number) => new Date(Date.now() - dias * 86_400_000).toISOString();
const descartada = {
  id: "q1",
  usuario_id: MORADOR,
  evento: "saved_search_match",
  ref_id: IMOVEL,
  chave: `proativo:saved_search_match:${MORADOR}:${IMOVEL}:x`,
  criado_em: ha(5),
  enviado_em: null,
  descartado_em: ha(5),
};
const cenario = (par: Record<string, unknown>) =>
  criarBanco({
    buscas_salvas: [{ id: BUSCA, usuario_id: MORADOR, alerta_ativo: true }],
    alertas_busca_envios: [{ id: "p1", busca_id: BUSCA, imovel_id: IMOVEL, criado_em: ha(20), enviado_em: null, ...par }],
    emails_proativos: [descartada],
  });

test("E1 o par do aviso descartado fecha com descartado_em e enviado_em no mesmo instante", async () => {
  const b = cenario({ cortado_em: null, descartado_em: null });
  (globalThis as Record<string, unknown>).__e1450Admin = b.admin;
  await enviarResumosAlertaBusca();
  const p = (b.banco.alertas_busca_envios as Record<string, unknown>[])[0];
  assert.ok(p.descartado_em, "fecha descartado");
  assert.equal(p.enviado_em, p.descartado_em);
  assert.equal(b.banco.emails_proativos.length, 1, "nada novo na fila");
});

test("E2 antes da 0408 aplicada: fecha só com enviado_em", async () => {
  const b = cenario({});
  const admin = {
    ...b.admin,
    from(t: string) {
      const q = b.admin.from(t) as unknown as Record<string, unknown> & { update: (v: Record<string, unknown>) => unknown };
      if (t !== "alertas_busca_envios") return q;
      const original = q.update.bind(q);
      q.update = (v: Record<string, unknown>) => {
        if (!("descartado_em" in v)) return original(v);
        const r = { data: null, error: { code: "42703", message: "column descartado_em does not exist" } };
        const e: Record<string, unknown> = {};
        for (const m of ["eq", "in", "is", "select"]) e[m] = () => e;
        e.then = (ok: (v: unknown) => unknown, ko?: (x: unknown) => unknown) => Promise.resolve(r).then(ok, ko);
        return e;
      };
      return q;
    },
  };
  (globalThis as Record<string, unknown>).__e1450Admin = admin;
  await enviarResumosAlertaBusca();
  const p = (b.banco.alertas_busca_envios as Record<string, unknown>[])[0];
  assert.ok(p.enviado_em, "fecha com enviado_em");
  assert.equal(p.descartado_em, undefined);
});
