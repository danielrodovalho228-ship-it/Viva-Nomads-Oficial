/*
  E2E da prévia (ORDEM-DUET-2007 ponto 2 / ORDEM-DUET-2010): o T-DOC caía porque a admin de teste da base de TESTE
  ficava em AAL1 — o TESTES_ADMIN_TOTP_SEGREDO chegava vazio à suíte. Decisão do coordenador: nenhum segredo novo
  gravado; o seed da base de teste e a suíte chegam ao MESMO segredo, como no laboratório.

  O Supabase não deixa escolher o segredo de um fator (o servidor gera-o no mfa.enroll), por isso o caminho é o do
  seed do laboratório (scripts/lab/seed-lab.mjs): no MESMO job da E2E, o seed apaga os fatores TOTP antigos da conta
  admin de teste, inscreve e verifica um novo, e entrega o segredo à suíte pelo GITHUB_ENV, mascarado. As corridas da
  prévia são em série (concurrency e2e-previa-contas-de-teste, sem cancelar), por isso não há corrida entre PRs.
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, mkdtempSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { gerarCodigoTotp as codigoDaSuite } from "../../../tests/e2e/fixtures/totp.ts";
import { garantirTotpDaAdminDeTeste, entregarSegredoASuite } from "../../../scripts/seed-admin-totp.mjs";

const SEGREDO = "JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP";

/** Administrador (service role) e cliente da conta falsos, que registam a ordem das operações. */
function falsos(fatores: { id: string; factor_type: string; status: string }[]) {
  const ops: string[] = [];
  let verificado: string | null = null;
  const admin = {
    auth: {
      admin: {
        mfa: {
          listFactors: async ({ userId }: { userId: string }) => (ops.push(`listar:${userId}`), { data: { factors: [...fatores] }, error: null }),
          deleteFactor: async ({ id, userId }: { id: string; userId: string }) => (ops.push(`apagar:${id}:${userId}`), { data: { id }, error: null }),
        },
      },
    },
  };
  const cliente = {
    auth: {
      signInWithPassword: async ({ email, password }: { email: string; password: string }) => (ops.push(`entrar:${email}:${password}`), { data: {}, error: null }),
      mfa: {
        enroll: async () => (ops.push("inscrever"), { data: { id: "novo", totp: { secret: SEGREDO } }, error: null }),
        challenge: async () => (ops.push("desafiar"), { data: { id: "d1" }, error: null }),
        verify: async ({ code }: { code: string }) => {
          ops.push("verificar");
          verificado = code;
          return { data: {}, error: null };
        },
      },
    },
  };
  return { admin, cliente, ops, verificado: () => verificado };
}

const ARGS = { userId: "U-ADMIN", email: "adm@teste", senha: "s3nha", url: "https://teste.supabase.co", env: { PRODUCAO_SUPABASE_HOST: "abc.supabase.co" } };

test("A1 apaga os fatores TOTP antigos da admin de teste ANTES de inscrever o novo (e só os TOTP)", async () => {
  const f = falsos([
    { id: "velho1", factor_type: "totp", status: "verified" },
    { id: "tel", factor_type: "phone", status: "verified" },
    { id: "velho2", factor_type: "totp", status: "unverified" },
  ]);
  await garantirTotpDaAdminDeTeste({ admin: f.admin, criarCliente: () => f.cliente, ...ARGS });
  assert.deepEqual(f.ops, ["listar:U-ADMIN", "apagar:velho1:U-ADMIN", "apagar:velho2:U-ADMIN", "entrar:adm@teste:s3nha", "inscrever", "desafiar", "verificar"]);
});

test("A2 os dois lados chegam ao MESMO segredo: o que o seed entrega é o do fator, e o código da suíte é o que o fator verificou", async () => {
  const f = falsos([]);
  const segredo = await garantirTotpDaAdminDeTeste({ admin: f.admin, criarCliente: () => f.cliente, ...ARGS });
  assert.equal(segredo, SEGREDO);
  const dir = mkdtempSync(join(tmpdir(), "totp-"));
  try {
    const ge = join(dir, "env");
    const saida: string[] = [];
    entregarSegredoASuite(segredo, ge, (l: string) => saida.push(l));
    const entregue = readFileSync(ge, "utf8").match(/^TESTES_ADMIN_TOTP_SEGREDO=(.+)$/m)![1];
    assert.equal(entregue, SEGREDO, "a suíte lê o segredo do fator");
    // O código que a suíte gera (tests/e2e/fixtures/totp.ts) com o segredo entregue = o que o seed verificou no fator.
    const agora = Date.now();
    assert.equal(codigoDaSuite(entregue, agora), codigoDaSuite(SEGREDO, agora));
    assert.ok([codigoDaSuite(entregue, agora - 30_000), codigoDaSuite(entregue, agora), codigoDaSuite(entregue, agora + 30_000)].includes(f.verificado()!));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("A3 o segredo é mascarado no log ANTES de ir para o GITHUB_ENV, e nunca é impresso sem a máscara", () => {
  const dir = mkdtempSync(join(tmpdir(), "totp-"));
  try {
    const saida: string[] = [];
    entregarSegredoASuite(SEGREDO, join(dir, "env"), (l: string) => saida.push(l));
    assert.deepEqual(saida, [`::add-mask::${SEGREDO}`]);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("A4 recusa fora da base de teste (a URL de produção) e sem a conta da admin", async () => {
  const f = falsos([]);
  await assert.rejects(garantirTotpDaAdminDeTeste({ admin: f.admin, criarCliente: () => f.cliente, ...ARGS, url: "https://abc.supabase.co" }), /produção/);
  await assert.rejects(garantirTotpDaAdminDeTeste({ admin: f.admin, criarCliente: () => f.cliente, ...ARGS, env: {} }), /PRODUCAO_SUPABASE_HOST/);
  await assert.rejects(garantirTotpDaAdminDeTeste({ admin: f.admin, criarCliente: () => f.cliente, ...ARGS, userId: "" }), /admin de teste/);
  assert.deepEqual(f.ops, [], "nada se apaga nem se inscreve");
});

test("A5 o seed da base de teste liga-o só para a conta ADMIN e só no CI (GITHUB_ENV); a E2E não lê o segredo gravado", () => {
  const seed = readFileSync("scripts/seed-test-data.mjs", "utf8");
  assert.match(seed, /from "\.\/seed-admin-totp\.mjs"/);
  assert.match(seed, /if \(idPorPapel\.ADMIN && process\.env\.GITHUB_ENV\) \{/);
  assert.match(seed, /garantirTotpDaAdminDeTeste\(\{[\s\S]{0,400}?userId: idPorPapel\.ADMIN,/);
  const wf = readFileSync(".github/workflows/e2e.yml", "utf8");
  const job = wf.slice(wf.indexOf("\n  e2e:"), wf.indexOf("\n  prova-ao-vivo:"));
  assert.doesNotMatch(job, /TESTES_ADMIN_TOTP_SEGREDO: \$\{\{ secrets\./, "o env do job não tapa o que o seed entrega");
});
