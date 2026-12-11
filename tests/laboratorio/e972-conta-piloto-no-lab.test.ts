/*
  E972 (ORDEM-DUET-2165, decisão do Gerente: SIM): as specs da Conta passam a correr no laboratório com
  PAINEL_SESSAO_SERVIDOR=piloto, a configuração da produção. "Trava que não vê o caminho de produção não é trava": a
  t1666 ficou verde enquanto a Conta pintava o esqueleto em produção, porque o laboratório corre com a chave desligada.
  A chave é lida pelo servidor em tempo de execução (src/lib/flags.ts, ondaPainelSessaoServidor), não no build. Por isso
  um workflow próprio sobe o site com ela ligada, e o Playwright recebe a MESMA variável (o t1608 e o t1614 leem-na no
  processo do teste). As fatias do noturno continuam com a chave desligada, que é o caminho de rollback.
  Roda: node --test tests/laboratorio/e972-conta-piloto-no-lab.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";

const yml = readFileSync(".github/workflows/laboratorio-conta-piloto.yml", "utf8");
const lista = JSON.parse(readFileSync("tests/laboratorio/specs-conta-piloto.json", "utf8")) as { specs: string[] };
const versao = (JSON.parse(readFileSync("node_modules/@playwright/test/package.json", "utf8")) as { version: string }).version;

test("o workflow sobe o servidor com PAINEL_SESSAO_SERVIDOR=piloto (no env do job, antes do next start)", () => {
  assert.match(yml, /\n {6}PAINEL_SESSAO_SERVIDOR: piloto\n/);
  const iEnv = yml.indexOf("PAINEL_SESSAO_SERVIDOR: piloto");
  const iStart = yml.indexOf("npx next start -p 3123");
  assert.ok(iEnv > 0 && iStart > iEnv, "a chave está no env do job, que vale para o next start");
  // Nenhum passo desliga a chave no caminho do servidor.
  assert.doesNotMatch(yml, /PAINEL_SESSAO_SERVIDOR[=:]\s*["']?off/);
});

test("o Playwright, na imagem oficial, recebe a MESMA chave (o t1608/t1614 decidem por ela)", () => {
  assert.match(yml, /grep -E '\^\(NEXT_PUBLIC_\|LAB_\|TESTES_\|INTEGRACOES_\|SUPABASE_\|PLAYWRIGHT_\|PAINEL_SESSAO_SERVIDOR\|CI\$\)'/);
  assert.ok(yml.includes(`mcr.microsoft.com/playwright:v${versao}-noble`), "a imagem na mesma versão do @playwright/test");
  assert.doesNotMatch(yml, /playwright install/);
});

test("configuração de produção: nenhuma chave de produto NEXT_PUBLIC_* ligada só para o laboratório", () => {
  assert.doesNotMatch(yml, /NEXT_PUBLIC_[A-Z0-9_]+_ATIVA|NEXT_PUBLIC_MATRICULA_OBRIGATORIA|NEXT_PUBLIC_PRE_ACEITACAO/);
});

test("corre exatamente a lista das specs da Conta, sem passar vazio", () => {
  assert.match(yml, /tests\/laboratorio\/specs-conta-piloto\.json/);
  assert.doesNotMatch(yml, /--pass-with-no-tests/);
  assert.ok(lista.specs.length >= 20, "a lista não encolhe sem decisão");
  for (const s of lista.specs) assert.ok(existsSync(`tests/e2e/specs/${s}`), `spec inexistente: ${s}`);
  // A t1666 (o espelho do E972) e a t1608 (a onda do piloto) estão na lista.
  assert.ok(lista.specs.some((s) => s.startsWith("t1666-")));
  assert.ok(lista.specs.some((s) => s.startsWith("t1608-")));
});

test("corre toda noite e no disparo manual, e falha vermelho se algum teste falhar", () => {
  assert.match(yml, /\n {2}schedule:\n {4}- cron: "[0-9]+ [0-9]+ \* \* \*"/);
  assert.match(yml, /\n {2}workflow_dispatch:/);
  assert.match(yml, /--fail-on-flaky-tests/);
});

test("ORDEM-DUET-2344: cria a massa da varredura antes das specs (a t1617/t1618 com DONO17 e INQUILINA não saltam à noite)", () => {
  const iSeed = yml.indexOf("node scripts/lab/seed-lab.mjs");
  const iMassa = yml.indexOf("node scripts/lab/massa-varredura.mjs");
  const iSpecs = yml.indexOf('npx playwright test "${SPECS[@]}"');
  assert.ok(iMassa > 0, "o passo da massa da varredura existe (é ele que grava TESTES_VARREDURA_* no GITHUB_ENV)");
  assert.ok(iSeed > 0 && iMassa > iSeed && iSpecs > iMassa, "a massa vem depois das personas e antes das specs");
  // A massa só chega ao Playwright se o -e do docker deixar passar TESTES_*.
  assert.match(yml, /grep -E '\^\(NEXT_PUBLIC_\|LAB_\|TESTES_\|/);
  // As duas specs que usam a massa estão na lista.
  assert.ok(lista.specs.some((s) => s.startsWith("t1617-")));
  assert.ok(lista.specs.some((s) => s.startsWith("t1618-")));
});
