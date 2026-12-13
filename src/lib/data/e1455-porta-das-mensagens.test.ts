/*
  E1455 (#4585) — veredito da Pista 3: DEFEITO, cura decidida pelo Gerente. A política "enviar mensagem" de
  public.messages (0054, caso c: "1º contato sobre anúncio ativo") deixava qualquer conta com sessão escrever direto ao
  dono de um anúncio ativo. Por essa porta passavam a pergunta sem a CAF dos dois lados, os tectos e o tapar dos
  contactos. Cura: a 0413 tira o caso (c) da permissão; o pedido de reserva (o uso legítimo) e o pedido de visita
  (mensagem fixa, sem texto livre) gravam a mensagem no servidor, com o acesso de serviço. A prova de banco é o ensaio
  da Pista 3 (tests/e2e/specs/t9455-p3-pergunta-sem-caf.spec.ts, no laboratório).
  Roda: node --test src/lib/data/e1455-porta-das-mensagens.test.ts
*/
import { register } from "node:module";
import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";

register("./e1455-pergunta-harness/loader.mjs", import.meta.url);

const ler = (p: string) => readFileSync(new URL(`../../../${p}`, import.meta.url), "utf8");
const existe = (p: string) => existsSync(new URL(`../../../${p}`, import.meta.url));
const semComentario = (s: string) => s.replace(/--.*$/gm, "");
const MIG = "supabase/migrations/0413_mensagens_sem_primeiro_contato_e1455.sql";
const APLICAR = "supabase/producao/aplicar-0413.sql";
const ROLLBACK = "supabase/producao/rollback/0413_rollback.sql";

