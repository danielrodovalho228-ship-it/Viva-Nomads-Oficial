/*
  E1418 F2 — a ligação da vida do pedido: "Pedido no ar" (modelo de avisos E1415), "O meu pedido" pelas fases (ativo, sem
  resposta, pausado, expirado), "Os meus pedidos" com o limite de 2 (o pausado conta 7 dias), o limite único no servidor
  (publicar, reativar, renovar), o "Pedir de novo" com os mesmos dados e a migração 0410.
  Roda: node --test --experimental-strip-types src/lib/pedidos/e1418-f2-ligacao.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";

const ler = (p: string) => readFileSync(new URL(`../../../${p}`, import.meta.url), "utf8");
const trecho = (src: string, de: string, ate: string) => {
  const i = src.indexOf(de);
  assert.ok(i >= 0, de);
  const j = src.indexOf(ate, i + de.length);
  return src.slice(i, j < 0 ? undefined : j);
};
const FORM = "src/app/(public)/pedidos/novo/page.tsx";
const ACOES = "src/lib/data/pedidos-actions.ts";

test("F2-1: 'Pedido no ar' — resumo, estado no mural, avisos E1415 só quando chega aos donos, e as duas portas", () => {
  const f = ler(FORM);
  const bloco = trecho(f, "if (resultado) {", "if (fonteId && leituraFalhou)");
  assert.match(bloco, />\n\s+Pedido no ar\n\s+<\/h2>/);
  assert.match(bloco, /Ativo · no mural dos proprietários/);
  assert.match(bloco, /\{resultado\.chegaAosDonos && \(\n\s+<p [^>]*data-testid="pedido-no-ar-avisos">\n\s+\{TEXTO_AVISOS_PUBLICADO\}/);
  assert.match(bloco, /\{TEXTO_O_QUE_ACONTECE\}/);
  assert.match(bloco, /router\.push\(resultado\.id \? `\/dashboard\/pedidos\/\$\{resultado\.id\}` : "\/dashboard\/pedidos"\)/);
  assert.match(bloco, /Procurar casas enquanto espera/);
  assert.match(f, /id: res\.id \?\? null,/);
});

test("F2-2: o limite único — publicar, reativar e renovar passam por temVagaDePedido (o pausado conta 7 dias)", () => {
  const a = ler(ACOES);
  const vaga = trecho(a, "async function temVagaDePedido(", "\n}\n");
  assert.match(vaga, /\.eq\("inquilino_id", userId\)\.in\("status", \["ativo", "pausado"\]\)/);
  assert.match(vaga, /if \(error\) return null;/);
  assert.match(vaga, /\.filter\(\(p\) => p\.id !== exceto\)/);
  assert.match(vaga, /pausadoEm: p\.pausado_em/);
  const criar = trecho(a, "export async function criarPedido(", "\n}\n");
  // Pista 3 (A6/A2): a chamada TEM de existir (indexOf -1 passava o "antes de") e vem antes de gravar.
  const antesDe = (t: string, chamada: string, gravar: string) => {
    const i = t.indexOf(chamada);
    assert.ok(i >= 0, `falta: ${chamada}`);
    assert.ok(t.indexOf(gravar) > i, `${chamada} tem de vir antes de ${gravar}`);
  };
  antesDe(criar, "const vaga = await temVagaDePedido(supabase, user.id);", '.from("pedidos_moradia")\n    .insert(');
  assert.match(criar, /if \(!vaga\) return \{ ok: false, error: TEXTO_LIMITE_CHEIO \};/);
  const pausar = trecho(a, "export async function pausarPedido(", "\n}\n");
  assert.match(pausar, /if \(!pausar\) \{[\s\S]*const vaga = await temVagaDePedido\(supabase, user\.id, pedidoId\);[\s\S]*if \(!vaga\) return \{ ok: false, error: TEXTO_LIMITE_CHEIO \};/);
  const renovar = trecho(a, "export async function renovarPedido(", "\n}\n");
  antesDe(renovar, "const vaga = await temVagaDePedido(supabase, user.id, pedidoId);", ".update({ renovado_em");
  antesDe(renovar, "if (!vaga) return { ok: false, error: TEXTO_LIMITE_CHEIO };", ".update({ renovado_em");
  antesDe(pausar, "const vaga = await temVagaDePedido(supabase, user.id, pedidoId);", "return setPedidoStatus(");
});

test("F2-3: 'O meu pedido' — só a dona (getMeuPedido), a fase pelas respostas, o travão só sem resposta", () => {
  const a = ler(ACOES);
  const v = trecho(a, "export async function vidaDoPedido(", "\n}\n");
  assert.match(v, /const pedido = await getMeuPedido\(pedidoId\);\n\s+if \(!pedido\) return null;/);
  assert.match(v, /\.from\("respostas_pedido"\)\.select\("id", \{ count: "exact", head: true \}\)\.eq\("pedido_id", pedidoId\)/);
  assert.match(v, /if \(fase === "sem_resposta"\) \{/);
  assert.match(v, /\.eq\("status", "active"\)\.eq\("city", String\(pedido\.cidade\)\)/);
  const pagina = ler("src/app/(dashboard)/dashboard/pedidos/[id]/page.tsx");
  assert.match(pagina, /if \(!vida\) notFound\(\);/);
  const cli = ler("src/app/(dashboard)/dashboard/pedidos/[id]/meu-pedido-client.tsx");
  assert.match(cli, /fase === "sem_resposta"\s+\? "Ainda sem respostas"\s+: fase === "expirado"\s+\? "Este pedido expirou"\s+: "O meu pedido"/);
  assert.match(cli, /href=\{`\/dashboard\/pedidos\/novo\?de=\$\{id\}&rever=1`\}/);
  assert.match(cli, /href=\{`\/dashboard\/pedidos\/novo\?de=\$\{id\}`\}/);
  assert.match(cli, /onClick=\{\(\) =>\s+void rodar\(\(\) => excluirPedido\(id\), "\/dashboard\/pedidos"\)\s+\}/);
  // Pista 3 (A7): a mediana sai da função pura, sobre os preços das casas ativas da cidade.
  assert.match(a, /const mediana = medianaDoAluguel\(\(\(casas \?\? \[\]\) as \{ monthly_price: number \| null \}\[\]\)\.map\(\(c\) => Number\(c\.monthly_price\)\)\);/);
});

test("F2-4: 'Pedir de novo' — ?de= lê um pedido meu e publica um NOVO (criarPedido); a edição continua só com ?editar=", () => {
  const f = ler(FORM);
  assert.match(f, /const deId = editarId \? null : sp\.get\("de"\);\n\s+const fonteId = editarId \?\? deId;/);
  assert.match(f, /useState\(editarId \? 1 : deId \? \(sp\.get\("rever"\) === "1" \? PASSO_REVER : 1\) : PASSO_COMECO\)/);
  assert.match(f, /getMeuPedido\(fonteId\)/);
  assert.match(f, /if \(editarId\) \{\n\s+const r = await semQuedaDeRede\(editarPedido\(editarId, dados\)\);/);
});

test("F2-5: 'Os meus pedidos' — o limite dito, a porta do novo fecha cheia, e 'Abrir este pedido' em cada cartão", () => {
  const c = ler("src/app/(dashboard)/dashboard/pedidos/pedidos-client.tsx");
  assert.match(c, /\{temVaga \? TEXTO_LIMITE : TEXTO_LIMITE_CHEIO\}/);
  assert.match(c, /visiveis\.length > 0 && temVaga \? \(/);
  assert.match(c, /href=\{`\/dashboard\/pedidos\/\$\{p\.id\}`\}[^>]*data-testid="pedido-abrir"/);
  assert.match(c, /id=\{`pedido-\$\{p\.id\}`\}/);
});

test("F2-6: a migração 0410 — pausado_em carimbado pelo banco; aplicar idempotente e registado; rollback", () => {
  const m = ler("supabase/migrations/0410_pausa_do_pedido_e1418.sql");
  // Mapa de colisões (Gerente, 12/12): o 0408 é da V3 da Code 2 (#4633); esta migração passou a 0410.
  assert.equal(existsSync(new URL("../../../supabase/migrations/0408_pausa_do_pedido_e1418.sql", import.meta.url)), false);
  // Asserção alterada (E1418, junção com a main, 17/12): o aplicar-0408 da V3 (#4633) já está na main; o que se guarda é que
  // não é esta migração (não toca em pausado_em).
  assert.doesNotMatch(ler("supabase/producao/aplicar-0408.sql"), /pausado_em/);
  assert.match(m, /add column if not exists pausado_em timestamptz;/);
  // Carimba ao trocar de estado; sem troca, fica a data do banco (Pista 3: o cliente não edita pausado_em).
  assert.match(m, /if tg_op = 'INSERT' or new\.status is distinct from old\.status then\n\s+new\.pausado_em := case when new\.status = 'pausado' then now\(\) else null end;\n\s+else\n(\s+--.*\n)*\s+new\.pausado_em := old\.pausado_em;\n\s+end if;/);
  assert.match(m, /before insert or update on public\.pedidos_moradia\n/);
  const a = ler("supabase/producao/aplicar-0410.sql");
  assert.match(a, /\nbegin;\n/);
  assert.ok(a.includes(m.slice(m.indexOf("alter table")).trim()));
  assert.match(a, /select '20261212000410', '0410_pausa_do_pedido_e1418'\nwhere not exists \(select 1 from supabase_migrations\.schema_migrations where version = '20261212000410'\);\ncommit;\n$/);
  assert.match(ler("supabase/producao/rollback/0410_rollback.sql"), /alter table public\.pedidos_moradia drop column if exists pausado_em;/);
});

// Pista 3 continuação (#4668): a edição abre no passo 1 e o "Salvar alterações" só existe na revisão. O caso 2 do t232
// anda até ao orçamento (passo 2), preenche-o, vai à revisão (passo 4) e só então salva.
test("F2-7: o t232 caso 2 edita pelos passos (orçamento no 2, salvar na revisão)", () => {
  const spec = ler("tests/e2e/specs/t232-pedido-moradia-completo.spec.ts");
  const ini = spec.indexOf('test("2. editar muda o cartão');
  assert.ok(ini >= 0);
  const caso = spec.slice(ini, spec.indexOf("\n  test(", ini + 10));
  const ordem = [
    'await meu.getByTestId("pedido-editar").click();',
    'await expect(page.getByText("Carregando o pedido…")).toHaveCount(0',
    "await irAoPassoDoPedido(page, 2);",
    'await page.getByTestId("pedido-orcamento").fill("4000");',
    "await irAoPassoDoPedido(page, 4);",
    'await expect(page.getByTestId("pedido-revisao")).toContainText("4.000");',
    'await page.getByRole("button", { name: "Salvar alterações" }).click();',
  ];
  let pos = -1;
  for (const passo of ordem) {
    const i = caso.indexOf(passo, pos + 1);
    assert.ok(i > pos, `fora de ordem ou em falta: ${passo}`);
    pos = i;
  }
});
