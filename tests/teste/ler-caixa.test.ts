/*
  E1282 — o leitor da caixa do laboratório (ORDEM-DUET 1590): uma rotina despachável à mão imprime no registo da corrida
  o envio mais recente da caixa simulada (o bucket privado lab-caixa do projeto de TESTES), com filtro opcional por
  destinatário e assunto. Só lê; só o projeto de testes; nenhum segredo impresso além do próprio conteúdo da caixa.
    C1  o mais recente primeiro (os nomes começam pela hora ISO); quantidade 1 por omissão;
    C2  filtro por destinatário (igual, sem maiúsculas) e por assunto (contém, sem maiúsculas);
    C3  sem nada que sirva: lista vazia (o CLI diz que não encontrou);
    C4  a quantidade fica entre 1 e 10;
    C5  uma falha do Storage rebenta a falar do lab-caixa (nunca "caixa vazia");
    C6  um ficheiro que não é JSON aparece em bruto (nada escondido);
    T1  a trava: só o banco de TESTE_SUPABASE_URL, nunca o de produção; sem as variáveis, não corre;
    W1  a rotina: só workflow_dispatch, contents: read, as entradas passam por env (nunca interpoladas no run),
        só segredos TESTE_*;
    CLI o CLI com o host de produção sai ≠ 0 sem ligar ao banco.
  Roda: node --test tests/teste/ler-caixa.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { lerCaixa, travaDoLeitor } from "../../scripts/teste/ler-caixa.mjs";

type Arquivo = { name: string; corpo: string };

function storageFalso(arquivos: Record<string, Arquivo[]>, falha?: { list?: string; download?: string }) {
  const pedidos: string[] = [];
  return {
    pedidos,
    from(bucket: string) {
      pedidos.push(`from ${bucket}`);
      return {
        async list(pasta: string, opcoes: { limit: number; offset: number; sortBy: { column: string; order: string } }) {
          pedidos.push(`list ${pasta} ${opcoes.offset}`);
          if (falha?.list) return { data: null, error: { message: falha.list } };
          const todos = [...(arquivos[pasta] ?? [])].sort((a, z) => (opcoes.sortBy.order === "desc" ? z.name.localeCompare(a.name) : a.name.localeCompare(z.name)));
          return { data: todos.slice(opcoes.offset, opcoes.offset + opcoes.limit).map((a) => ({ name: a.name })), error: null };
        },
        async download(caminho: string) {
          pedidos.push(`download ${caminho}`);
          if (falha?.download) return { data: null, error: { message: falha.download } };
          const [pasta, nome] = caminho.split("/");
          const a = (arquivos[pasta] ?? []).find((x) => x.name === nome);
          return a ? { data: new Blob([a.corpo]), error: null } : { data: null, error: { message: "not found" } };
        },
      };
    },
  };
}

const envio = (em: string, para: string, assunto: string, corpo = "Seu código: 123456") => ({
  name: `${em}-abcd1234.json`,
  corpo: JSON.stringify({ servico: "email", em, para, de: "Viva Nomads <nao-responda@vivanomads.com.br>", assunto, corpo }),
});

const CAIXA = {
  email: [
    envio("2026-12-01T10:00:00.000Z", "paulo.essencial@teste.vivanomads.test", "Seu código de acesso", "Seu código: 111111"),
    envio("2026-12-01T12:00:00.000Z", "ana.souza@teste.vivanomads.test", "Seu código de acesso", "Seu código: 222222"),
    envio("2026-12-01T11:00:00.000Z", "Paulo.Essencial@teste.vivanomads.test", "Contrato pronto para assinar", "Assine o contrato"),
  ],
};

test("C1 — o envio mais recente primeiro; quantidade 1 por omissão; só lê o bucket lab-caixa", async () => {
  const s = storageFalso(CAIXA);
  const r = await lerCaixa({ storage: s });
  assert.equal(r.length, 1);
  assert.equal(r[0].para, "ana.souza@teste.vivanomads.test");
  assert.equal(r[0].caminho, "email/2026-12-01T12:00:00.000Z-abcd1234.json");
  assert.match(String(r[0].corpo), /222222/);
  assert.ok(s.pedidos.filter((p) => p.startsWith("from ")).every((p) => p === "from lab-caixa"));
  assert.ok(!s.pedidos.some((p) => /^(upload|remove|update|move)/.test(p)), "só lê");
});

test("C2 — filtro por destinatário (igual, sem maiúsculas) e por assunto (contém, sem maiúsculas)", async () => {
  const s = storageFalso(CAIXA);
  const paulo = await lerCaixa({ storage: s, para: "PAULO.essencial@teste.vivanomads.test", quantidade: 5 });
  assert.deepEqual(paulo.map((e) => e.assunto), ["Contrato pronto para assinar", "Seu código de acesso"]);
  const codigo = await lerCaixa({ storage: s, para: "paulo.essencial@teste.vivanomads.test", assunto: "CÓDIGO" });
  assert.equal(codigo.length, 1);
  assert.match(String(codigo[0].corpo), /111111/);
  assert.deepEqual(await lerCaixa({ storage: s, para: "paulo" }), [], "destinatário é igual, não 'contém'");
});

test("C3 — sem nada que sirva: lista vazia", async () => {
  assert.deepEqual(await lerCaixa({ storage: storageFalso({}) }), []);
  assert.deepEqual(await lerCaixa({ storage: storageFalso(CAIXA), assunto: "não existe" }), []);
});

test("C4 — a quantidade fica entre 1 e 10 (o resto vira 1)", async () => {
  const muitos = { email: Array.from({ length: 15 }, (_, i) => envio(`2026-12-01T10:${String(i).padStart(2, "0")}:00.000Z`, "x@teste.vivanomads.test", "a")) };
  assert.equal((await lerCaixa({ storage: storageFalso(muitos), quantidade: 50 })).length, 10);
  for (const q of [0, -3, Number.NaN, "abc" as unknown as number]) assert.equal((await lerCaixa({ storage: storageFalso(muitos), quantidade: q })).length, 1, String(q));
  assert.equal((await lerCaixa({ storage: storageFalso(muitos), quantidade: "3" as unknown as number })).length, 3);
});

test("C5 — uma falha do Storage rebenta a falar do lab-caixa (nunca 'caixa vazia')", async () => {
  await assert.rejects(lerCaixa({ storage: storageFalso(CAIXA, { list: "permission denied" }) }), /lab-caixa.*permission denied/);
  await assert.rejects(lerCaixa({ storage: storageFalso(CAIXA, { download: "boom" }) }), /lab-caixa.*boom/);
});

test("C6 — um ficheiro que não é JSON aparece em bruto", async () => {
  const r = await lerCaixa({ storage: storageFalso({ email: [{ name: "2026-12-01T13:00:00.000Z-zz.json", corpo: "não é json" }] }) });
  assert.deepEqual(r, [{ caminho: "email/2026-12-01T13:00:00.000Z-zz.json", bruto: "não é json" }]);
});

test("T1 — a trava: só o banco de TESTE_SUPABASE_URL, nunca o de produção; sem as variáveis, não corre", () => {
  const certo = { TESTE_SUPABASE_URL: "https://teste123.supabase.co", PRODUCAO_SUPABASE_HOST: "prod456.supabase.co", TESTE_SUPABASE_SERVICE_ROLE_KEY: "k" };
  assert.deepEqual(travaDoLeitor(certo), []);
  assert.ok(travaDoLeitor({ ...certo, TESTE_SUPABASE_URL: "https://prod456.supabase.co" }).some((e) => /produção/.test(e)));
  assert.ok(travaDoLeitor({ ...certo, PRODUCAO_SUPABASE_HOST: "" }).some((e) => /PRODUCAO_SUPABASE_HOST/.test(e)));
  assert.ok(travaDoLeitor({ ...certo, TESTE_SUPABASE_URL: "" }).some((e) => /TESTE_SUPABASE_URL/.test(e)));
  assert.ok(travaDoLeitor({ ...certo, TESTE_SUPABASE_SERVICE_ROLE_KEY: "" }).some((e) => /TESTE_SUPABASE_SERVICE_ROLE_KEY/.test(e)));
});

test("W1 — a rotina: só à mão, só leitura do repositório, entradas por env, só segredos de TESTE", () => {
  const y = readFileSync(".github/workflows/ler-caixa-teste.yml", "utf8");
  assert.match(y, /on:\s*\n\s+workflow_dispatch:/);
  assert.doesNotMatch(y, /\b(schedule|push|pull_request|workflow_run):/);
  assert.match(y, /permissions:\s*\n\s+contents: read/);
  assert.match(y, /if: github\.repository == 'danielrodovalho228-ship-it\/Viva-Nomads-Oficial'/);
  const runs = [...y.matchAll(/^\s+run: (.+)$/gm)].map((m) => m[1]);
  assert.ok(runs.length >= 1);
  for (const r of runs) assert.doesNotMatch(r, /\$\{\{/, `run sem interpolação: ${r}`);
  for (const m of y.matchAll(/secrets\.([A-Z_]+)/g)) assert.match(m[1], /^TESTE_/, m[1]);
  assert.match(y, /LEITOR_PARA: \$\{\{ inputs\.para \}\}/);
  assert.match(y, /LEITOR_ASSUNTO: \$\{\{ inputs\.assunto \}\}/);
  assert.match(y, /LEITOR_QUANTIDADE: \$\{\{ inputs\.quantidade \}\}/);
  assert.match(y, /PRODUCAO_SUPABASE_HOST: \$\{\{ vars\.PRODUCAO_SUPABASE_HOST \}\}/);
});

test("CLI — com o host de produção, sai ≠ 0 e não chega a ligar ao banco", () => {
  const r = spawnSync(process.execPath, ["scripts/teste/ler-caixa.mjs"], {
    env: { PATH: process.env.PATH ?? "", TESTE_SUPABASE_URL: "https://prod456.supabase.co", PRODUCAO_SUPABASE_HOST: "prod456.supabase.co", TESTE_SUPABASE_SERVICE_ROLE_KEY: "k" } as unknown as NodeJS.ProcessEnv,
    encoding: "utf8",
    timeout: 20000,
  });
  assert.notEqual(r.status, 0);
  assert.match(r.stderr + r.stdout, /produção/);
});