test("PM-1: a 0413 tira o caso (c) da permissão e mantém os caminhos próprios (lead, pedido, resposta na conversa)", () => {
  assert.ok(existe(MIG), MIG);
  const sql = semComentario(ler(MIG));
  assert.match(sql, /alter policy "enviar mensagem" on public\.messages\s+with check \(/);
  assert.match(sql, /sender_id = auth\.uid\(\)/);
  assert.match(sql, /from public\.leads l/, "(a) há lead entre os dois");
  assert.match(sql, /public\.tem_relacao_pedido_com\(messages\.receiver_id\)/, "(b) pedido de moradia");
  assert.match(sql, /from public\.messages m[\s\S]*m\.conversation_id = messages\.conversation_id/, "(d) resposta na mesma conversa");
  assert.doesNotMatch(sql, /public\.properties|status = 'active'/, "o 1.º contato sobre anúncio ativo sai");
  // Porta dos leads (decisão do Gerente): a 0413 também retira "inquilino cria lead" (ver e1455-porta-dos-leads.test.ts);
  // em messages continua proibido largar ou criar permissões.
  assert.doesNotMatch(sql, /(drop|create) policy[^;]*on public\.messages|disable row level security|grant /i);
  assert.equal((sql.match(/drop policy|create policy/gi) ?? []).length, 1, "só o drop da porta dos leads");
});

// Mapa de colisões (Gerente, 12/12): o 0395 é do #4591; esta migração passou a 0413.
// Correção (Minha conta F4): o aplicar-0395 e o rollback 0395 existem — são do E1434 (#4591, os tipos do "O que há perto").
// A guarda confere que nenhum arquivo 0395 é DESTA migração (pelo nome e pelo conteúdo), não que o número esteja livre.
test("PM-0: não sobra nenhum arquivo 0395 desta migração", () => {
  assert.equal(existsSync(new URL("../../../supabase/migrations/0395_mensagens_sem_primeiro_contato_e1455.sql", import.meta.url)), false);
  for (const f of ["supabase/producao/aplicar-0395.sql", "supabase/producao/rollback/0395_rollback.sql"]) {
    const u = new URL(`../../../${f}`, import.meta.url);
    if (!existsSync(u)) continue;
    const t = readFileSync(u, "utf8");
    assert.doesNotMatch(t, /E1455|mensagens_sem_primeiro_contato|"enviar mensagem"|inquilino cria lead/, f);
  }
});

test("PM-2: aplicar-0413 idempotente, entre begin/commit, regista-se e traz o mesmo SQL; o rollback repõe o caso (c)", () => {
  const ap = ler(APLICAR);
  assert.match(ap, /^begin;$/m);
  assert.match(ap, /^commit;$/m);
  assert.ok(ap.includes(semComentario(ler(MIG)).trim()), "o aplicar contém o alter policy da migração");
  assert.match(ap, /select '20261212000413', '0413_mensagens_sem_primeiro_contato_e1455'\s+where not exists \(select 1 from supabase_migrations\.schema_migrations where version = '20261212000413'\);/);
  const rb = ler(ROLLBACK);
  assert.match(rb, /alter policy "enviar mensagem" on public\.messages\s+with check \(/);
  assert.match(rb, /p\.status = 'active'/);
  assert.match(rb, /delete from supabase_migrations\.schema_migrations where version = '20261212000413'/);
});

// ─── Os dois usos que dependiam do caso (c) passam para o servidor ─────────────────────────────────────────────────
const DONO = "11111111-0000-4000-8000-000000000001";
const MORADOR = "22222222-0000-4000-8000-000000000002";
const IMOVEL = "44444444-0000-4000-8000-000000000004";
let estado: { status: string; ownerId: string; sessao: string[]; servico: string[]; corpo: string | null };

function cliente(lado: "sessao" | "servico"): unknown {
  return {
    auth: { getUser: async () => ({ data: { user: { id: MORADOR } } }) },
    from(tabela: string) {
      let op = "select";
      const q: Record<string, unknown> = {};
      for (const m of ["select", "eq", "order", "limit"]) q[m] = () => q;
      q.insert = (c: Record<string, unknown>) => {
        op = "insert";
        estado[lado].push(tabela);
        if (tabela === "messages") estado.corpo = String(c.body ?? "");
        return q;
      };
      const r = () => (op === "insert" ? { data: null, error: null } : tabela === "properties" ? { data: { owner_id: estado.ownerId, status: estado.status }, error: null } : { data: null, error: null });
      q.maybeSingle = () => Promise.resolve(r());
      q.then = (ok: (x: unknown) => unknown) => Promise.resolve(r()).then(ok);
      return q;
    },
  };
}

beforeEach(() => {
  estado = { status: "active", ownerId: DONO, sessao: [], servico: [], corpo: null };
  (globalThis as Record<string, unknown>).__e1455Sessao = cliente("sessao");
  (globalThis as Record<string, unknown>).__e1455Admin = cliente("servico");
});

test("PM-3: o pedido de reserva grava a mensagem pelo acesso de serviço, nunca pela sessão", async () => {
  const { solicitarReserva } = await import("./reservas-actions.ts");
  const r = await solicitarReserva(IMOVEL, "2027-01-10", "2027-02-10");
  assert.deepEqual(r, { ok: true });
  assert.deepEqual(estado.servico, ["messages"]);
  assert.deepEqual(estado.sessao, [], "nenhuma escrita pela sessão");
  assert.equal(estado.corpo, "Tenho interesse em reservar de 10/01/2027 a 10/02/2027. Podemos conversar pela plataforma?");
});

test("PM-4: o servidor faz o que a política fazia: só anúncio ATIVO e de outra pessoa", async () => {
  const { solicitarReserva } = await import("./reservas-actions.ts");
  estado.status = "paused";
  const r = await solicitarReserva(IMOVEL, "2027-01-10", "2027-02-10");
  assert.equal(r.ok, false);
  assert.deepEqual([...estado.sessao, ...estado.servico], [], "anúncio não ativo: nada se grava");
  estado.status = "active";
  estado.ownerId = MORADOR;
  const proprio = await solicitarReserva(IMOVEL, "2027-01-10", "2027-02-10");
  assert.equal(proprio.ok, false);
  assert.deepEqual([...estado.sessao, ...estado.servico], []);
});

test("PM-5: o pedido de visita abre a conversa pelo acesso de serviço, com a mensagem fixa (sem texto livre)", () => {
  const f = ler("src/lib/data/visitas-video-actions.ts");
  const fn = f.slice(f.indexOf("export async function pedirVisita"), f.indexOf("export interface VisitaDono"));
  assert.match(fn, /await admin\.from\("messages"\)\.insert\(\{\s*conversation_id: idConversa\(user\.id, ownerId, propertyId\),/);
  assert.doesNotMatch(fn, /supabase\.from\("messages"\)/);
  assert.match(fn, /body: `Pedido de visita \$\{MODALIDADE_ROTULO\[modalidade\]\.toLowerCase\(\)\}\. Horários: /);
});

test("PM-6: a regra regista as duas decisões do Gerente (visita e candidatura nos degraus; o chat livre depois)", () => {
  const r = ler("src/lib/pergunta/regra.ts").replace(/\s*\n\s*/g, " ");
  assert.match(r, /O pedido de visita e a candidatura seguem os degraus/);
  assert.match(r, /o texto livre deles passa pelo filtro de sempre e não vira canal da pergunta/);
  assert.match(r, /Depois de existir conversa ou candidatura aberta pelos caminhos próprios, o chat é livre/);
});

test("PM-7: o ensaio da Pista 3 está no PR e entra no portão do laboratório", () => {
  assert.ok(existe("tests/e2e/specs/t9455-p3-pergunta-sem-caf.spec.ts"));
  assert.match(ler("tests/e2e/specs/t9455-p3-pergunta-sem-caf.spec.ts"), /expect\(count, "a pergunta sem CAF não pode chegar ao dono"\)\.toBe\(0\)/);
});
