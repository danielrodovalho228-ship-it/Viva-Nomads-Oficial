/*
  ORDEM-DUET-2018 — as cercas do seed da base de TESTE da E2E da prévia (PR 4421), pedidas pelo coordenador.
   • G1–G4: a semente PÁRA se o endereço for o de produção (a guarda de anfitrião da casa, scripts/teste/guarda-anfitriao.mjs,
     contra PRODUCAO_SUPABASE_HOST; sem essa variável, também pára). G2/G3 correm o seed DE VERDADE, num processo filho com a
     rede cortada: se a guarda falhar, o filho rebenta ao tocar na rede, não chega a nenhuma base.
   • C1–C3: zerar a cota de fotos (300/24h, src/app/api/upload/foto/route.ts) só aceita a lista FECHADA das contas de teste
     (hoje, só a de proprietário de teste, a única que sobe fotos na suíte). Regra do coordenador: se a cota voltar a
     esgotar, cada corrida passa a ter a sua própria conta de teste; o limite nunca sobe.
   • S1: o segredo do 2º fator nunca fica registado — nem no log (só a máscara), nem em artefacto, nem no repositório.
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { join } from "node:path";
import { recusaDaBaseDeProducao, PAPEIS_DA_COTA_DE_FOTOS, zerarCotaDeFotosDaContaDeTeste } from "../../../scripts/seed-guardas.mjs";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";

const PROD = "prodrefabcdefghijklm.supabase.co";
const TESTE = "https://testerefabcdefghijk.supabase.co";

test("G1 a recusa da base de produção: o mesmo projeto em qualquer forma, o domínio do site, e sem a variável de produção", () => {
  const env = { PRODUCAO_SUPABASE_HOST: PROD } as unknown as NodeJS.ProcessEnv;
  for (const url of [`https://${PROD}`, `https://${PROD.toUpperCase()}/`, `https://${PROD}:443/rest/v1`, `https://db.${PROD}`, "https://api.vivanomads.com.br"])
    assert.match(recusaDaBaseDeProducao(url, env) ?? "", /produção/, url);
  assert.equal(recusaDaBaseDeProducao(TESTE, env), null, "a base de teste passa");
  assert.match(recusaDaBaseDeProducao(TESTE, {} as unknown as NodeJS.ProcessEnv) ?? "", /PRODUCAO_SUPABASE_HOST/, "sem o host de produção para comparar, não corre");
  assert.match(recusaDaBaseDeProducao(TESTE, { PRODUCAO_SUPABASE_HOST: "  " } as unknown as NodeJS.ProcessEnv) ?? "", /PRODUCAO_SUPABASE_HOST/);
  assert.match(recusaDaBaseDeProducao("", env) ?? "", /inválid/);
});

/** Corre o seed de verdade, com a rede cortada (qualquer fetch rebenta com REDE-PROIBIDA). */
function correrSeed(extra: Record<string, string | undefined>) {
  const env: Record<string, string> = { PATH: process.env.PATH ?? "" };
  const base = {
    NEXT_PUBLIC_SUPABASE_URL: `https://${PROD}`,
    SUPABASE_SERVICE_ROLE_KEY: "chave-falsa",
    PRODUCAO_SUPABASE_HOST: PROD,
    TESTES_INQUILINO_EMAIL: "i@t", TESTES_INQUILINO_SENHA: "x", TESTES_PROPRIETARIO_EMAIL: "p@t", TESTES_PROPRIETARIO_SENHA: "x",
    TESTES_ADMIN_EMAIL: "a@t", TESTES_ADMIN_SENHA: "x", GITHUB_ENV: "/dev/null",
    ...extra,
  };
  for (const [k, v] of Object.entries(base)) if (v !== undefined) env[k] = v;
  const corte = "data:text/javascript,globalThis.fetch=()=>{throw new Error('REDE-PROIBIDA')}";
  return spawnSync(process.execPath, ["--import", corte, "scripts/seed-test-data.mjs"], { env: env as unknown as NodeJS.ProcessEnv, encoding: "utf8", timeout: 30_000 });
}

