/**
 * O E2E da prévia só corre para a prévia verdadeira (18/12).
 *
 * Na main 3c7f5a76a, o backup noturno (`backup-noturno.yml`, com `environment: backup-producao`) fechou o seu deploy
 * com sucesso. O alvo desse deploy é a página do próprio job no GitHub Actions. O `e2e.yml` aceitava qualquer
 * `deployment_status` com sucesso fora de Production, por isso o "E2E da prévia" correu contra essa página e acabou
 * vermelho com "Bypass NAO passou (com header=404)" e 0 testes (job 155150078588).
 *
 * Este teste lê a condição `if:` do job `e2e` tal como está no yml e avalia-a contra os eventos reais desse dia
 * (os mesmos campos que o GitHub manda). Não é uma cópia da regra: se o yml mudar, o teste avalia o yml novo.
 *
 * Roda: node --test --experimental-strip-types src/lib/ci/e2e-so-previa-vercel.test.ts
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const yml = readFileSync(".github/workflows/e2e.yml", "utf8");

/** O texto da condição `if: >-` de um job (as linhas indentadas a 6 espaços logo abaixo). */
function condicaoDoJob(nome: string): string {
  const inicio = yml.indexOf(`\n  ${nome}:\n`);
  assert.ok(inicio >= 0, `job ${nome} existe`);
  const m = yml.slice(inicio).match(/\n {4}if: >-\n((?: {6}.*\n)+)/);
  assert.ok(m, `job ${nome} tem if: >-`);
  return m[1].split("\n").map((l) => l.trim()).join(" ").trim();
}

/**
 * Avaliador mínimo das expressões do GitHub Actions usadas nestes `if:`: `||`, `&&`, `==`, `!=`, parênteses,
 * literais entre aspas simples e caminhos com pontos (`github.event.deployment.creator.login`). Um caminho que não
 * existe vale '' (null no GitHub, que compara igual a '' com ==). As comparações de texto ignoram maiúsculas, como no GitHub.
 */
function avaliar(expr: string, ctx: Record<string, unknown>): boolean {
  const fichas = expr.match(/'[^']*'|\|\||&&|==|!=|\(|\)|[A-Za-z_][\w.\-\[\]]*/g) ?? [];
  let i = 0;
  const ver = () => fichas[i];
  const comer = (f?: string) => {
    const t = fichas[i++];
    if (f && t !== f) throw new Error(`esperava ${f}, veio ${t}`);
    return t;
  };
  const valor = (t: string): unknown => {
    if (t.startsWith("'")) return t.slice(1, -1);
    return t.split(".").reduce<unknown>((o, k) => (o && typeof o === "object" ? (o as Record<string, unknown>)[k] : undefined), ctx) ?? "";
  };
  const norm = (v: unknown) => String(v).toLowerCase();
  const primario = (): unknown => {
    if (ver() === "(") {
      comer("(");
      const v = ou();
      comer(")");
      return v;
    }
    const a = valor(comer());
    if (ver() === "==" || ver() === "!=") {
      const op = comer();
      const b = valor(comer());
      return op === "==" ? norm(a) === norm(b) : norm(a) !== norm(b);
    }
    return a;
  };
  const e = (): boolean => {
    let v = Boolean(primario());
    while (ver() === "&&") {
      comer();
      v = Boolean(primario()) && v;
    }
    return v;
  };
  const ou = (): boolean => {
    let v = e();
    while (ver() === "||") {
      comer();
      v = e() || v;
    }
    return v;
  };
  const r = ou();
  assert.equal(i, fichas.length, `a expressão foi lida inteira: ${expr}`);
  return r;
}

/** Um evento deployment_status como o GitHub o manda (só os campos que a condição lê). */
const deploy = (environment: string, creator: string, target_url: string) => ({
  github: {
    event_name: "deployment_status",
    event: {
      deployment: { environment, creator: { login: creator } },
      deployment_status: { state: "success", environment, target_url },
    },
  },
});

// Os eventos reais de 18/12 (API: deployments 8663338011, 8663395892 e 8663395702, e os Preview da Vercel).
const BACKUP = deploy("backup-producao", "danielrodovalho228-ship-it", "https://github.com/danielrodovalho228-ship-it/Viva-Nomads-Oficial/actions/runs/50299124200/job/155148363510");
const PREVIA_TESTE = deploy("teste", "vercel[bot]", "https://viva-nomads-oficial-1xvr4qf1m-daniels-projects-386afd6c.vercel.app");
const PREVIA = deploy("Preview", "vercel[bot]", "https://viva-nomads-oficial-abc-daniels-projects-386afd6c.vercel.app");
const PRODUCAO = deploy("Production", "vercel[bot]", "https://viva-nomads-oficial-95vchosdu-daniels-projects-386afd6c.vercel.app");

const e2e = condicaoDoJob("e2e");

test("o deploy do backup noturno (backup-producao) já não dispara o E2E da prévia", () => {
  assert.equal(avaliar(e2e, BACKUP), false);
});

test("um deploy fora da Vercel não dispara, mesmo com outro nome de ambiente", () => {
  assert.equal(avaliar(e2e, deploy("drill", "danielrodovalho228-ship-it", "https://github.com/x")), false);
  assert.equal(avaliar(e2e, deploy("Preview", "github-actions[bot]", "https://github.com/x")), false);
});

test("o backup-producao fica de fora mesmo que um dia o deploy venha da Vercel", () => {
  assert.equal(avaliar(e2e, deploy("backup-producao", "vercel[bot]", "https://x.vercel.app")), false);
});

test("a prévia verdadeira da Vercel continua a disparar (ambientes 'Preview' e 'teste')", () => {
  assert.equal(avaliar(e2e, PREVIA), true);
  assert.equal(avaliar(e2e, PREVIA_TESTE), true);
});

test("produção continua fora do E2E da prévia e um deploy sem sucesso não dispara", () => {
  assert.equal(avaliar(e2e, PRODUCAO), false);
  const falhou = deploy("Preview", "vercel[bot]", "https://x.vercel.app");
  falhou.github.event.deployment_status.state = "failure";
  assert.equal(avaliar(e2e, falhou), false);
});

test("o dispatch manual sem itens continua a correr; com itens vai para a prova ao vivo", () => {
  assert.equal(avaliar(e2e, { github: { event_name: "workflow_dispatch", event: { inputs: { itens: "" } } } }), true);
  assert.equal(avaliar(e2e, { github: { event_name: "workflow_dispatch", event: { inputs: { itens: "E899" } } } }), false);
});

test("a prova ao vivo de produção não mudou: o deploy de Production continua a dispará-la", () => {
  assert.equal(avaliar(condicaoDoJob("prova-ao-vivo"), PRODUCAO), true);
});
