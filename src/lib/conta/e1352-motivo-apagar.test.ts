import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { apagarConta, type DepsApagar } from "./apagar-conta.ts";
import { depsDoServidor } from "./apagar-conta-servidor.ts";
import { alternarMotivo, MOTIVOS_APAGAR, motivoValido, TITULO_MOTIVO } from "./motivo-apagar.ts";

/*
  E1352 (E1349-b, ORDEM-DUET-2011/2019) — o motivo opcional de quem apaga a conta. Um contador por mês e por motivo
  (motivos_apagar_conta), sem pessoa e sem hora; o apagar_conta(alvo, p_motivo) soma +1 na MESMA transação; o caminho
  "já apagada" não conta; o motivo inválido é ignorado e a conta apaga-se; o motivo NUNCA vai para contas_apagadas.
  O banco corre de verdade na prova executada t1842 (tests/e2e/fixtures/prova-0386.ts); aqui: o fluxo, o servidor e a
  forma da 0386 (estática).
  Roda: node --test src/lib/conta/e1352-motivo-apagar.test.ts
*/

const EU = { id: "00000000-0000-4000-8000-00000000000a", email: "ana@lab.test" };
const MIG = "supabase/migrations/0386_motivo_apagar_conta_e1352.sql";
const APLICAR = "supabase/producao/aplicar-0386.sql";
const ROLLBACK = "supabase/producao/rollback/0386_rollback.sql";

function deps(banco: unknown[][], over: Partial<DepsApagar> = {}): DepsApagar {
  return {
    usuario: async () => EU,
    codigoValido: async (_e, c) => (c === "123456" ? EU.id : null),
    ehEquipe: async () => false,
    pendencias: async () => [],
    apagarNoBanco: async (...args: unknown[]) => (banco.push(args), { arquivos: [], fotos: [] }),
    enviarEmailFinal: async () => true,
    encerrarAcesso: async () => undefined,
    removerArquivos: async () => ({ arquivos: [], fotos: [] }),
    gravarPendentes: async () => undefined,
    ...over,
  } as DepsApagar;
}

test("M1 — o título e os 8 motivos, à letra e por esta ordem", () => {
  assert.equal(TITULO_MOTIVO, "Se quiser, conte por que está saindo (opcional).");
  assert.deepEqual(
    MOTIVOS_APAGAR.map((m) => m.rotulo),
    [
      "Não encontrei imóvel na minha cidade",
      "Não tenho mais imóvel para anunciar",
      "A taxa ou o preço",
      "Vou usar outra plataforma",
      "Tive um problema técnico",
      "Só criei para testar",
      "Outro",
      "Prefiro não dizer",
    ],
  );
  const codigos = MOTIVOS_APAGAR.map((m) => m.codigo);
  assert.equal(new Set(codigos).size, 8);
  for (const c of codigos) assert.match(c, /^[a-z_]+$/);
});

test("M2 — só os 8 códigos valem; o resto é null (ignorado)", () => {
  for (const m of MOTIVOS_APAGAR) assert.equal(motivoValido(m.codigo), m.codigo);
  for (const x of [null, undefined, "", " outro ", "OUTRO", "Outro", "xpto", "'; drop table x; --", 3, {}]) assert.equal(motivoValido(x), null, String(x));
});

test("M3 — um toque seleciona, outro toque no mesmo tira; nada vem selecionado", () => {
  assert.equal(alternarMotivo(null, "outro"), "outro");
  assert.equal(alternarMotivo("outro", "outro"), null);
  assert.equal(alternarMotivo("outro", "taxa_ou_preco"), "taxa_ou_preco");
});

test("F1 — sem motivo: apaga e manda null ao banco", async () => {
  const banco: unknown[][] = [];
  const r = await apagarConta(deps(banco), { palavra: "APAGAR", codigo: "123456" });
  assert.deepEqual(r, { ok: true });
  assert.deepEqual(banco, [[EU.id, null]]);
});

test("F2 — com motivo: o código vai ao banco, na mesma chamada que apaga", async () => {
  const banco: unknown[][] = [];
  const r = await apagarConta(deps(banco), { palavra: "APAGAR", codigo: "123456", motivo: "taxa_ou_preco" });
  assert.deepEqual(r, { ok: true });
  assert.deepEqual(banco, [[EU.id, "taxa_ou_preco"]]);
});

test("F3 — motivo inválido não trava: a conta apaga-se e o banco recebe null", async () => {
  const banco: unknown[][] = [];
  const r = await apagarConta(deps(banco), { palavra: "APAGAR", codigo: "123456", motivo: "'; drop table x; --" });
  assert.deepEqual(r, { ok: true });
  assert.deepEqual(banco, [[EU.id, null]]);
});

