/*
  Repor o papel da conta de teste do proprietário (15/12): o t2513 do #4813 (seletor de modo, variante A) corre com
  authFile("proprietario"), alterna morador → proprietário → morador e deixa o papel gravado em morador
  (profiles.papel_ativo). Desde então o /dashboard dessa conta mostra o Início do morador em TODAS as prévias e o
  t40:13 e o t8 (T-RASC-2, -6, -4) não acham o inicio-dono-principal. scripts/teste/repor-papel-proprietario.mjs
  põe a conta de volta no modo proprietário (papel_ativo = proprietario, preferred_mode = owner).
  Cercas: só o banco de TESTE (trava da semente), só a conta de TESTES_PROPRIETARIO_EMAIL, de proprietário, só estas
  duas colunas. (A conta do E2E da prévia não tem is_teste: a 1.ª corrida, 49665514168, recusou-a por isso.)
  Idempotente: já no modo proprietário, nada escreve.
  Roda: node --test tests/teste/ordem-repor-papel-proprietario.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { PAPEL_DO_PROPRIETARIO, planoDoPapel, portoSupabase, reporPapelProprietario, travaDoPapel } from "../../scripts/teste/repor-papel-proprietario.mjs";

const ENV_OK = {
  TESTE_SUPABASE_URL: "https://sslopjrgkqbpekvniakl.supabase.co",
  PRODUCAO_SUPABASE_HOST: "esezeutgtycekfosxplk.supabase.co",
  TESTE_SUPABASE_SERVICE_ROLE_KEY: "chave-falsa",
  TESTE_SENHA: "uma-senha-de-teste-com-16+",
  TESTES_PROPRIETARIO_EMAIL: "dono@teste.vivanomads.test",
};
const conta = (o: Record<string, unknown> = {}) => ({ id: "p-1", role: "owner", papel_ativo: "morador", preferred_mode: "tenant", ...o });

test("o papel reposto é o do proprietário, nas duas colunas que o Início lê", () => {
  assert.deepEqual(PAPEL_DO_PROPRIETARIO, { papel_ativo: "proprietario", preferred_mode: "owner" });
});

test("R1 presa em morador: actualiza só papel_ativo e preferred_mode", () => {
  assert.deepEqual(planoDoPapel(conta()), { acao: "actualizar", id: "p-1", campos: { papel_ativo: "proprietario", preferred_mode: "owner" } });
  assert.equal(planoDoPapel(conta({ papel_ativo: null, preferred_mode: "owner" })).acao, "actualizar", "sem papel gravado também");
  assert.equal(planoDoPapel(conta({ papel_ativo: "proprietario", preferred_mode: "tenant" })).acao, "actualizar", "um dos dois fora basta");
});

test("R2 idempotente: já no modo proprietário, nada", () => {
  assert.deepEqual(planoDoPapel(conta({ papel_ativo: "proprietario", preferred_mode: "owner" })), { acao: "nada" });
});

test("R3 recusas: conta inexistente ou que não é de proprietário", () => {
  assert.equal(planoDoPapel(null).acao, "erro");
  assert.match(String(planoDoPapel(conta({ role: "tenant" })).motivo), /proprietário/);
  assert.match(String(planoDoPapel(conta({ role: "admin" })).motivo), /proprietário/);
});

test("R4 travas: a da semente (nunca produção), a chave de serviço e o e-mail da conta", () => {
  assert.deepEqual(travaDoPapel(ENV_OK), []);
  assert.ok(travaDoPapel({ ...ENV_OK, TESTE_SUPABASE_URL: "https://esezeutgtycekfosxplk.supabase.co" }).some((e) => /produção/.test(e)));
  assert.ok(travaDoPapel({ ...ENV_OK, TESTE_SUPABASE_SERVICE_ROLE_KEY: "" }).some((e) => /SERVICE_ROLE/.test(e)));
  assert.ok(travaDoPapel({ ...ENV_OK, TESTES_PROPRIETARIO_EMAIL: "" }).some((e) => /TESTES_PROPRIETARIO_EMAIL/.test(e)));
});

function portoFalso(c: ReturnType<typeof conta> | null) {
  const escritas: unknown[] = [];
  return {
    escritas,
    porto: {
      async acharConta(email: string) {
        assert.equal(email, "dono@teste.vivanomads.test");
        return c;
      },
      async actualizar(id: string, campos: Record<string, unknown>) {
        escritas.push({ id, campos });
        return 1;
      },
    },
  };
}

test("R5 pelo porto: repõe uma vez, nada na segunda, e lança nas recusas sem escrever", async () => {
  const a = portoFalso(conta());
  assert.equal(await reporPapelProprietario(a.porto, "dono@teste.vivanomads.test"), "reposto");
  assert.deepEqual(a.escritas, [{ id: "p-1", campos: { papel_ativo: "proprietario", preferred_mode: "owner" } }]);
  const b = portoFalso(conta({ papel_ativo: "proprietario", preferred_mode: "owner" }));
  assert.equal(await reporPapelProprietario(b.porto, "dono@teste.vivanomads.test"), "ja-estava");
  assert.deepEqual(b.escritas, []);
  const c = portoFalso(conta({ role: "tenant" }));
  await assert.rejects(reporPapelProprietario(c.porto, "dono@teste.vivanomads.test"), /proprietário/);
  assert.deepEqual(c.escritas, []);
  // A escrita que não toca exatamente uma linha (a cerca role = owner no update) é falha, não "reposto".
  const d = portoFalso(conta());
  d.porto.actualizar = async () => 0;
  await assert.rejects(reporPapelProprietario(d.porto, "dono@teste.vivanomads.test"), /0 linhas/);
});

test("R6 o workflow semear-teste tem a entrada e o passo, e o passo não semeia", () => {
  const wf = readFileSync(new URL("../../.github/workflows/semear-teste.yml", import.meta.url), "utf8");
  assert.match(wf, /repor_papel_proprietario:/);
  assert.match(wf, /if: \$\{\{ inputs\.repor_papel_proprietario \}\}\n(.*\n){0,8}\s+run: node scripts\/teste\/repor-papel-proprietario\.mjs/);
  assert.match(wf, /TESTES_PROPRIETARIO_EMAIL: \$\{\{ secrets\.TESTES_PROPRIETARIO_EMAIL \}\}/);
  const semeia = wf.split("\n").filter((l) => /if: \$\{\{ !inputs\.aprovar_documento_z066/.test(l));
  assert.ok(semeia.length > 0);
  for (const l of semeia) assert.match(l, /!inputs\.repor_papel_proprietario/, `o passo de semear fica de fora: ${l.trim()}`);
});

/*
  Pista 3 (#4820, DEFEITO 7809098977, 17/12): o porto real não era lido por nenhum teste. Sobreviviam:
  - Q5, n !== 1 → n < 1;
  - Q6, sem .eq("id");
  - Q7, sem .eq("role", "owner");
  - Q8, o e-mail sem trim e sem minúsculas;
  - Q9, uma terceira coluna no update.
  Um cliente falso regista a cadeia de chamadas do porto real.
*/
function clienteQueRegista(resposta: { conta?: unknown; linhas?: unknown[] } = {}) {
  const chamadas: unknown[][] = [];
  const cadeia = (): Record<string, (...a: unknown[]) => unknown> => {
    const c: Record<string, (...a: unknown[]) => unknown> = {};
    for (const m of ["select", "eq", "update"]) c[m] = (...a: unknown[]) => (chamadas.push([m, ...a]), c);
    c.maybeSingle = () => (chamadas.push(["maybeSingle"]), Promise.resolve({ data: resposta.conta ?? null, error: null }));
    (c as unknown as PromiseLike<unknown>).then = ((ok: (v: unknown) => unknown) => ok({ data: resposta.linhas ?? [], error: null })) as never;
    return c;
  };
  return { chamadas, admin: { from: (t: string) => (chamadas.push(["from", t]), cadeia()) } };
}

