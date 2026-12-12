/*
  E1455 (#4585): a porta da tabela de leads. Decisão do Gerente: FECHA.
  A política "inquilino cria lead" (0057) deixava o morador com sessão criar um lead direto sobre um anúncio ativo, com a
  chave pública. Com esse lead, o caso (a) de "enviar mensagem" (um lead entre as partes) deixava-o escrever ao dono sem a
  CAF, sem os tectos e sem o tapar da pergunta. Cura: a 0393 retira a permissão de insert em public.leads; o requestLead
  (dúvida, visita e candidatura) grava o lead pelo acesso de serviço, depois de o servidor fazer o que a política fazia
  (anúncio ATIVO, de outra pessoa, lead 'new' em nome de quem tem a sessão). A prova de banco é o ensaio
  tests/e2e/specs/t9456-p3-lead-pela-sessao.spec.ts (laboratório): lead pela sessão e mensagem depois = recusados.
  Roda: node --test src/lib/data/e1455-porta-dos-leads.test.ts
*/
import { register } from "node:module";
import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";

register("./e1455-pergunta-harness/loader.mjs", import.meta.url);
const { requestLead } = await import("./actions.ts");

const ler = (p: string) => readFileSync(new URL(`../../../${p}`, import.meta.url), "utf8");
const existe = (p: string) => existsSync(new URL(`../../../${p}`, import.meta.url));
const semComentario = (s: string) => s.replace(/--.*$/gm, "");
const MIG = "supabase/migrations/0393_mensagens_sem_primeiro_contato_e1455.sql";
const APLICAR = "supabase/producao/aplicar-0393.sql";
const ROLLBACK = "supabase/producao/rollback/0393_rollback.sql";

test("PL-1: a 0393 retira a permissão de o inquilino criar lead pela sessão, e não cria outra no lugar", () => {
  const sql = semComentario(ler(MIG));
  assert.match(sql, /^drop policy if exists "inquilino cria lead" on public\.leads;$/m);
  assert.doesNotMatch(sql, /create policy[^;]*on public\.leads/i, "nenhuma permissão nova em leads");
  assert.doesNotMatch(sql, /alter policy[^;]*on public\.leads/i);
});

