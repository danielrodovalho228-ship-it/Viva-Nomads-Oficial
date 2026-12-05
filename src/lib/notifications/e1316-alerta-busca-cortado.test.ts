/* Roda: node --test src/lib/notifications/e1316-alerta-busca-cortado.test.ts
  E1316 (ORDEM-DUET-1828, decisão 1; ORDEM-DUET-1834): o alerta de busca salva CORTADO pelo interruptor "Avisos por
  e-mail" continua a gravar enviado_em (foi para o sino e não volta à fila), mas passa a ficar separado como cortado:
  a 0384 acrescenta alertas_busca_envios.cortado_em e o corte grava-a junto com enviado_em. O envio de verdade não a grava.
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";

const ler = (p: string) => readFileSync(p, "utf8");
const proativos = () => fonteSemComentarios(ler("src/lib/notifications/proativos-servidor.ts"));
const ramoBusca = () => {
  const s = proativos();
  const f = s.indexOf("async function marcarOrigem(");
  assert.ok(f > 0, "marcarOrigem");
  const i = s.indexOf('evento === "saved_search_match"', f);
  assert.ok(i > 0, "o ramo da busca salva em marcarOrigem");
  return s.slice(i, s.indexOf("\n}\n", i));
};

test("C1 — no corte, a busca salva grava cortado_em junto com enviado_em (o mesmo instante)", () => {
  const r = ramoBusca();
  assert.match(r, /emailCortado\s*\?\s*\{\s*enviado_em:\s*quando,\s*cortado_em:\s*quando\s*\}\s*:\s*\{\s*enviado_em:\s*quando\s*\}/);
  assert.match(r, /\.from\("alertas_busca_envios"\)\.update\(marca\)/);
});

test("C2 — o envio de verdade não grava cortado_em; nenhum outro sítio escreve cortado_em", () => {
  const r = ramoBusca();
  assert.equal((r.match(/cortado_em/g) ?? []).length, 1, "só no ramo do corte");
  assert.doesNotMatch(fonteSemComentarios(ler("src/lib/data/alerta-busca-servidor.ts")), /cortado_em/, "o disparo diário e o descarte não marcam corte");
});

test("C3 — sem a coluna (antes da 0384 aplicada), o corte cai para só enviado_em e não perde a marca do envio", () => {
  const r = ramoBusca();
  assert.match(r, /42703|PGRST204/, "reconhece a coluna em falta");
  assert.match(r, /update\(\{\s*enviado_em:\s*quando\s*\}\)/, "a segunda tentativa grava só enviado_em");
});

test("C4 — a 0384, o aplicar e o rollback existem e dizem o que fazem", () => {
  const m = "supabase/migrations/0384_alerta_busca_cortado_e1316.sql";
  const a = "supabase/producao/aplicar-0384.sql";
  const rb = "supabase/producao/rollback/0384_rollback.sql";
  for (const f of [m, a, rb]) assert.ok(existsSync(f), f);
  assert.match(ler(m), /alter table public\.alertas_busca_envios add column if not exists cortado_em timestamptz;/);
  const ap = ler(a);
  assert.match(ap, /^begin;/m);
  assert.match(ap, /^commit;/m);
  assert.match(ap, /add column if not exists cortado_em timestamptz;/);
  assert.match(ap, /'20261205000384', '0384_alerta_busca_cortado_e1316'/);
  assert.match(ler(rb), /drop column if exists cortado_em;/);
  assert.match(ler(rb), /delete from supabase_migrations\.schema_migrations where version = '20261205000384';/);
});

test("C5 (S5) — o recuo apanha o PGRST204 (o código da camada de acesso para coluna inexistente) e o 42703, e só ele grava só enviado_em", () => {
  const r = ramoBusca();
  const m = r.match(/if \(error && \(([^)]*)\)\)\s*await admin\.from\("alertas_busca_envios"\)\.update\(\{\s*enviado_em:\s*quando\s*\}\)/);
  assert.ok(m, "o recuo é condicionado aos códigos da coluna em falta");
  const cond = m[1];
  assert.match(cond, /error\.code === "PGRST204"/, "PGRST204: sem a 0384, a marca do envio perdia-se");
  assert.match(cond, /error\.code === "42703"/, "42703: o mesmo erro vindo do Postgres");
  assert.doesNotMatch(cond, /&&/, "nenhuma condição a mais esconde um dos códigos");
});

test("C6 (S8) — as duas gravações só tocam alertas ainda não enviados: as datas de um alerta já enviado nunca se regravam", () => {
  const r = ramoBusca();
  const escritas = r.match(/\.from\("alertas_busca_envios"\)\.update\([^;]*;/g) ?? [];
  assert.equal(escritas.length, 2, "o corte/envio e o recuo");
  for (const e of escritas) {
    assert.match(e, /\.in\("busca_id", buscas\)\.in\("imovel_id", refs\)\.is\("enviado_em", null\)\s*;$/, e);
  }
});

/** A condição inteira de um if (parênteses equilibrados), a partir do "if (" em i. */
function condicaoDoIf(s: string, i: number): string {
  const abre = s.indexOf("(", i);
  let prof = 0;
  for (let k = abre; k < s.length; k++) {
    if (s[k] === "(") prof++;
    else if (s[k] === ")" && --prof === 0) return s.slice(abre + 1, k);
  }
  throw new Error("if sem fecho");
}

