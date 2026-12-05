/*
  E1270 (ESPEC-E1270 v2 validada, lotes 46–51) — a guarda da base declarada das migrações. Uma migração NOVA (acima da
  0376) que refaz uma função ou um gatilho que já existe declara de que versão partiu (a base: a migração e o sha256 do
  corpo normalizado), declara o que tirou dela, lista quem chama a função, e o aplicar e o rollback batem com ela. O caso
  de origem é o E1265: a 0374 refez a documentos_fiscais_imutavel a partir de uma cópia antiga (a da 0083/0074, não a
  da 0180) e perdeu o envio e a anulação, sem ninguém ver.
  Os casos B1–B37 correm sobre repositórios falsos num diretório temporário; o último caso corre sobre o repositório real.
  Roda: node --test tests/migracoes/base-declarada.test.ts
*/
import { after, test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { execFileSync } from "node:child_process";
import { hashDe, linhasDeBase, normalizar, retrato, verificar } from "../../scripts/migracoes/base-declarada.mjs";

type Arquivos = Record<string, string>;

// E1347: cada repositório falso é uma pasta temporária; no fim do ficheiro apagam-se todas.
const PASTAS: string[] = [];
after(() => {
  for (const p of PASTAS) rmSync(p, { recursive: true, force: true });
});

/** Um repositório falso: migrações, aplicar, rollback e src. As migrações até à 0100 são as "congeladas" do fixture. */
function repo(arquivos: Arquivos): string {
  const raiz = mkdtempSync(join(tmpdir(), "e1270-"));
  PASTAS.push(raiz);
  for (const d of ["supabase/migrations", "supabase/producao/rollback", "src"]) mkdirSync(join(raiz, d), { recursive: true });
  for (const [caminho, texto] of Object.entries(arquivos)) {
    mkdirSync(dirname(join(raiz, caminho)), { recursive: true });
    writeFileSync(join(raiz, caminho), texto);
  }
  return raiz;
}
const LIMITE = "0100";
const erros = (raiz: string, extra: Record<string, unknown> = {}) => verificar({ raiz, limite: LIMITE, congeladas: null, ...extra }) as string[];
const ok = (raiz: string) => assert.deepEqual(erros(raiz), []);
const recusa = (raiz: string, re: RegExp) => {
  const e = erros(raiz);
  assert.ok(e.some((m) => re.test(m)), `esperava uma recusa ${re}; veio:\n${e.join("\n") || "(nenhuma)"}`);
};

const fn = (nome: string, corpo: string, args = "", extra = "") =>
  `create or replace function public.${nome}(${args})\nreturns integer\nlanguage plpgsql\n${extra}set search_path = public\nas $$\nbegin\n${corpo}\nend;\n$$;\n`;
const hashDa = (sql: string) => hashDe(normalizar(sql));
/** Uma migração nova com o aplicar igual e o rollback dado. */
const nova = (num: string, sql: string, rollback: string): Arquivos => ({
  [`supabase/migrations/${num}_teste.sql`]: sql,
  [`supabase/producao/aplicar-${num}.sql`]: `begin;\n${sql.replace(/^-- [a-z]+:.*\n/gm, "")}commit;\n`,
  [`supabase/producao/rollback/${num}_rollback.sql`]: `begin;\n${rollback}commit;\n`,
});

const F1 = fn("f", "  return 1;");
const F2 = fn("f", "  return 1;\n  -- um comentário novo\n  perform 2;");
const baseF1 = `-- base: public.f() ← 0050 sha256:${hashDa(F1)}\n`;

// ── R1/R2: a base declarada ────────────────────────────────────────────────────────────────────────────────────────
test("B1 — o caso de origem do E1265: a 0374 refazendo a imutavel sem declarar, contra a base da 0180, é recusada", () => {
  const corte = (arq: string) => /create or replace function public\.documentos_fiscais_imutavel\(\)[\s\S]*?\n\$\$;\n/.exec(readFileSync(`supabase/migrations/${arq}`, "utf8"))![0];
  const da0180 = corte("0180_documentos_envio.sql");
  const da0374 = corte("0374_caucao_disputa_e1261.sql");
  const r = repo({ "supabase/migrations/0050_base.sql": da0180, ...nova("0101", da0374, da0180) });
  recusa(r, /redefine public\.documentos_fiscais_imutavel\(\) sem declarar a base \(a última é 0050\)/);
});

test("B2/B17 — declarar uma base que não é a última (partir de uma cópia velha) é recusado", () => {
  const meio = `-- base: public.f() ← 0050 sha256:${hashDa(F1)}\n` + fn("f", "  return 2;");
  const r = repo({
    "supabase/migrations/0050_base.sql": F1,
    ...nova("0101", `-- remove: public.f() "return 1;" — passa a devolver 2\n` + meio, F1),
    ...nova("0102", baseF1 + `-- remove: public.f() "return 1;" — x\n` + fn("f", "  return 3;"), fn("f", "  return 2;")),
  });
  recusa(r, /base 0050 não é a última \(0101\)/);
});

test("B3 — a base certa com um hash que não bate é recusada", () => {
  const r = repo({ "supabase/migrations/0050_base.sql": F1, ...nova("0101", `-- base: public.f() ← 0050 sha256:000000000000\n` + F2, F1) });
  recusa(r, /o hash da base de public\.f\(\) não bate/);
});

test("B4 — a base certa e o hash certo passam; a linha que o comando imprime é a que passa", () => {
  const raiz0 = repo({ "supabase/migrations/0050_base.sql": F1 });
  const [linha] = linhasDeBase({ raiz: raiz0, nome: "f" }) as string[];
  assert.equal(linha, baseF1.trim());
  ok(repo({ "supabase/migrations/0050_base.sql": F1, ...nova("0101", linha + "\n" + F2, F1) }));
});

test("B5 — uma função nova, sem declaração, passa (o rollback apaga-a)", () => {
  ok(repo(nova("0101", fn("g", "  return 1;"), "drop function if exists public.g();\n")));
});

test("B6 — uma função nova com uma declaração de base é recusada", () => {
  recusa(repo(nova("0101", `-- base: public.g() ← 0050 sha256:${hashDa(F1)}\n` + fn("g", "  return 1;"), "drop function if exists public.g();\n")), /não há base para public\.g\(\)/);
});

test("B7 — duas funções refeitas na mesma migração e só uma declarada: a outra é recusada", () => {
  const G1 = fn("g", "  return 7;");
  const r = repo({ "supabase/migrations/0050_base.sql": F1 + G1, ...nova("0101", baseF1 + F2 + fn("g", "  return 7;\n  perform 1;"), F1 + G1) });
  recusa(r, /redefine public\.g\(\) sem declarar a base/);
  assert.ok(!erros(r).some((m) => /public\.f\(\)/.test(m)), "a declarada passa");
});

test("B9 — grafias diferentes (maiúsculas, aspas, sem public.) são a mesma identidade", () => {
  const grafia = `CREATE OR REPLACE FUNCTION "f"()\nRETURNS integer\nLANGUAGE plpgsql\nSET search_path = public\nAS $$\nBEGIN\n  RETURN 1;\n  PERFORM 2;\nEND;\n$$;\n`;
  recusa(repo({ "supabase/migrations/0050_base.sql": F1, ...nova("0101", grafia, F1) }), /redefine public\.f\(\) sem declarar a base/);
  ok(repo({ "supabase/migrations/0050_base.sql": F1, ...nova("0101", baseF1 + grafia, F1) }));
});

test("B10 — uma função apagada numa migração e criada noutra não tem base", () => {
  ok(repo({ "supabase/migrations/0050_base.sql": F1, "supabase/migrations/0060_drop.sql": "drop function if exists public.f();\n", ...nova("0101", F2, "drop function if exists public.f();\n") }));
});

// ── R3/R4: o aplicar e o rollback ─────────────────────────────────────────────────────────────────────────────────
test("B11 — o aplicar refaz a função com um corpo diferente do da migração: recusa", () => {
  const a = nova("0101", baseF1 + F2, F1);
  a["supabase/producao/aplicar-0101.sql"] = `begin;\n${fn("f", "  return 99;")}commit;\n`;
  recusa(repo({ "supabase/migrations/0050_base.sql": F1, ...a }), /aplicar-0101\.sql: public\.f\(\) não é igual à da migração/);
});

test("B12 — o aplicar refaz uma função que a migração não cria: recusa", () => {
  const a = nova("0101", fn("g", "  return 1;"), "drop function if exists public.g();\n");
  a["supabase/producao/aplicar-0101.sql"] = `begin;\n${fn("g", "  return 1;")}${fn("h", "  return 1;")}commit;\n`;
  recusa(repo(a), /aplicar-0101\.sql: public\.h\(\) não está na migração/);
});

test("B13 — o rollback não repõe a base, ou repõe outra: recusa; a função nova sai com drop", () => {
  recusa(repo({ "supabase/migrations/0050_base.sql": F1, ...nova("0101", baseF1 + F2, "") }), /0101_rollback\.sql: não repõe public\.f\(\)/);
  recusa(repo({ "supabase/migrations/0050_base.sql": F1, ...nova("0101", baseF1 + F2, fn("f", "  return 5;")) }), /0101_rollback\.sql: public\.f\(\) não é igual à base 0050/);
  recusa(repo(nova("0101", fn("g", "  return 1;"), "")), /0101_rollback\.sql: não apaga a função nova public\.g\(\)/);
});

test("B38 (lote 52) — o aplicar sozinho, sem a migração, é recusado nomeando o ficheiro; a migração sem aplicar também", () => {
  // A prova do coordenador: um aplicar-0101 sozinho a refazer contem_documento com um corpo que devolve sempre false.
  const sempreFalso = fn("contem_documento", "  return false;", "t text");
  const r = repo({ "supabase/migrations/0050_base.sql": CD, "supabase/producao/aplicar-0101.sql": `begin;\n${sempreFalso}commit;\n` });
  recusa(r, /supabase\/producao\/aplicar-0101\.sql: aplicar sem a migração supabase\/migrations\/0101_\*\.sql/);
  // o inverso: a migração sem o aplicar
  const semAplicar = nova("0101", fn("g", "  return 1;"), "drop function if exists public.g();\n");
  delete semAplicar["supabase/producao/aplicar-0101.sql"];
  recusa(repo(semAplicar), /0101_teste\.sql: falta o supabase\/producao\/aplicar-0101\.sql/);
  // a migração sem funções e o aplicar a refazer uma: o aplicar continua conferido
  const soAplica = nova("0101", "alter table public.t add column if not exists x int;\n", "");
  soAplica["supabase/producao/aplicar-0101.sql"] = `begin;\n${sempreFalso}commit;\n`;
  recusa(repo({ "supabase/migrations/0050_base.sql": CD, ...soAplica }), /aplicar-0101\.sql: public\.contem_documento\(text\) não está na migração 0101/);
  // abaixo do limite, os aplicar antigos sem par não contam (o retrato é o de hoje)
  ok(repo({ "supabase/producao/aplicar-0050.sql": `begin;\n${sempreFalso}commit;\n` }));
});

test("B39 (lote 52) — a migração que refaz ou cria uma função sem o rollback é recusada", () => {
  const refaz = nova("0101", baseF1 + F2, F1);
  delete refaz["supabase/producao/rollback/0101_rollback.sql"];
  recusa(repo({ "supabase/migrations/0050_base.sql": F1, ...refaz }), /0101_teste\.sql: falta o supabase\/producao\/rollback\/0101_rollback\.sql/);
  const cria = nova("0101", fn("g", "  return 1;"), "");
  delete cria["supabase/producao/rollback/0101_rollback.sql"];
  recusa(repo(cria), /0101_teste\.sql: falta o supabase\/producao\/rollback\/0101_rollback\.sql/);
});

// ── R5: a lista congelada ─────────────────────────────────────────────────────────────────────────────────────────
test("B14/B15 — as migrações até ao limite ficam congeladas; a lista não ganha entradas", () => {
  const r = repo({ "supabase/migrations/0050_base.sql": F1, "supabase/migrations/0060_refaz.sql": F2 });
  const foto = retrato({ raiz: r, limite: LIMITE }) as { funcoes: unknown[] };
  assert.deepEqual(foto.funcoes, [{ funcao: "public.f()", migracao: "0060", base: "0050" }]);
  assert.deepEqual(verificar({ raiz: r, limite: LIMITE, congeladas: foto }), [], "B14: a congelada passa");
  const comMais = { ...foto, funcoes: [...foto.funcoes, { funcao: "public.z()", migracao: "0070", base: "0060" }] };
  assert.ok((verificar({ raiz: r, limite: LIMITE, congeladas: comMais }) as string[]).some((m) => /lista congelada/.test(m)), "B15");
});

test("B16 — duas migrações novas no mesmo PR: a segunda declara a primeira como base", () => {
  const F3 = fn("f", "  return 1;\n  perform 2;\n  perform 3;");
  ok(repo({ "supabase/migrations/0050_base.sql": F1, ...nova("0101", baseF1 + F2, F1), ...nova("0102", `-- base: public.f() ← 0101 sha256:${hashDa(F2)}\n` + F3, F2) }));
});

// ── R7: as remoções declaradas ────────────────────────────────────────────────────────────────────────────────────
const G_BASE = fn("g", "  if a then\n    return 1;\n  end if;\n  return 2;");
const baseG = `-- base: public.g() ← 0050 sha256:${hashDa(G_BASE)}\n`;

test("B18 — uma linha que desaparece por inteiro, declarada com o motivo, passa", () => {
  const novo = fn("g", "  return 2;");
  const decl = baseG + `-- remove: public.g() "if a then" — o caso a deixa de existir\n-- remove: public.g() "return 1;" — idem\n-- remove: public.g() "end if;" — idem\n`;
  ok(repo({ "supabase/migrations/0050_base.sql": G_BASE, ...nova("0101", decl + novo, G_BASE) }));
});

test("B19 — o caso de origem com a base certa: as linhas tiradas sem declaração são recusadas, uma a uma", () => {
  const corte = (arq: string) => /create or replace function public\.documentos_fiscais_imutavel\(\)[\s\S]*?\n\$\$;\n/.exec(readFileSync(`supabase/migrations/${arq}`, "utf8"))![0];
  const da0180 = corte("0180_documentos_envio.sql");
  const da0374 = corte("0374_caucao_disputa_e1261.sql");
  const r = repo({ "supabase/migrations/0050_base.sql": da0180, ...nova("0101", `-- base: public.documentos_fiscais_imutavel() ← 0050 sha256:${hashDa(da0180)}\n` + da0374, da0180) });
  const e = erros(r).filter((m) => /removida sem declaração/.test(m));
  assert.ok(e.length >= 2, `esperava as linhas da 0180 tiradas pela 0374; veio:\n${erros(r).join("\n")}`);
  assert.ok(e.some((m) => /anulado_em/.test(m)), "a regra da anulação aparece nomeada");
});

test("B19b/B19c — (Pista 3) repor a base inteira, com a base declarada, passa; tirar UMA linha da base, qualquer uma, é recusado nomeando-a", () => {
  const da0180 = /create or replace function public\.documentos_fiscais_imutavel\(\)[\s\S]*?\n\$\$;\n/.exec(readFileSync("supabase/migrations/0180_documentos_envio.sql", "utf8"))![0];
  const decl = `-- base: public.documentos_fiscais_imutavel() ← 0050 sha256:${hashDa(da0180)}\n`;
  const r = (novo: string) => repo({ "supabase/migrations/0050_base.sql": da0180, ...nova("0101", decl + novo, da0180) });
  ok(r(da0180));
  const linhas = da0180.split("\n");
  let provadas = 0;
  for (let i = 1; i < linhas.length; i++) {
    const l = linhas[i].trim().replace(/\s+/g, " ").toLowerCase().replace(/ ?--.*$/, "");
    if (!l || l === "$$;" || /^(begin|end;|as \$\$|\$\$)$/.test(l)) continue;
    if (linhas.filter((x) => x.trim().replace(/\s+/g, " ").toLowerCase() === linhas[i].trim().replace(/\s+/g, " ").toLowerCase()).length > 1) continue;
    const semEla = [...linhas.slice(0, i), ...linhas.slice(i + 1)].join("\n");
    const e = erros(r(semEla));
    assert.ok(e.some((m) => m.includes("removida sem declaração") && m.includes(`"${l}"`)), `tirar a linha ${i} (${l}) devia ser recusado; veio:\n${e.join("\n")}`);
    provadas++;
  }
  assert.ok(provadas >= 5, `linhas provadas: ${provadas}`);
});

test("B20 — declarar a remoção de uma linha que continua, ou que não existe na base: recusa", () => {
  const novo = fn("g", "  if a then\n    return 1;\n  end if;\n  return 3;");
  const decl = baseG + `-- remove: public.g() "return 2;" — troca\n-- remove: public.g() "end if;" — falso\n-- remove: public.g() "perform 9;" — falso\n`;
  const e = erros(repo({ "supabase/migrations/0050_base.sql": G_BASE, ...nova("0101", decl + novo, G_BASE) }));
  assert.ok(e.some((m) => /remoção declarada que não é remoção: public\.g\(\) "end if;"/.test(m)), e.join("\n"));
  assert.ok(e.some((m) => /remoção declarada que não é remoção: public\.g\(\) "perform 9;"/.test(m)), e.join("\n"));
  assert.ok(!e.some((m) => /"return 2;"/.test(m)), "a verdadeira passa");
});

test("B21 — uma declaração de remoção sem motivo: recusa", () => {
  const novo = fn("g", "  if a then\n    return 1;\n  end if;");
  recusa(repo({ "supabase/migrations/0050_base.sql": G_BASE, ...nova("0101", baseG + `-- remove: public.g() "return 2;"\n` + novo, G_BASE) }), /sem motivo/);
});

test("B22/B23 — só espaços, comentários ou a ordem das linhas: não é remoção", () => {
  const espacos = fn("g", "  if   a   then\n        return 1; -- um comentário\n  end if;\n\n  return 2;");
  ok(repo({ "supabase/migrations/0050_base.sql": G_BASE, ...nova("0101", baseG + espacos, G_BASE) }));
  const ordem = fn("g", "  return 2;\n  if a then\n    return 1;\n  end if;");
  ok(repo({ "supabase/migrations/0050_base.sql": G_BASE, ...nova("0101", baseG + ordem, G_BASE) }));
});

test("B24 — uma condição reescrita: a forma antiga é remoção (recusa sem declarar, passa declarada)", () => {
  const novo = fn("g", "  if a and b then\n    return 1;\n  end if;\n  return 2;");
  const r = (decl: string) => repo({ "supabase/migrations/0050_base.sql": G_BASE, ...nova("0101", baseG + decl + novo, G_BASE) });
  recusa(r(""), /removida sem declaração: public\.g\(\) "if a then"/);
  ok(r(`-- remove: public.g() "if a then" — a condição passa a exigir também b\n`));
});

// ── R8: os chamadores ─────────────────────────────────────────────────────────────────────────────────────────────
const CD = fn("contem_documento", "  return 1;", "t text");
const chamador = (nome: string) => fn(nome, "  return public.contem_documento(new.x);");
const BASE_R8 = CD + ["avaliacao_valida", "avaliacao_resposta_valida", "parceiro_avaliacao_valida", "trg_mask_body"].map(chamador).join("") + fn("outra", "  return 0;");
const CD2 = fn("contem_documento", "  return 1;\n  perform 2;", "t text");
const baseCD = `-- base: public.contem_documento(text) ← 0050 sha256:${hashDa(CD)}\n`;
const r8 = (linha: string) => repo({ "supabase/migrations/0050_base.sql": BASE_R8, ...nova("0101", baseCD + linha + CD2, CD) });

test("B25 — refazer a função partilhada sem a linha dos chamadores: recusa, listando os quatro", () => {
  const e = erros(r8(""));
  const m = e.find((x) => /sem a linha -- chamadores/.test(x)) ?? "";
  for (const c of ["avaliacao_valida", "avaliacao_resposta_valida", "parceiro_avaliacao_valida", "trg_mask_body"]) assert.ok(m.includes(c), `${c} em: ${m || e.join("\n")}`);
});

test("B26 — a omissão real do anexo A (falta a avaliacao_resposta_valida): recusa", () => {
  recusa(r8("-- chamadores: public.contem_documento(text) ← avaliacao_valida, parceiro_avaliacao_valida, trg_mask_body\n"), /falta o chamador avaliacao_resposta_valida/);
});

test("B27 — um chamador na lista que não chama a função: recusa", () => {
  recusa(r8("-- chamadores: public.contem_documento(text) ← avaliacao_valida, avaliacao_resposta_valida, parceiro_avaliacao_valida, trg_mask_body, outra\n"), /outra não chama public\.contem_documento\(text\)/);
});

test("B28 — a lista completa e certa passa", () => {
  ok(r8("-- chamadores: public.contem_documento(text) ← avaliacao_valida, avaliacao_resposta_valida, parceiro_avaliacao_valida, trg_mask_body\n"));
});

test("B29 — o desenho do E1276: a função nova separada e os gatilhos a chamá-la, com as bases e as remoções declaradas, passa", () => {
  const nova1 = `create or replace function public.contem_documento_avaliacao(t text)\nreturns boolean\nlanguage sql\nimmutable\nset search_path = public\nas $$\n  select public.contem_documento(t)\n$$;\nrevoke all on function public.contem_documento_avaliacao(text) from public, anon;\ngrant execute on function public.contem_documento_avaliacao(text) to authenticated, service_role;\n`;
  const av = fn("avaliacao_valida", "  return public.contem_documento_avaliacao(new.x);");
  const sql =
    `-- base: public.avaliacao_valida() ← 0050 sha256:${hashDa(chamador("avaliacao_valida"))}\n` +
    `-- remove: public.avaliacao_valida() "return public.contem_documento(new.x);" — passa a chamar contem_documento_avaliacao (E1276)\n` +
    nova1 + av;
  ok(repo({ "supabase/migrations/0050_base.sql": BASE_R8, ...nova("0101", sql, chamador("avaliacao_valida") + "drop function if exists public.contem_documento_avaliacao(text);\n") }));
});

test("B35 — chamadores que são políticas, views e a aplicação: recusa nomeando cada um em falta", () => {
  const base = CD + `create policy contratos_leem on public.contratos for select using (public.contem_documento(x) is not null);\n` + `create or replace view public.v_docs as select public.contem_documento(x) from t;\n`;
  const src = { "src/lib/doc.ts": `await admin.rpc("contem_documento", { t });\n` };
  const r = (linha: string) => repo({ "supabase/migrations/0050_base.sql": base, ...src, ...nova("0101", baseCD + linha + CD2, CD) });
  const e = erros(r(""));
  const m = e.find((x) => /sem a linha -- chamadores/.test(x)) ?? "";
  for (const c of ["politica:contratos.contratos_leem", "view:v_docs", "rpc:src/lib/doc.ts"]) assert.ok(m.includes(c), `${c} em: ${m || e.join("\n")}`);
  recusa(r("-- chamadores: public.contem_documento(text) ← view:v_docs, rpc:src/lib/doc.ts\n"), /falta o chamador politica:contratos\.contratos_leem/);
  ok(r("-- chamadores: public.contem_documento(text) ← politica:contratos.contratos_leem, view:v_docs, rpc:src/lib/doc.ts\n"));
});

test("B35b — a política com o nome entre aspas (espaços, dois pontos, vírgula) e noutro esquema conta como chamadora", () => {
  const base = CD + `create policy "docs: partes, só leitura" on storage.objects for select using (public.contem_documento(name) is not null);\n`;
  const r = (linha: string) => repo({ "supabase/migrations/0050_base.sql": base, ...nova("0101", baseCD + linha + CD2, CD) });
  recusa(r(""), /politica:storage\.objects\."docs: partes, só leitura"/);
  ok(r(`-- chamadores: public.contem_documento(text) ← politica:storage.objects."docs: partes, só leitura"\n`));
  // a política apagada deixa de chamar
  const apagada = base + `drop policy if exists "docs: partes, só leitura" on storage.objects;\n`;
  ok(repo({ "supabase/migrations/0050_base.sql": apagada, ...nova("0101", baseCD + CD2, CD) }));
});

// ── Emenda 1: a sobrecarga ────────────────────────────────────────────────────────────────────────────────────────
test("B8/B30/B31 — a sobrecarga nova declara o destino da antiga", () => {
  const F_INT = fn("f", "  return 1;", "n integer");
  const rb = "drop function if exists public.f(integer);\n";
  recusa(repo({ "supabase/migrations/0050_base.sql": F1, ...nova("0101", F_INT, rb) }), /sobrecarga nova de public\.f: falta declarar o destino de public\.f\(\)/);
  ok(repo({ "supabase/migrations/0050_base.sql": F1, ...nova("0101", `-- sobrecarga: public.f() mantida — as duas formas são chamadas\n` + F_INT, rb) }));
  recusa(repo({ "supabase/migrations/0050_base.sql": F1, ...nova("0101", `-- sobrecarga: public.f() removida\n` + F_INT, rb) }), /declarada removida sem o drop function/);
  ok(repo({ "supabase/migrations/0050_base.sql": F1, ...nova("0101", `-- sobrecarga: public.f() removida\ndrop function if exists public.f();\n` + F_INT, rb + F1) }));
});

// ── R9: a função nova com security definer ────────────────────────────────────────────────────────────────────────
test("B32/B33 — a função nova com security definer fecha a porta pública", () => {
  const SD = fn("g", "  return 1;", "", "security definer\n");
  const rb = "drop function if exists public.g();\n";
  recusa(repo(nova("0101", SD, rb)), /0101_teste\.sql: public\.g\(\) é security definer sem revoke depois do create/);
  // a migração com o revoke e o aplicar sem ele: o aplicar também é conferido
  const soMig = nova("0101", SD + "revoke all on function public.g() from public, anon;\n", rb);
  soMig["supabase/producao/aplicar-0101.sql"] = `begin;\n${SD}commit;\n`;
  recusa(repo(soMig), /public\.g\(\) é security definer sem revoke no aplicar-0101\.sql/);
  ok(repo(nova("0101", SD + "revoke all on function public.g() from public, anon, authenticated;\ngrant execute on function public.g() to service_role;\n", rb)));
  ok(repo(nova("0101", `-- sem-revoke: public.g() — é chamada pelo anon de propósito\n` + SD, rb)));
  // B32c (mordida da Pista 3, G23c): o revoke tem de tirar o public E o anon; só um dos dois deixa a porta aberta
  recusa(repo(nova("0101", SD + "revoke all on function public.g() from anon;\n", rb)), /0101_teste\.sql: public\.g\(\) é security definer sem revoke depois do create/);
  recusa(repo(nova("0101", SD + "revoke all on function public.g() from public;\n", rb)), /0101_teste\.sql: public\.g\(\) é security definer sem revoke depois do create/);
  // o revoke antes do create não conta
  recusa(repo(nova("0101", "revoke all on function public.g() from public, anon, authenticated;\n" + SD, rb)), /security definer sem revoke/);
});

// ── R6 + emenda 3: o gatilho compara-se ───────────────────────────────────────────────────────────────────────────
test("B34 — o gatilho recriado sem o 'or delete' ou sem o when: recusa nomeando a linha", () => {
  const T1 = `create trigger t_ret before update of status or delete on public.r\n  for each row\n  when (old.status = 'a')\n  execute function public.f();\n`;
  const T2 = `create trigger t_ret before update of status on public.r\n  for each row\n  when (old.status = 'a')\n  execute function public.f();\n`;
  const decl = `-- base: trigger t_ret on public.r ← 0050 sha256:${hashDa(T1)}\n`;
  const rb = `drop trigger if exists t_ret on public.r;\n${T1}`;
  const r = (sql: string) => repo({ "supabase/migrations/0050_base.sql": F1 + T1, ...nova("0101", sql, rb) });
  recusa(r(`drop trigger if exists t_ret on public.r;\n${T2}`), /recria o gatilho t_ret on public\.r sem declarar a base/);
  recusa(r(`${decl}${T2}`), /sem o drop trigger if exists/);
  recusa(r(`${decl}drop trigger if exists t_ret on public.r;\n${T2}`), /removida sem declaração: trigger t_ret on public\.r "create trigger t_ret before update of status or delete on public\.r"/);
});

test("B34b — o gatilho e a função refeitos DENTRO de um bloco do $$ … $$ contam igual (não há atalho)", () => {
  const T1 = `create trigger t_ret before update on public.r for each row execute function public.f();\n`;
  const dentro = `do $$\nbegin\n  if not exists (select 1 from pg_trigger where tgname = 't_ret') then\n    create trigger t_ret before delete on public.r for each row execute function public.f();\n  end if;\n  create or replace function public.f() returns integer language plpgsql as $f$ begin return 9; end; $f$;\nend\n$$;\n`;
  const e = erros(repo({ "supabase/migrations/0050_base.sql": F1 + T1, ...nova("0101", dentro, F1) }));
  assert.ok(e.some((m) => /recria o gatilho t_ret on public\.r sem declarar a base/.test(m)), e.join("\n"));
  assert.ok(e.some((m) => /redefine public\.f\(\) sem declarar a base/.test(m)), e.join("\n"));
});

// ── A normalização ────────────────────────────────────────────────────────────────────────────────────────────────
test("B36 — o -- dentro de aspas não é comentário: duas versões que só diferem nele têm hashes diferentes", () => {
  const a = fn("g", "  return length('a -- b');");
  const b = fn("g", "  return length('a -- c');");
  assert.notEqual(hashDa(a), hashDa(b));
  const c = fn("g", "  return length('it''s -- b');");
  const d = fn("g", "  return length('it''s -- c');");
  assert.notEqual(hashDa(c), hashDa(d), "com a aspa duplicada '' dentro do texto");
  const e = fn("g", "  execute $x$ select 1 -- b $x$;");
  const f = fn("g", "  execute $x$ select 1 -- c $x$;");
  assert.notEqual(hashDa(e), hashDa(f), "um $x$ aninhado é texto");
  assert.equal(hashDa(fn("g", "  return 1; -- b")), hashDa(fn("g", "  return 1; -- c")), "fora das aspas é comentário");
});

// ── B37: o rpc( com nome não literal ──────────────────────────────────────────────────────────────────────────────
test("B37/B37c/B37d — um rpc( novo em src/ com nome não literal é recusado; o literal passa; os testes ficam de fora", () => {
  recusa(repo({ "src/a.ts": "await s.rpc(nome, {});\n" }), /src\/a\.ts:1: rpc\( com o nome fora de aspas/);
  recusa(repo({ "src/a.ts": "const NOME = \"x\";\nawait s.rpc(NOME);\n" }), /src\/a\.ts:2: rpc\(/);
  recusa(repo({ "src/a.ts": "await s.rpc(`x`);\n" }), /src\/a\.ts:1: rpc\(/);
  ok(repo({ "src/a.ts": "await s.rpc(\"x\");\nawait s.rpc('y', {});\nawait s\n  .rpc(\"z\");\n", "src/a.test.ts": "await s.rpc(nome);\n" }));
});

// ── O repositório real ────────────────────────────────────────────────────────────────────────────────────────────
test("o repositório real passa, e a lista congelada é o retrato de hoje (até à 0376)", () => {
  const congeladas = JSON.parse(readFileSync("tests/migracoes/base-declarada.congeladas.json", "utf8"));
  assert.equal(congeladas.ate, "0376");
  assert.deepEqual(congeladas.rpc_nao_literais, [], "o levantamento: nenhum rpc( não literal em src/");
  assert.deepEqual(retrato({ raiz: ".", limite: "0376" }), { ate: "0376", funcoes: congeladas.funcoes, gatilhos: congeladas.gatilhos, rpc_nao_literais: [] });
  assert.equal(congeladas.funcoes.length, 77, "77 redefinições até à 0376 (as 71 do levantamento + 6 drop+create na mesma migração)");
  assert.equal(congeladas.gatilhos.length, 5, "5 gatilhos recriados até à 0376");
  assert.deepEqual(verificar({ raiz: ".", limite: "0376", congeladas }), []);
});

test("o comando imprime a linha de base pronta", () => {
  const saida = execFileSync("node", ["scripts/migracoes/base-declarada.mjs", "--base", "documentos_fiscais_imutavel"], { encoding: "utf8" });
  assert.match(saida, /^-- base: public\.documentos_fiscais_imutavel\(\) ← 0376 sha256:[0-9a-f]{12}$/m);
});
