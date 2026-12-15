/*
  V3 (varredura dos avisos) — o aviso DESCARTADO da fila dos proativos fecha a sua origem:
   - pedido compatível: a linha de pedido_avisos (canal 'resumo', sem enviado_em) ficava "na fila" para sempre; passa a
     canal 'nenhum' com o motivo do descarte (descartado_desligado / descartado_indisponivel) e sai das contas do admin;
   - busca salva: o par de alertas_busca_envios ficava pendente e o envio diário tornava a enfileirá-lo; passa a ter
     descartado_em (coluna nova, 0408) junto com enviado_em, e sai das contas de enviados e de cortados.
  Corre o DESPACHO REAL (despacharProativos) pelo harness e1307 sobre o banco falso da casa.
   V1 desligado (sem e-mail): o aviso de pedido descartado fecha a linha dele (só dele: outro dono, outro pedido e a
      linha já enviada ficam como estão);
   V2 indisponível (pedido encerrado): a linha fecha com o motivo do descarte;
   V3 busca salva desligada: o par da busca do aviso fecha com descartado_em + enviado_em (outro par, de outra busca ou
      de outro imóvel, e o par já enviado ficam como estão);
   V4 antes da 0408 aplicada (coluna em falta): o par fecha só com enviado_em, como o corte do E1316;
   V5 o estado do admin: par descartado não conta como enviado nem como cortado; aviso descartado é "sem envio";
   V6 a migração 0408 e o seu aplicar/rollback.
  Roda: node --test src/lib/notifications/v3-origem-descartada.test.ts
*/
import { register } from "node:module";
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { criarBanco } from "../testes/banco-falso.ts";

register("./e1307-harness/loader.mjs", import.meta.url);
const { despacharProativos } = await import("./proativos-servidor.ts");
const { estadoDoAviso } = await import("../data/avisos-pedido-estado.ts");
const { estadoDoAlertaBusca, contarAlertasBusca } = await import("../data/alertas-busca-estado.ts");

const DONO = "d0d0d0d0-0000-4000-8000-000000000001";
const OUTRO = "d0d0d0d0-0000-4000-8000-000000000002";
const PEDIDO = "e0e0e0e0-0000-4000-8000-000000000001";
const PEDIDO2 = "e0e0e0e0-0000-4000-8000-000000000002";
const IMOVEL = "f0f0f0f0-0000-4000-8000-000000000001";
const IMOVEL2 = "f0f0f0f0-0000-4000-8000-000000000002";
const BUSCA = "b0b0b0b0-0000-4000-8000-000000000001";
const BUSCA2 = "b0b0b0b0-0000-4000-8000-000000000002";
const BUSCA_OUTRO = "b0b0b0b0-0000-4000-8000-000000000003";
const AGORA = new Date("2026-12-04T15:00:00Z");
const ENVIADO = "2026-12-01T10:00:00.000Z";

const fila = (id: string, usuario: string, evento: string, ref: string, extra: Record<string, unknown> = {}) => ({
  id,
  usuario_id: usuario,
  evento,
  ref_id: ref,
  extra,
  criado_em: "2026-12-04T10:00:00Z",
  enviado_em: null,
  descartado_em: null,
});
const aviso = (pedido: string, dono: string, extra: Record<string, unknown> = {}) => ({ id: `${pedido}-${dono}`, pedido_id: pedido, dono_id: dono, imovel_id: IMOVEL, canal: "resumo", enviado_em: null, motivo_nao_envio: "resumo_diario", ...extra });
const par = (busca: string, imovel: string, extra: Record<string, unknown> = {}) => ({ busca_id: busca, imovel_id: imovel, criado_em: "2026-12-04T09:00:00Z", enviado_em: null, cortado_em: null, descartado_em: null, ...extra });
/** O banco antes da 0408: a escrita com descartado_em responde como o PostgREST sem a coluna (PGRST204). */
function semDescartadoEm(admin: ReturnType<typeof criarBanco>["admin"]) {
  const erro = () => {
    const r = { data: null, error: { code: "PGRST204", message: "Could not find the 'descartado_em' column" } };
    const q: Record<string, unknown> = {};
    for (const m of ["eq", "in", "is", "select", "limit"]) q[m] = () => q;
    q.then = (ok: (v: unknown) => unknown, ko?: (e: unknown) => unknown) => Promise.resolve(r).then(ok, ko);
    return q;
  };
  return {
    ...admin,
    from(t: string) {
      const q = admin.from(t) as unknown as Record<string, unknown> & { update: (v: Record<string, unknown>) => unknown };
      if (t !== "alertas_busca_envios") return q;
      const original = q.update.bind(q);
      q.update = (v: Record<string, unknown>) => ("descartado_em" in v ? erro() : original(v));
      return q;
    },
  };
}
const perfil = (id: string, email: string | null) => ({ id, email, full_name: "Pessoa Teste", pausada_em: null, notif_categorias_desligadas: [] });