test("PL-2: o aplicar-0393 traz o mesmo SQL entre begin/commit; o rollback repõe a política da 0057", () => {
  const ap = ler(APLICAR);
  assert.ok(ap.includes(semComentario(ler(MIG)).trim()), "o aplicar contém a migração inteira");
  const corpo = ap.slice(ap.indexOf("begin;"), ap.indexOf("commit;"));
  assert.match(corpo, /drop policy if exists "inquilino cria lead" on public\.leads;/);
  const rb = semComentario(ler(ROLLBACK));
  assert.match(rb, /create policy "inquilino cria lead" on public\.leads\s+for insert with check \(\s*tenant_id = auth\.uid\(\)\s+and status = 'new'/);
  assert.match(rb, /p\.status = 'active'\s+and p\.owner_id = leads\.owner_id/);
  assert.ok(rb.indexOf('drop policy if exists "inquilino cria lead"') < rb.indexOf('create policy "inquilino cria lead"'), "rollback idempotente");
});

// ─── O requestLead grava o lead pelo acesso de serviço ─────────────────────────────────────────────────────────────────
const DONO = "11111111-0000-4000-8000-000000000001";
const MORADOR = "22222222-0000-4000-8000-000000000002";
const IMOVEL = "44444444-0000-4000-8000-000000000004";
const LEAD = "55555555-0000-4000-8000-000000000005";
const LAUDO_OK = { caf_result: { identity: true, document: true, liveness: true, light: "green" }, traffic_light: "green", valid_until: "2027-11-30T00:00:00Z", created_at: "2026-11-30T00:00:00Z" };

type Linha = Record<string, unknown>;
let E: { status: string; ownerId: string; donoNoServico: string | null; leadsPorLado: Record<string, Linha[]>; escritas: string[] };

function cliente(lado: "sessao" | "servico"): unknown {
  return {
    auth: {
      getUser: async () => ({ data: { user: { id: MORADOR, email: "mara@exemplo.test", email_confirmed_at: "2026-10-01T00:00:00Z" } } }),
      admin: { getUserById: async () => ({ data: { user: null } }) },
    },
    storage: { from: () => ({ getPublicUrl: (p: string) => ({ data: { publicUrl: p } }) }) },
    rpc: async (nome: string) =>
      nome === "consumir_limite" ? { data: true, error: null } : { data: [{ email: "dono@exemplo.test", phone: null, full_name: "Dora Dona" }], error: null },
    from(tabela: string) {
      const filtros: [string, unknown][] = [];
      let op = "select";
      let carga: Linha | null = null;
      const corre = (unico: boolean) => {
        if (op !== "select") {
          E.escritas.push(`${lado}:${tabela}:${op}`);
          if (tabela === "leads" && op === "insert" && carga) E.leadsPorLado[lado].push(carga);
          const linha = { id: tabela === "leads" ? LEAD : "99999999-0000-4000-8000-000000000009" };
          return { data: unico ? linha : [linha], error: null, count: 1 };
        }
        const f = Object.fromEntries(filtros);
        if (tabela === "properties")
          return { data: { id: IMOVEL, owner_id: lado === "servico" && E.donoNoServico ? E.donoNoServico : E.ownerId, title: "Apartamento de teste", max_guests: 4, status: E.status }, error: null };
        if (tabela === "profiles") return { data: { id: f.id, full_name: "Mara Moradora", motivo_estadia: null, is_teste: false, is_verified: false }, error: null };
        if (tabela === "tenant_verifications") return { data: LAUDO_OK, error: null };
        if (tabela === "leads") {
          if (f.tenant_id && f.property_id) return { data: null, error: null };
          return { data: unico ? null : [], error: null, count: 0 };
        }
        return { data: unico ? null : [], error: null, count: 0 };
      };
      const q: Record<string, unknown> = {};
      for (const m of ["select", "order", "limit", "in", "is", "neq", "gte", "lte", "lt", "gt", "not", "or", "match", "filter", "range", "returns"]) q[m] = () => q;
      q.eq = (c: string, v: unknown) => (filtros.push([c, v]), q);
      for (const m of ["insert", "update", "upsert", "delete"]) q[m] = (c?: Linha) => ((op = op === "select" ? m : op), (carga = c ?? null), q);
      q.maybeSingle = () => Promise.resolve(corre(true));
      q.single = () => Promise.resolve(corre(true));
      q.then = (ok: (r: unknown) => unknown, ko?: (e: unknown) => unknown) => Promise.resolve(corre(false)).then(ok, ko);
      return q;
    },
  };
}

beforeEach(() => {
  E = { status: "active", ownerId: DONO, donoNoServico: null, leadsPorLado: { sessao: [], servico: [] }, escritas: [] };
  (globalThis as Record<string, unknown>).__e1455Sessao = cliente("sessao");
  (globalThis as Record<string, unknown>).__e1455Admin = cliente("servico");
  (globalThis as Record<string, unknown>).__e1455Avisos = [];
});

for (const kind of ["candidatura", "visita", "duvida"] as const) {
  test(`PL-3 (${kind}): o lead novo nasce pelo acesso de serviço, nunca pela sessão, em nome de quem tem a sessão e 'new'`, async () => {
    const r = await requestLead(IMOVEL, "x", kind, kind === "duvida" ? "O condomínio tem academia?" : undefined);
    assert.equal(r.ok, true, JSON.stringify(r));
    assert.deepEqual(E.leadsPorLado.sessao, [], "nenhum lead pela sessão");
    assert.equal(E.leadsPorLado.servico.length, 1, "um lead pelo serviço");
    const l = E.leadsPorLado.servico[0];
    assert.equal(l.tenant_id, MORADOR);
    assert.equal(l.owner_id, DONO);
    assert.equal(l.property_id, IMOVEL);
    assert.equal(l.status, "new");
    for (const c of ["accepted_at", "rejected_at", "reject_reason", "decided_by", "accepted_plan", "accepted_commission_rate", "contact_unlocked"])
      assert.equal(l[c], undefined, `o lead novo não traz ${c}`);
  });
}

test("PL-4: o servidor faz o que a política fazia — anúncio que não está ATIVO não ganha lead nem mensagem", async () => {
  E.status = "paused";
  const r = await requestLead(IMOVEL, "x", "candidatura");
  assert.equal(r.ok, false, JSON.stringify(r));
  assert.deepEqual(E.escritas.filter((e) => /:(leads|messages):/.test(e)), [], "nada gravado");
  assert.equal(((globalThis as Record<string, unknown>).__e1455Avisos as unknown[]).length, 0, "o dono não é avisado");
});

test("PL-4b: o lead só nasce com o dono que o banco confirma para o anúncio (o owner_id da política)", async () => {
  E.donoNoServico = "66666666-0000-4000-8000-000000000006";
  const r = await requestLead(IMOVEL, "x", "visita");
  assert.equal(r.ok, false, JSON.stringify(r));
  assert.deepEqual(E.escritas.filter((e) => /:(leads|messages):/.test(e)), [], "nada gravado");
});

test("PL-5: o requestLead não tem mais insert em leads pela sessão (fonte)", () => {
  const f = ler("src/lib/data/actions.ts");
  const fn = f.slice(f.indexOf("export async function requestLead"), f.indexOf("export async function sendMessage"));
  assert.doesNotMatch(fn, /supabase\s*\.from\("leads"\)\s*\.insert/);
  assert.match(fn, /adm\s*\.from\("leads"\)\s*\.insert\(/);
});

test("PL-6: o ensaio do banco (lead pela sessão e mensagem depois) está no PR e exige zero", () => {
  const p = "tests/e2e/specs/t9456-p3-lead-pela-sessao.spec.ts";
  assert.ok(existe(p), p);
  const s = ler(p);
  assert.match(s, /expect\(leads, "o lead pela sessão não pode nascer"\)\.toBe\(0\)/);
  assert.match(s, /expect\(mensagens, "a mensagem sem verificação não pode chegar ao dono"\)\.toBe\(0\)/);
});