test("G2 o seed PÁRA antes de tocar na rede quando o endereço é o de produção (em várias formas)", () => {
  for (const url of [`https://${PROD}`, `https://${PROD}/`, `https://db.${PROD}`]) {
    const r = correrSeed({ NEXT_PUBLIC_SUPABASE_URL: url });
    assert.equal(r.status, 1, `${url}: ${r.stderr}`);
    assert.match(r.stderr, /Recusando/, url);
    assert.doesNotMatch(r.stdout + r.stderr, /REDE-PROIBIDA|✓/, `${url}: chegou a tocar na rede ou a semear`);
  }
});

test("G3 o seed PÁRA sem PRODUCAO_SUPABASE_HOST (sem com que comparar, não corre) — e na base de teste segue até à rede", () => {
  const r = correrSeed({ NEXT_PUBLIC_SUPABASE_URL: TESTE, PRODUCAO_SUPABASE_HOST: undefined });
  assert.equal(r.status, 1);
  assert.match(r.stderr, /Recusando.*PRODUCAO_SUPABASE_HOST/);
  assert.doesNotMatch(r.stdout + r.stderr, /REDE-PROIBIDA/);
  // Controlo: com a base de teste e a variável de produção, a guarda deixa passar e o seed só pára na rede cortada.
  const ok = correrSeed({ NEXT_PUBLIC_SUPABASE_URL: TESTE });
  assert.doesNotMatch(ok.stderr, /Recusando/);
  assert.match(ok.stdout + ok.stderr, /REDE-PROIBIDA/);
});

test("G4 a E2E da prévia dá ao passo do seed o host de produção (variável do repositório) para a guarda comparar", () => {
  const wf = readFileSync(".github/workflows/e2e.yml", "utf8");
  const passo = wf.slice(wf.indexOf("- name: Semear dados de teste"), wf.indexOf("- name:", wf.indexOf("- name: Semear dados de teste") + 10));
  assert.match(passo, /PRODUCAO_SUPABASE_HOST: \$\{\{ vars\.PRODUCAO_SUPABASE_HOST \}\}/);
  assert.match(passo, /run: npm run seed:teste/);
});

/** Administrador falso que regista o que se apaga. */
function adminFalso() {
  const ops: string[] = [];
  const admin = { from: (t: string) => ({ delete: () => ({ eq: async (c: string, v: string) => (ops.push(`${t}:${c}=${v}`), { error: null }) }) }) };
  return { admin, ops };
}
const IDS = { INQUILINO: "U-INQ", INQUILINO2: "U-INQ2", PROPRIETARIO: "U-PROP", ADMIN: "U-ADM" };

test("C1 a lista fechada das contas da cota de fotos é exatamente [PROPRIETARIO], congelada", () => {
  assert.deepEqual([...PAPEIS_DA_COTA_DE_FOTOS], ["PROPRIETARIO"]);
  assert.ok(Object.isFrozen(PAPEIS_DA_COTA_DE_FOTOS));
});

test("C2 zerar a cota recusa toda conta fora da lista, sem apagar nada; na conta da lista apaga só a chave dela", async () => {
  for (const papel of ["INQUILINO", "INQUILINO2", "ADMIN", "", "proprietario", "PROPRIETARIO "]) {
    const f = adminFalso();
    await assert.rejects(zerarCotaDeFotosDaContaDeTeste(f.admin, papel, IDS), /lista fechada/, papel);
    assert.deepEqual(f.ops, [], `${papel}: nada se apaga`);
  }
  const semId = adminFalso();
  await assert.rejects(zerarCotaDeFotosDaContaDeTeste(semId.admin, "PROPRIETARIO", { ...IDS, PROPRIETARIO: "" }), /conta de teste/);
  assert.deepEqual(semId.ops, []);
  const f = adminFalso();
  await zerarCotaDeFotosDaContaDeTeste(f.admin, "PROPRIETARIO", IDS);
  assert.deepEqual(f.ops, ["limites_uso:chave=foto-upload:U-PROP"]);
});

