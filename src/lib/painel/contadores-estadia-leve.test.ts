/*
  Camada de dados, parte 2: "tem estadia ativa" no menu sem ler as locações inteiras.
  Os contadores do painel (layout em cada carga e rota de cada minuto) liam getMinhasLocacoes() — todos os contratos do
  morador com imóvel, blocos, pagamentos e acertos, mais as avaliações dele — só para saber se algum está "ativo".
  Medido no laboratório: 2 pedidos ao Supabase (um deles o mais pesado do menu) por leitura dos contadores.
  Agora é uma contagem (HEAD) dos contratos da conta como inquilina com status "ativo". O resultado é o mesmo:
  contratos.status é NOT NULL (default 'ativo'), por isso o `?? "ativo"` da vista nunca entrava; o mesmo cliente
  (sessão + RLS) e o mesmo filtro tenant_id; a falha vale "sem estadia", como antes (a leitura falhada dava []).
  Roda: node --test src/lib/painel/contadores-estadia-leve.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { estadiaAtivaDaContagem, lerEstadiaAtiva } from "./contadores.ts";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";

const ler = (p: string) => readFileSync(new URL(`../../../${p}`, import.meta.url), "utf8");

test("a contagem diz se há estadia ativa; falha ou contagem ausente = sem estadia (como a lista vazia de antes)", () => {
  assert.equal(estadiaAtivaDaContagem({ error: null, count: 1 }), true);
  assert.equal(estadiaAtivaDaContagem({ error: null, count: 3 }), true);
  assert.equal(estadiaAtivaDaContagem({ error: null, count: 0 }), false);
  assert.equal(estadiaAtivaDaContagem({ error: null, count: null }), false);
  assert.equal(estadiaAtivaDaContagem({ error: { message: "x" }, count: 5 }), false, "erro nunca vira estadia");
});

test("os contadores contam os contratos ativos da conta como inquilina (HEAD) e não leem as locações inteiras", () => {
  const f = fonteSemComentarios(ler("src/lib/painel/contadores-servidor.ts"));
  const corpo = f.slice(f.indexOf("export async function contadoresDoPainel("), f.indexOf("export async function contadoresIniciaisDoPainel("));
  assert.doesNotMatch(f, /\bgetMinhasLocacoes\b/, "as locações inteiras não entram no menu");
  assert.match(
    corpo,
    /supabase\.from\("contratos"\)\.select\("id", \{ count: "exact", head: true \}\)\.eq\("tenant_id", user\.id\)\.eq\("status", "ativo"\)/,
    "uma contagem, só os contratos da conta como inquilina, só os ativos",
  );
  assert.match(corpo, /lerEstadiaAtiva\(\(\) =>\s*supabase\.from\("contratos"\)/, "a contagem passa pela leitura que trata a falha");
  assert.match(corpo, /estadiaAtiva,\n/, "o campo vem da contagem");
  assert.doesNotMatch(corpo, /locacoes\.some/);
});

test("B5 (mordida da Pista 3): a leitura que falha (promessa rejeitada ou exceção) dá estadiaAtiva false", async () => {
  assert.equal(await lerEstadiaAtiva(() => Promise.reject(new Error("rede"))), false, "rejeição = sem estadia");
  assert.equal(
    await lerEstadiaAtiva(() => {
      throw new Error("cliente");
    }),
    false,
    "exceção ao montar a leitura = sem estadia",
  );
  assert.equal(await lerEstadiaAtiva(() => Promise.resolve({ error: { message: "rls" }, count: 4 })), false, "erro devolvido = sem estadia");
  assert.equal(await lerEstadiaAtiva(() => Promise.resolve({ error: null, count: 1 })), true);
  assert.equal(await lerEstadiaAtiva(() => Promise.resolve({ error: null, count: 0 })), false);
});

test("B7 (mordida da Pista 3): contratos.status é NOT NULL na definição da tabela (0026)", () => {
  const m = ler("supabase/migrations/0026_contrato_fracionado.sql");
  const ini = m.indexOf("create table if not exists contratos (");
  assert.ok(ini >= 0, "a definição de contratos está na 0026");
  const tabela = m.slice(ini, m.indexOf("\n);", ini));
  assert.match(tabela, /^\s*status text not null default 'ativo'$/m, "a coluna status de contratos, não a de outra tabela");
});

test("B7: nenhuma migração tira o NOT NULL de contratos.status", () => {
  const pasta = "supabase/migrations";
  const ficheiros = readdirSync(new URL(`../../../${pasta}`, import.meta.url)).filter((f) => f.endsWith(".sql"));
  assert.ok(ficheiros.length > 300, "a pasta das migrações foi lida");
  const tira = /alter\s+table\s+(?:if\s+exists\s+)?(?:only\s+)?(?:public\.)?contratos\s[^;]*alter\s+(?:column\s+)?status\s+drop\s+not\s+null/i;
  for (const f of ficheiros) assert.doesNotMatch(ler(`${pasta}/${f}`), tira, f);
});