test("V1 desligado: o aviso de pedido descartado fecha só a sua linha (canal 'nenhum', motivo do descarte)", async () => {
  const b = criarBanco({
    emails_proativos: [fila("L1", DONO, "pedido_compativel", PEDIDO, { imovel_id: IMOVEL })],
    profiles: [perfil(DONO, null)],
    pedido_avisos: [aviso(PEDIDO, DONO), aviso(PEDIDO, OUTRO), aviso(PEDIDO2, DONO), aviso("e0e0e0e0-0000-4000-8000-000000000009", DONO, { enviado_em: ENVIADO })],
  });
  assert.equal(await despacharProativos(b.admin as never, DONO, AGORA), "desligado");
  const a = Object.fromEntries((b.banco.pedido_avisos as Record<string, unknown>[]).map((x) => [String(x.id), x]));
  assert.deepEqual([a[`${PEDIDO}-${DONO}`].canal, a[`${PEDIDO}-${DONO}`].motivo_nao_envio, a[`${PEDIDO}-${DONO}`].enviado_em], ["nenhum", "descartado_desligado", null]);
  assert.equal(estadoDoAviso(a[`${PEDIDO}-${DONO}`] as never), "sem_envio");
  assert.equal(a[`${PEDIDO}-${OUTRO}`].canal, "resumo", "o aviso de outro dono não se toca");
  assert.equal(a[`${PEDIDO2}-${DONO}`].canal, "resumo", "outro pedido do dono, sem linha descartada na fila, não se toca");
  assert.equal(a[`e0e0e0e0-0000-4000-8000-000000000009-${DONO}`].canal, "resumo", "a linha já enviada não se toca");
});

test("V1b só fecha a origem das linhas que o descarte apanhou; a linha do aviso já enviado não se toca", async () => {
  const PEDIDO3 = "e0e0e0e0-0000-4000-8000-000000000003";
  const b = criarBanco({
    emails_proativos: [fila("L1", DONO, "pedido_compativel", PEDIDO, { imovel_id: IMOVEL }), fila("L3", DONO, "pedido_compativel", PEDIDO3, { imovel_id: IMOVEL })],
    profiles: [perfil(DONO, null)],
    pedido_avisos: [aviso(PEDIDO, DONO), aviso(PEDIDO3, DONO, { enviado_em: ENVIADO })],
  });
  // Corrida: outro despacho envia L1 logo antes do descarte; o descarte não a apanha.
  b.antesDe("emails_proativos", "update", (banco) => {
    (banco.emails_proativos as Record<string, unknown>[]).find((l) => l.id === "L1")!.enviado_em = ENVIADO;
  });
  await despacharProativos(b.admin as never, DONO, AGORA);
  const a = Object.fromEntries((b.banco.pedido_avisos as { pedido_id: string }[]).map((x) => [x.pedido_id, x as Record<string, unknown>]));
  assert.equal(a[PEDIDO].canal, "resumo", "o aviso que saiu noutro despacho não fecha como descartado");
  assert.deepEqual([a[PEDIDO3].canal, a[PEDIDO3].enviado_em], ["resumo", ENVIADO], "a linha já enviada não muda de canal");
});

test("V2 indisponível (pedido encerrado): a linha do aviso fecha com o motivo do descarte", async () => {
  const b = criarBanco({
    emails_proativos: [fila("L1", DONO, "pedido_compativel", PEDIDO, { imovel_id: IMOVEL })],
    profiles: [perfil(DONO, "dono@teste.invalid")],
    pedidos_moradia: [{ id: PEDIDO, status: "encerrado" }],
    pedido_avisos: [aviso(PEDIDO, DONO)],
    emails_proativos_envios: [],
  });
  await despacharProativos(b.admin as never, DONO, AGORA);
  const l = (b.banco.pedido_avisos as Record<string, unknown>[])[0];
  assert.deepEqual([l.canal, l.motivo_nao_envio, l.enviado_em], ["nenhum", "descartado_indisponivel", null]);
  assert.ok((b.banco.emails_proativos as Record<string, unknown>[])[0].descartado_em, "a fila descarta, como antes");
});

test("V3 busca salva: o par da busca do aviso fecha com descartado_em e enviado_em; os outros pares não", async () => {
  const b = criarBanco({
    emails_proativos: [fila("L1", DONO, "saved_search_match", IMOVEL, { busca_id: BUSCA })],
    profiles: [perfil(DONO, null)],
    buscas_salvas: [
      { id: BUSCA, usuario_id: DONO, alerta_ativo: true },
      { id: BUSCA2, usuario_id: DONO, alerta_ativo: true },
      { id: BUSCA_OUTRO, usuario_id: OUTRO, alerta_ativo: true },
    ],
    alertas_busca_envios: [par(BUSCA, IMOVEL), par(BUSCA2, IMOVEL), par(BUSCA, IMOVEL2), par(BUSCA_OUTRO, IMOVEL), par(BUSCA, "f0f0f0f0-0000-4000-8000-000000000009", { enviado_em: ENVIADO })],
  });
  assert.equal(await despacharProativos(b.admin as never, DONO, AGORA), "desligado");
  const [p1, p2, p3, p4, p5] = b.banco.alertas_busca_envios as Record<string, string | null>[];
  assert.ok(p1.descartado_em && p1.enviado_em === p1.descartado_em, "o par do aviso fecha descartado (não volta ao envio diário)");
  assert.equal(p1.cortado_em, null);
  for (const [nome, p] of [["outra busca, mesmo imóvel", p2], ["mesma busca, outro imóvel", p3], ["busca de outra pessoa", p4]] as const)
    assert.deepEqual([p.enviado_em, p.descartado_em], [null, null], nome);
  assert.deepEqual([p5.enviado_em, p5.descartado_em], [ENVIADO, null], "o par já enviado não se toca");
});

