/*
  E1418 — revisão das migrações pelo coordenador (§38, 18/12): três correções B na 0400 e a retenção da 0409.
  B1: o backfill não põe saúde no mural (motivo null, partilha desligada; a lista privada guarda-o).
  B2: o banco segura as duas regras que hoje só a tela segura (depois do backfill).
  B3: o rollback nunca lê a lista privada (motivo vazio → 'outro').
  Retenção: a lista de interessados da cidade guarda o e-mail no máximo 12 meses; a rotina diária apaga o que passou.
  Cada regra vale na migração E no aplicar (o que a Action corre em produção).
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  PRAZO_INTERESSADO_DIAS,
  TEXTO_LISTA_PRAZO,
  interessadoVencido,
} from "./interessados.ts";
import { INVENTARIO } from "../../config/retencao.ts";

const ler = (p: string) => readFileSync(p, "utf8");
const M0400 = "supabase/migrations/0400_motivos_do_pedido_e1418.sql";
const A0400 = "supabase/producao/aplicar-0400.sql";
const R0400 = "supabase/producao/rollback/0400_rollback.sql";
const M0409 = "supabase/migrations/0409_interessados_cidade_e1418.sql";
const A0409 = "supabase/producao/aplicar-0409.sql";
/** O SQL sem comentários de linha, com os espaços normalizados. */
const sql = (p: string) =>
  ler(p)
    .split("\n")
    .map((l) => l.replace(/--.*$/, ""))
    .join(" ")
    .replace(/\s+/g, " ")
    .toLowerCase();

for (const f of [M0400, A0400]) {
  test(`B1 (${f}): o backfill põe a saúde antiga na lista privada, com o motivo a null e a partilha desligada`, () => {
    const s = sql(f);
    // Saúde: entra na lista, sai da coluna pública, partilha desligada.
    assert.match(
      s,
      /update public\.pedidos_moradia set motivos = array\[motivo\], motivo = null, motivos_partilhados = false where motivos = '\{\}' and motivo = 'tratamento_medico'/,
    );
    // Os outros motivos válidos: continuam partilhados, como sempre foram mostrados.
    assert.match(
      s,
      /update public\.pedidos_moradia set motivos = array\[motivo\], motivos_partilhados = true where motivos = '\{\}' and motivo is not null and motivo <> 'tratamento_medico' and public\.motivos_pedido_validos\(array\[motivo\]\)/,
    );
    // Nenhum update põe a saúde partilhada.
    assert.doesNotMatch(s, /motivos_partilhados = true where motivos = '\{\}' and motivo is not null and public\.motivos/);
  });

  test(`B2 (${f}): as duas regras no banco, depois do backfill e da arrumação`, () => {
    const s = sql(f);
    const r1 = s.indexOf("check (motivo is null or (motivos_partilhados and motivo = any (motivos)))");
    const r2 = s.indexOf("check (motivo is distinct from 'tratamento_medico' or saude_autorizada_em is not null)");
    assert.ok(r1 > 0, "regra 1 (motivo só o partilhado e da lista)");
    assert.ok(r2 > 0, "regra 2 (saúde só com autorização)");
    assert.match(s, /conname = 'pedidos_moradia_motivo_partilhado_check'/);
    assert.match(s, /conname = 'pedidos_moradia_motivo_saude_check'/);
    // A arrumação das linhas que as regras recusariam vem antes das regras, e depois do backfill.
    const backfill = s.lastIndexOf("motivos_partilhados = true where motivos = '{}'");
    const arrumaSaude = s.indexOf(
      "update public.pedidos_moradia set motivo = null, motivos_partilhados = false where motivo = 'tratamento_medico' and saude_autorizada_em is null",
    );
    const arrumaFora = s.indexOf(
      "update public.pedidos_moradia set motivo = null where motivo is not null and not (motivos_partilhados and motivo = any (motivos))",
    );
    assert.ok(backfill > 0 && arrumaSaude > backfill && arrumaFora > arrumaSaude, "backfill → arrumação");
    assert.ok(r1 > arrumaFora && r2 > arrumaFora, "arrumação → regras");
  });
}

test("B3: o rollback nunca lê a lista privada; motivo vazio vira 'outro'", () => {
  const s = sql(R0400);
  assert.doesNotMatch(s, /motivos\s*\[/, "o rollback não lê motivos[...]");
  assert.doesNotMatch(s, /coalesce\(motivo, motivos/);
  assert.match(s, /update public\.pedidos_moradia set motivo = 'outro' where motivo is null;/);
  // As regras novas também saem.
  assert.match(s, /drop constraint if exists pedidos_moradia_motivo_partilhado_check/);
  assert.match(s, /drop constraint if exists pedidos_moradia_motivo_saude_check/);
  // Ordem (provada no Postgres, 18/12): as regras saem antes do 'outro', senão a regra (1) recusa o rollback.
  const outro = s.indexOf("set motivo = 'outro'");
  assert.ok(s.indexOf("drop constraint if exists pedidos_moradia_motivo_partilhado_check") < outro);
  assert.ok(s.indexOf("drop constraint if exists pedidos_moradia_motivo_saude_check") < outro);
});

test("Retenção: 12 meses, no máximo, para o e-mail da lista de interessados", () => {
  assert.equal(PRAZO_INTERESSADO_DIAS, 365);
  const agora = new Date("2026-12-18T12:00:00Z");
  assert.equal(interessadoVencido("2025-12-18T12:00:00Z", agora), false, "365 dias certos ainda não passou");
  assert.equal(interessadoVencido("2025-12-17T11:00:00Z", agora), true, "passou dos 365");
  assert.equal(interessadoVencido("2026-06-01T00:00:00Z", agora), false);
  const item = INVENTARIO.find((x) => x.id === "interessados_cidade");
  assert.ok(item);
  assert.equal(item.prazoDias, PRAZO_INTERESSADO_DIAS);
  assert.equal(item.gatilho, "criacao");
  assert.equal(item.modo, "apagar");
});

test("Retenção: a rotina diária (o cron do aviso) apaga as linhas vencidas", () => {
  const s = ler("src/lib/data/interessados-servidor.ts");
  assert.match(s, /\.from\("interessados_cidade"\)\s*\.delete\(\)\s*\.lt\("criado_em", corteDoPrazoDeInteressado\(/);
  const apaga = s.indexOf("corteDoPrazoDeInteressado(");
  const lista = s.indexOf('.select("id, email, cidade, uf")');
  assert.ok(apaga > 0 && apaga < lista, "apaga os vencidos antes de ler a lista (vencido não recebe aviso)");
});

for (const f of [M0409, A0409]) {
  test(`Retenção (${f}): índice da data e o prazo dito na tabela`, () => {
    const s = sql(f);
    assert.match(s, /create index if not exists interessados_cidade_criado_em on public\.interessados_cidade \(criado_em\)/);
    assert.match(s, /no máximo 12 meses/);
  });
}

test("Retenção: o formulário diz o prazo (proposta de texto do coordenador, 18/12)", () => {
  assert.equal(
    TEXTO_LISTA_PRAZO,
    "Avisamos uma vez, quando a primeira casa da cidade entrar. Se em 12 meses não houver nenhuma, apagamos o seu e-mail.",
  );
  assert.match(ler("src/components/pedidos/lista-de-interessados.tsx"), /\{TEXTO_LISTA_PRAZO\}/);
});