test("C3 (estática) um só sítio apaga contadores, só com a chave da conta validada; o seed chama-o só para PROPRIETARIO", () => {
  const g = fonteSemComentarios(readFileSync("scripts/seed-guardas.mjs", "utf8"));
  assert.equal([...g.matchAll(/limites_uso/g)].length, 1, "uma só tabela de contadores tocada, uma vez");
  assert.equal([...g.matchAll(/\.delete\(\)/g)].length, 1);
  const corpo = g.slice(g.indexOf("export async function zerarCotaDeFotosDaContaDeTeste"));
  assert.ok(corpo.indexOf("PAPEIS_DA_COTA_DE_FOTOS.includes(papel)") > 0 && corpo.indexOf("PAPEIS_DA_COTA_DE_FOTOS.includes(papel)") < corpo.indexOf(".delete()"), "a lista é conferida antes de apagar");
  assert.match(corpo, /\.eq\("chave", `foto-upload:\$\{userId\}`\)/);
  assert.match(g, /export const PAPEIS_DA_COTA_DE_FOTOS = Object\.freeze\(\["PROPRIETARIO"\]\);/);
  const seed = fonteSemComentarios(readFileSync("scripts/seed-test-data.mjs", "utf8"));
  const chamadas = [...seed.matchAll(/zerarCotaDeFotosDaContaDeTeste\(([^)]*)\)/g)].map((m) => m[1]);
  assert.deepEqual(chamadas, ['admin, "PROPRIETARIO", idPorPapel']);
  assert.doesNotMatch(seed, /limites_uso/, "o seed não toca nos contadores por fora da função");
});

test("S1 o segredo do 2º fator nunca é registado: só a máscara no log, nada em artefacto, nada no repositório", () => {
  // O seed: o segredo só sai como ::add-mask:: e para o GITHUB_ENV (A3); nenhum outro console nem ficheiro.
  const totp = fonteSemComentarios(readFileSync("scripts/seed-admin-totp.mjs", "utf8"));
  assert.deepEqual([...totp.matchAll(/escrever\(([^)]*)\)/g)].map((m) => m[1]), ["`::add-mask::${segredo}`"]);
  // O único console é o escritor por omissão do entregarSegredoASuite, que só recebe a máscara (acima).
  assert.equal([...totp.matchAll(/console\./g)].length, 1);
  assert.match(totp, /escrever = \(l\) => console\.log\(l\)/);
  assert.doesNotMatch(totp, /writeFileSync|process\.stdout/);
  assert.equal([...totp.matchAll(/appendFileSync\(/g)].length, 1);
  const seed = fonteSemComentarios(readFileSync("scripts/seed-test-data.mjs", "utf8"));
  assert.doesNotMatch(seed, /console\.[a-z]+\((?:segredo\b|[^)]*\$\{segredo\b|[^)]*,\s*segredo\b)/, "o seed nunca passa a variável do segredo a um console");
  // A suíte: quem lê o segredo não o imprime, não o anexa e não o anota.
  const dir = "tests/e2e";
  const arquivos = [join(dir, "fixtures/auth.ts"), ...readdirSync(join(dir, "specs")).map((f) => join(dir, "specs", f))].filter((f) => f.endsWith(".ts"));
  for (const f of arquivos) {
    const src = fonteSemComentarios(readFileSync(f, "utf8"));
    if (!/TESTES_ADMIN_TOTP_SEGREDO/.test(src)) continue;
    for (const linha of src.split("\n"))
      if (/console\.|\.attach\(|annotations|test\.info\(\)/.test(linha)) assert.doesNotMatch(linha, /SEGREDO|segredo/, `${f}: ${linha.trim()}`);
  }
  // O workflow: nenhum eco do segredo, nenhum artefacto do ambiente do job, nenhum segredo gravado a alimentá-lo.
  const wf = readFileSync(".github/workflows/e2e.yml", "utf8");
  assert.doesNotMatch(wf, /echo[^\n]*TESTES_ADMIN_TOTP_SEGREDO|printenv|\benv\s*>|cat "?\$GITHUB_ENV/);
  // Cada artefacto sobe só o que está no seu bloco (path de uma linha ou de várias): nunca o ambiente nem a pasta temporária do job.
  const blocos = wf.split(/\n(?=\s*- (?:name|uses):)/).filter((b) => /uses: actions\/upload-artifact/.test(b));
  assert.ok(blocos.length >= 1, "há artefactos a vigiar");
  for (const b of blocos) assert.doesNotMatch(b, /GITHUB_ENV|runner\.temp|RUNNER_TEMP|\.env\b/, b);
  assert.doesNotMatch(wf, /secrets\.TESTES_ADMIN_TOTP_SEGREDO/);
  // O docker da suíte recebe as variáveis só pelo NOME (-e NOME), nunca o valor na linha de comando.
  assert.match(wf, /\$\(env \| cut -d= -f1 \| grep -E '\^\(NEXT_PUBLIC_\|LAB_\|TESTES_/);
});