test("C7 (S5c, S5d) — a condição do recuo é EXATA: o erro e os dois códigos, nem um OU a mais (outro código, a mensagem), nem um E", () => {
  const r = ramoBusca();
  const ifs = [...r.matchAll(/\bif\s*\(/g)].map((m) => condicaoDoIf(r, m.index!).replace(/\s+/g, " ").trim());
  const recuo = ifs.filter((c) => /\berror\b/.test(c) && c !== "error");
  assert.equal(recuo.length, 1, `um só if com condição sobre o erro além do "else if (error)": ${JSON.stringify(ifs)}`);
  const exatas = [
    'error && (error.code === "42703" || error.code === "PGRST204")',
    'error && (error.code === "PGRST204" || error.code === "42703")',
  ];
  assert.ok(exatas.includes(recuo[0]), `condição do recuo: ${recuo[0]}`);
  // Qualquer outro erro cai no diagnóstico (o else if (error) logo a seguir ao recuo), que se escreve sempre.
  assert.match(r, /\)\.is\("enviado_em", null\);\s*else if \(error\) console\.error\("\[proativos\] marca do alerta de busca falhou"/);
});

test("C8 (S8e) — o nome da tabela não sai do literal: toda a gravação do ramo é .from(\"alertas_busca_envios\").update(…) a alertas não enviados", () => {
  const r = ramoBusca();
  const s = proativos();
  // Nenhum .from() do ramo com um nome que não seja literal (constante, variável, template).
  const froms = [...r.matchAll(/\.from\(([^)]*)\)/g)].map((m) => m[1].trim());
  assert.deepEqual(froms.filter((a) => !/^"[a-z_]+"$/.test(a)), [], "o .from do ramo leva sempre o nome literal");
  // Nenhuma constante do ficheiro guarda o nome da tabela (o caminho do S8e).
  assert.deepEqual(s.match(/=\s*["'`]alertas_busca_envios["'`]/g) ?? [], [], "o nome da tabela não vai para uma constante");
  // Toda a escrita do ramo (update/upsert/insert/delete) conta: são exatamente as duas, ambas presas aos não enviados.
  const escritas = r.match(/\.(?:update|upsert|insert|delete)\(/g) ?? [];
  assert.equal(escritas.length, 2, "só o corte/envio e o recuo escrevem");
  const presas = r.match(/\.from\("alertas_busca_envios"\)\.update\([^;]*\.in\("busca_id", buscas\)\.in\("imovel_id", refs\)\.is\("enviado_em", null\)\s*;/g) ?? [];
  assert.equal(presas.length, 2);
});