test("R7 o porto real: procura por e-mail limpo; o update leva só as duas colunas, filtrado por id E role = owner", async () => {
  const procura = clienteQueRegista({ conta: conta() });
  await portoSupabase(procura.admin).acharConta("  Dono@Teste.VivaNomads.test ");
  assert.deepEqual(procura.chamadas[0], ["from", "profiles"]);
  assert.deepEqual(procura.chamadas.filter((c) => c[0] === "eq"), [["eq", "email", "dono@teste.vivanomads.test"]], "Q8: e-mail com trim e minúsculas");

  const escrita = clienteQueRegista({ linhas: [{ id: "p-1" }] });
  const n = await portoSupabase(escrita.admin).actualizar("p-1", { ...PAPEL_DO_PROPRIETARIO });
  assert.equal(n, 1);
  assert.deepEqual(escrita.chamadas[0], ["from", "profiles"]);
  const upd = escrita.chamadas.find((c) => c[0] === "update");
  assert.deepEqual(upd, ["update", { papel_ativo: "proprietario", preferred_mode: "owner" }], "Q9: exatamente as duas colunas");
  const filtros = escrita.chamadas.filter((c) => c[0] === "eq");
  assert.deepEqual(filtros, [["eq", "id", "p-1"], ["eq", "role", "owner"]], "Q6/Q7: filtrado pela conta e por role = owner");
});

test("R8 um update que toque 2 linhas lança (nunca 'reposto')", async () => {
  const porto = { acharConta: async () => conta(), actualizar: async () => 2 };
  await assert.rejects(reporPapelProprietario(porto, "dono@teste.vivanomads.test"), /2 linhas/);
  const real = clienteQueRegista({ conta: conta(), linhas: [{ id: "p-1" }, { id: "p-2" }] });
  await assert.rejects(reporPapelProprietario(portoSupabase(real.admin), "dono@teste.vivanomads.test"), /2 linhas/);
});
