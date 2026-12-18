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
import { readFileSync } from "node:fs";
import { estadiaAtivaDaContagem } from "./contadores.ts";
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
  assert.match(corpo, /\.then\(estadiaAtivaDaContagem\)/);
  assert.match(corpo, /estadiaAtiva,\n/, "o campo vem da contagem");
  assert.doesNotMatch(corpo, /locacoes\.some/);
});

test("a schema garante a equivalência: contratos.status é NOT NULL", () => {
  const m = ler("supabase/migrations/0176_contratos_sem_sobreposicao.sql");
  assert.match(m, /status text not null/);
});
