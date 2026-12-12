/*
  E1418 F3 — LIGAÇÃO: as regras puras chegam às telas, à ação, ao cron e ao banco.
  Roda: node --test --experimental-strip-types src/lib/pedidos/e1418-f3-ligacao.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";

const raiz = new URL("../../../", import.meta.url);
const ler = (p: string) => readFileSync(new URL(p, raiz), "utf8");

test("F3-1 migração 0409: tabela fechada (RLS, sem acesso de anon/authenticated), aplicar idempotente e rollback", () => {
  const m = ler("supabase/migrations/0409_interessados_cidade_e1418.sql");
  assert.match(m, /create table if not exists public\.interessados_cidade/);
  assert.match(m, /enable row level security/);
  assert.match(
    m,
    /revoke all on public\.interessados_cidade from public, anon, authenticated/,
  );
  assert.doesNotMatch(
    m,
    /grant [a-z, ]+ on public\.interessados_cidade to (anon|authenticated)/,
  );
  const a = ler("supabase/producao/aplicar-0409.sql");
  assert.match(a, /^begin;/m);
  assert.match(a, /^commit;/m);
  assert.match(a, /'20261212000409',\s*'0409_interessados_cidade_e1418'/);
  assert.ok(
    existsSync(new URL("supabase/producao/rollback/0409_rollback.sql", raiz)),
  );
});

test("F3-2 a ação de entrar na lista: valida pela regra pura, usa o limitador e não diz se o e-mail já estava", () => {
  const s = ler("src/lib/data/interessados-actions.ts");
  assert.match(s, /^"use server";/);
  assert.match(s, /validarInteresse\(/);
  assert.match(s, /dentroDoLimite\(/);
  assert.match(s, /ignoreDuplicates:\s*true/);
  assert.match(s, /TEXTO_LISTA_DENTRO/);
  // Sair: confere a assinatura antes de apagar.
  assert.match(s, /conferirSaidaInteressado\([\s\S]*?\.delete\(\)/);
});

test("F3-3 o aviso sai no cron diário de sempre, com a saída de um clique, e o e-mail é apagado depois", () => {
  const cron = ler("src/app/api/cron/resumo-pedidos/route.ts");
  assert.match(cron, /avisarInteressadosDasCidades\(/);
  const s = ler("src/lib/data/interessados-servidor.ts");
  assert.match(s, /interessadosParaAvisar\(/);
  assert.match(s, /descadastroUmCliqueUrl/);
  assert.match(
    s,
    /sendEmail\([\s\S]*?\.from\("interessados_cidade"\)\s*\.delete\(\)/,
  );
  const rota = ler("src/app/api/interessados/sair/route.ts");
  assert.match(rota, /export async function POST/);
  assert.match(rota, /export async function GET/);
});

test("F3-4 a cidade sem anúncios: lista de interessados com o estado e 'Publicar o pedido mesmo assim'", () => {
  const p = ler("src/app/(public)/cidades/[cidade]/page.tsx");
  assert.match(p, /<ListaDeInteressados\s+cidade=\{nome\}\s+ufs=\{ufs\}/);
  assert.match(p, /Publicar o pedido mesmo assim/);
  const c = ler("src/components/pedidos/lista-de-interessados.tsx");
  assert.match(c, /entrarNaListaDeInteressados\(/);
  assert.match(c, /TEXTO_LISTA_PARA_ISTO/);
  // Homónimas: o estado é escolhido pela pessoa, nunca adivinhado.
  assert.match(c, /ufs\.length > 1/);
  assert.match(c, /data-testid="interessados-uf"/);
});

test("F3-5 o mural do dono: motivos só partilhados (servidor), cidade com estado, sem contactos", () => {
  const a = ler("src/lib/data/pedidos-actions.ts");
  assert.match(
    a,
    /select\("id, inquilino_id, motivos, motivos_partilhados, saude_autorizada_em"\)/,
  );
  assert.match(
    a,
    /motivosDe\.set\(r\.id,\s*motivosParaOsDonos\(\{[\s\S]*?partilhar: r\.motivos_partilhados === true,\s*saudeAutorizada: !!r\.saude_autorizada_em/,
  );
  assert.match(a, /motivos_partilhados: motivosDe\.get\(id\) \?\? \[\]/);
  const c = ler(
    "src/app/(dashboard)/dashboard/pedidos-cidade/pedidos-dono-client.tsx",
  );
  assert.match(c, /textoMotivosParaDono\(p\.motivos_partilhados\)/);
  assert.match(c, /testid="pedido-motivos"/);
  assert.match(c, /cidadeComUf\(p\.cidade, p\.uf\)/);
  assert.match(c, /data-testid="pedido-sem-contatos"/);
});

test("F3-6 o inventário de dados pessoais conhece a lista de interessados", () => {
  assert.match(ler("src/config/retencao.ts"), /"public\.interessados_cidade"/);
});