test("F4 — o motivo não abre nenhuma porta: palavra errada ou código errado não chegam ao banco", async () => {
  const banco: unknown[][] = [];
  assert.equal((await apagarConta(deps(banco), { palavra: "apagar", codigo: "123456", motivo: "outro" })).ok, false);
  assert.equal((await apagarConta(deps(banco), { palavra: "APAGAR", codigo: "999999", motivo: "outro" })).ok, false);
  assert.deepEqual(banco, []);
});

function adminFalso() {
  const rpcs: { nome: string; args: Record<string, unknown> }[] = [];
  const admin = {
    rpc: async (nome: string, args: Record<string, unknown>) => {
      rpcs.push({ nome, args });
      return { data: nome === "apagar_conta" ? { arquivos: [], fotos_anuncio: [] } : [], error: null };
    },
  };
  const externos = { usuario: async () => EU, clienteDoCodigo: () => null, enviarEmail: async () => ({}), log: () => undefined };
  return { rpcs, d: depsDoServidor(admin as never, externos) };
}

test("S1 — o servidor chama apagar_conta com { alvo, p_motivo } (null ou o código)", async () => {
  const a = adminFalso();
  await a.d.apagarNoBanco(EU.id, null);
  await a.d.apagarNoBanco(EU.id, "outra_plataforma");
  assert.deepEqual(
    a.rpcs.filter((r) => r.nome === "apagar_conta").map((r) => r.args),
    [
      { alvo: EU.id, p_motivo: null },
      { alvo: EU.id, p_motivo: "outra_plataforma" },
    ],
  );
});

test("S2 — a ação passa o motivo da tela ao fluxo (nenhum outro caminho grava o motivo)", () => {
  const s = readFileSync("src/lib/data/apagar-conta-actions.ts", "utf8");
  assert.match(s, /entrada: \{ palavra: string; codigo: string; motivo\?: string \| null \}/);
  assert.doesNotMatch(s, /motivos_apagar_conta/);
  assert.equal((readFileSync("src/lib/conta/apagar-conta-servidor.ts", "utf8").match(/motivos_apagar_conta/g) ?? []).length, 0);
});

// ── A forma da 0386 (a prova executada t1842 corre-a de verdade) ─────────────────────────────────────────────────────
const semComentarios = (sql: string) => sql.replace(/--[^\n]*/g, "");

test("B1 — a tabela: só mes (date), motivo (text, 8 valores) e n (int); sem id, sem pessoa, sem hora", () => {
  assert.ok(existsSync(MIG), MIG);
  const sql = semComentarios(readFileSync(MIG, "utf8"));
  const m = /create table if not exists public\.motivos_apagar_conta \(([\s\S]*?)\n\);/.exec(sql);
  assert.ok(m, "create table motivos_apagar_conta");
  const linhas = m[1].split("\n").map((l) => l.trim().replace(/,$/, "")).filter(Boolean);
  assert.deepEqual(linhas.slice(0, 3).map((l) => l.split(/\s+/).slice(0, 2).join(" ")), ["mes date", "motivo text", "n int"]);
  assert.match(m[1], /n int not null default 0/);
  assert.match(m[1], /primary key \(mes, motivo\)/);
  assert.doesNotMatch(m[1], /uuid|timestamp|usuario|_id\b|\bid\b|serial|identity|inet|email/i);
  const lista = /check \(motivo in \(([^)]*)\)\)/.exec(m[1]);
  assert.ok(lista, "check (motivo in (…))");
  assert.deepEqual(
    lista[1].split(",").map((x) => x.trim().replace(/^'|'$/g, "")),
    MOTIVOS_APAGAR.map((x) => x.codigo),
  );
});

test("B2 — fechada a todos menos ao service_role (RLS ligada, revoke de public/anon/authenticated)", () => {
  const sql = semComentarios(readFileSync(MIG, "utf8"));
  assert.match(sql, /alter table public\.motivos_apagar_conta enable row level security;/);
  assert.match(sql, /revoke all on table public\.motivos_apagar_conta from public, anon, authenticated;/);
  assert.doesNotMatch(sql, /grant [^;]* on table public\.motivos_apagar_conta to [^;]*(anon|authenticated|public)/);
});