test("V3b o par da busca já enviado não se reescreve como descartado", async () => {
  const b = criarBanco({
    emails_proativos: [fila("L1", DONO, "saved_search_match", IMOVEL, { busca_id: BUSCA })],
    profiles: [perfil(DONO, null)],
    buscas_salvas: [{ id: BUSCA, usuario_id: DONO, alerta_ativo: true }],
    alertas_busca_envios: [par(BUSCA, IMOVEL, { enviado_em: ENVIADO })],
  });
  await despacharProativos(b.admin as never, DONO, AGORA);
  const p = (b.banco.alertas_busca_envios as Record<string, unknown>[])[0];
  assert.deepEqual([p.enviado_em, p.descartado_em], [ENVIADO, null]);
});

test("V4 antes da 0408 aplicada: o par fecha só com enviado_em (a marca do descarte não derruba o fecho)", async () => {
  const b = criarBanco({
    emails_proativos: [fila("L1", DONO, "saved_search_match", IMOVEL, { busca_id: BUSCA })],
    profiles: [perfil(DONO, null)],
    buscas_salvas: [{ id: BUSCA, usuario_id: DONO, alerta_ativo: true }],
    alertas_busca_envios: [{ busca_id: BUSCA, imovel_id: IMOVEL, criado_em: "2026-12-04T09:00:00Z", enviado_em: null, cortado_em: null }],
  });
  await despacharProativos(semDescartadoEm(b.admin) as never, DONO, AGORA);
  const p = (b.banco.alertas_busca_envios as Record<string, unknown>[])[0];
  assert.ok(p.enviado_em, "fecha com enviado_em");
  assert.equal(p.descartado_em, undefined);
});

test("V5 o estado do admin: o par descartado fica fora de enviados e cortados", () => {
  assert.equal(estadoDoAlertaBusca({ enviado_em: ENVIADO, cortado_em: null, descartado_em: ENVIADO } as never), "descartado");
  assert.deepEqual(contarAlertasBusca([{ enviado_em: ENVIADO, cortado_em: null, descartado_em: ENVIADO }, { enviado_em: ENVIADO, cortado_em: null, descartado_em: null }] as never), { enviados: 1, cortados: 0 });
  assert.equal(estadoDoAlertaBusca({ enviado_em: ENVIADO, cortado_em: null } as never), "enviado", "linha lida antes da 0408 (sem a coluna)");
  const metricas = readFileSync("src/lib/data/pedidos-compat.ts", "utf8");
  assert.match(metricas, /lerAlertas\("enviado_em, cortado_em, descartado_em"\)\.catch\(\(\) => lerAlertas\("enviado_em, cortado_em"\)\)/);
});

test("V6 a migração 0408 acrescenta descartado_em, com aplicar idempotente e rollback", () => {
  const mig = "supabase/migrations/0408_alerta_busca_descartado_v3.sql";
  assert.ok(existsSync(mig), mig);
  assert.match(readFileSync(mig, "utf8"), /alter table public\.alertas_busca_envios add column if not exists descartado_em timestamptz;/);
  const aplicar = readFileSync("supabase/producao/aplicar-0408.sql", "utf8");
  assert.match(aplicar, /^begin;$/m);
  assert.match(aplicar, /^commit;$/m);
  assert.match(aplicar, /add column if not exists descartado_em timestamptz/);
  assert.match(aplicar, /'0408_alerta_busca_descartado_v3'/);
  assert.match(aplicar, /where not exists \(select 1 from supabase_migrations\.schema_migrations where version = '20261212000408'\)/);
  assert.match(readFileSync("supabase/producao/rollback/0408_rollback.sql", "utf8"), /drop column if exists descartado_em/);
  // Renumerada de 0395 para 0408 (ordem do Gerente: a 0395 fica com o #4591; a 0396 está no #4610). Nada da V3 fica na 0395.
  // ASSERÇÃO ALTERADA (junção com a principal 4cd91a9d8): a 0395 do #4591 (E1434) já está na principal, com o seu aplicar e
  // o seu rollback; o que se exige agora é que a migração da V3 não exista com o número velho e que nenhum ficheiro da 0395
  // toque no descartado_em.
  assert.ok(!existsSync("supabase/migrations/0395_alerta_busca_descartado_v3.sql"), "0395_alerta_busca_descartado_v3.sql");
  for (const f of ["supabase/producao/aplicar-0395.sql", "supabase/producao/rollback/0395_rollback.sql"])
    if (existsSync(f)) assert.doesNotMatch(readFileSync(f, "utf8"), /descartado_em/, f);
});