test("B3 — apagar_conta(alvo, p_motivo): conta depois do 'já apagada' e das recusas, antes do fim, na mesma função; contas_apagadas sem motivo", () => {
  const sql = semComentarios(readFileSync(MIG, "utf8"));
  const i = sql.indexOf("create or replace function public.apagar_conta(alvo uuid, p_motivo text default null)");
  assert.ok(i >= 0, "a assinatura nova");
  const corpo = sql.slice(i, sql.indexOf("$$;", i));
  const ja = corpo.indexOf("'ja_apagada', true");
  const pend = corpo.indexOf("raise exception 'PENDENCIAS'");
  const conta = corpo.indexOf("insert into public.motivos_apagar_conta");
  const audit = corpo.indexOf("insert into public.contas_apagadas");
  assert.ok(ja > 0 && pend > ja && conta > pend && audit > 0, `${ja} ${pend} ${conta} ${audit}`);
  assert.match(corpo, /on conflict \(mes, motivo\) do update set n = public\.motivos_apagar_conta\.n \+ 1/);
  // Q8 (mordida da Pista 3): o mês da contagem é o de Brasília, dentro da gravação do motivo — na migração E no aplicar.
  // Em UTC, entre as 21h e a meia-noite de Brasília do último dia do mês, a contagem cairia no mês seguinte.
  for (const [nome, fonte] of [["migração", sql], ["aplicar", semComentarios(readFileSync(APLICAR, "utf8"))]] as const) {
    const j = fonte.indexOf("insert into public.motivos_apagar_conta");
    assert.ok(j >= 0, `${nome}: a gravação do motivo`);
    const gravacao = fonte.slice(j, fonte.indexOf(";", j)).replace(/\s+/g, " ");
    assert.match(gravacao, /values \(date_trunc\('month', now\(\) at time zone 'America\/Sao_Paulo'\)::date, p_motivo, 1\)/, `${nome}: mês de Brasília`);
  }
  const ins = corpo.slice(audit, corpo.indexOf(";", audit));
  assert.doesNotMatch(ins, /motivo/);
  assert.equal(
    ins.replace(/\s+/g, " ").trim(),
    "insert into public.contas_apagadas (usuario_id, contagens, arquivos_pendentes) values (alvo, n, jsonb_build_object('arquivos', arquivos, 'fotos', to_jsonb(fotos), 'email_final', true))",
  );
  // A assinatura antiga sai (uma só porta), e a nova só ao service_role.
  assert.match(sql, /drop function if exists public\.apagar_conta\(uuid\);/);
  assert.match(sql, /revoke all on function public\.apagar_conta\(uuid, text\) from public, anon, authenticated;/);
  assert.match(sql, /grant execute on function public\.apagar_conta\(uuid, text\) to service_role;/);
});

// B5 (a "B4" da ORDEM-DUET-2102; o nome B4 já era o do aplicar/rollback, abaixo). Fugitivo Q14 da Pista 3: embrulhar a
// contagem do motivo num bloco que engole o erro apagaria a conta na mesma e perderia o motivo sem aviso. Hoje uma falha
// na contagem desfaz o apagar inteiro (tudo ou nada, B3). Nenhuma captura de erro dentro da função, na migração E no
// aplicar. O "raise exception" das recusas continua a valer: só o "exception when" (o bloco que captura) é proibido.
test("B5 — apagar_conta não captura erro nenhum (sem 'exception when'), na migração e no aplicar: tudo ou nada", () => {
  for (const [nome, ficheiro] of [["migração", MIG], ["aplicar", APLICAR]] as const) {
    const sql = semComentarios(readFileSync(ficheiro, "utf8"));
    const i = sql.indexOf("create or replace function public.apagar_conta(alvo uuid, p_motivo text default null)");
    assert.ok(i >= 0, `${nome}: a função`);
    const fim = sql.indexOf("$$;", i);
    assert.ok(fim > i, `${nome}: o fim da função`);
    const corpo = sql.slice(i, fim);
    assert.match(corpo, /raise exception 'PENDENCIAS'/, `${nome}: o corpo lido é o da função`);
    assert.doesNotMatch(corpo, /\bexception\s+when\b/i, `${nome}: captura de erro dentro de apagar_conta`);
  }
});

test("B4 — o aplicar (idempotente, registado) e o rollback (repõe a 0385) existem", () => {
  const ap = readFileSync(APLICAR, "utf8");
  assert.match(ap, /^begin;$/m);
  assert.match(ap, /^commit;$/m);
  assert.match(ap, /'0386_motivo_apagar_conta_e1352'/);
  assert.match(ap, /on conflict/);
  const rb = readFileSync(ROLLBACK, "utf8");
  assert.match(rb, /drop function if exists public\.apagar_conta\(uuid, text\);/);
  assert.match(rb, /create or replace function public\.apagar_conta\(alvo uuid\)/);
});
