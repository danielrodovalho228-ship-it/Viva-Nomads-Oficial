/*
  E1271 PR 1 — a guarda de deriva diária do ambiente de testes (P1.3): o banco de testes contra o repositório. O registo
  das migrações (a partir da 0076, como o aplicar-migracoes.sh), o corpo normalizado de cada função (o prosrc contra o
  corpo da última definição) e os gatilhos e as políticas (o esquema public nos dois sentidos; os outros esquemas, os do
  repositório têm de existir). A5 (o banco igual ao repositório dá verde) também corre EXECUTADO no laboratório (t1826).
  Roda: node --test tests/teste/deriva.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { compararDeriva, normalizarRegisto, estadoEsperado, normalizarCorpo } from "../../scripts/teste/deriva.mjs";

const repo = {
  migracoes: ["0001_base", "0076_a", "0077_b"],
  funcoes: new Map([["public.f(text)", normalizarCorpo("begin\n  return 1;\nend;")]]),
  gatilhos: new Set(["trigger t on public.x", "trigger u on auth.users"]),
  politicas: new Set(["politica:x.p", 'politica:storage.objects."fotos: leem"']),
};
const banco = () => ({
  registos: [
    { version: "20260101000076", name: "0076_a" },
    { version: "0077", name: "b" },
  ],
  funcoes: [{ id: "public.f(text)", corpo: normalizarCorpo("BEGIN\n    RETURN 1; -- um comentário\nEND;") }],
  gatilhos: ["trigger t on public.x", "trigger u on auth.users", "trigger interno_do_supabase on storage.objects"],
  politicas: ["politica:x.p", 'politica:storage.objects."fotos: leem"', 'politica:storage.objects."do supabase"'],
});

test("o registo normaliza as duas formas (a de produção, NNNN_nome; a da CLI, versão + nome)", () => {
  assert.equal(normalizarRegisto("20261129000376", "0376_documentos"), "0376_documentos");
  assert.equal(normalizarRegisto("0376", "documentos"), "0376_documentos");
});

test("A5 — o banco igual ao repositório (só espaços, maiúsculas e comentários de diferença) dá verde", () => {
  assert.deepEqual(compararDeriva({ repo, banco: banco() }), []);
});

test("A2 — uma migração a mais ou a menos no registo (a partir da 0076): vermelho, nomeando-a", () => {
  const b = banco();
  b.registos.push({ version: "20260101000099", name: "0099_fantasma" });
  assert.ok(compararDeriva({ repo, banco: b }).some((m) => m.includes("0099_fantasma")));
  const c = banco();
  c.registos = c.registos.slice(0, 1);
  assert.ok(compararDeriva({ repo, banco: c }).some((m) => m.includes("0077_b")));
  // abaixo da 0076 o registo não conta (as migrações antigas foram aplicadas à mão, sem registo)
  assert.deepEqual(compararDeriva({ repo: { ...repo, migracoes: ["0001_base", "0002_c", "0076_a", "0077_b"] }, banco: banco() }), []);
});

test("A3 — uma função com o corpo diferente da última definição, ou em falta: vermelho, nomeando-a", () => {
  const b = banco();
  b.funcoes = [{ id: "public.f(text)", corpo: normalizarCorpo("begin\n  return 2;\nend;") }];
  assert.ok(compararDeriva({ repo, banco: b }).some((m) => /public\.f\(text\).*corpo/.test(m)));
  const c = banco();
  c.funcoes = [];
  assert.ok(compararDeriva({ repo, banco: c }).some((m) => /falta a função public\.f\(text\)/.test(m)));
});

test("A4 — um gatilho ou uma política a mais (no public) ou a menos: vermelho, nomeando-o; os de outros esquemas só se faltarem", () => {
  const b = banco();
  b.gatilhos.push("trigger novo on public.x");
  b.politicas.push("politica:x.nova");
  const e = compararDeriva({ repo, banco: b });
  assert.ok(e.some((m) => m.includes("trigger novo on public.x")), e.join("\n"));
  assert.ok(e.some((m) => m.includes("politica:x.nova")), e.join("\n"));
  const c = banco();
  c.gatilhos = c.gatilhos.filter((g) => !g.includes("auth.users"));
  c.politicas = c.politicas.filter((p) => !p.includes("fotos"));
  const f = compararDeriva({ repo, banco: c });
  assert.ok(f.some((m) => m.includes("trigger u on auth.users")), f.join("\n"));
  assert.ok(f.some((m) => m.includes('"fotos: leem"')), f.join("\n"));
});

test("o estado esperado do repositório real: migrações + o alinhamento com produção (as quatro políticas dele)", () => {
  const e = estadoEsperado(".");
  assert.ok(e.migracoes.length >= 369);
  assert.ok(e.funcoes.has("public.contem_documento(text)"));
  assert.ok(e.politicas.has('politica:garantias."catalogo de garantias e publico"'), "a política do alinhar-producao");
  assert.ok(e.gatilhos.has("trigger messages_mask_contact on public.messages"));
});

// O primeiro Lab (head 636061f05, run 46472220070) deu três classes de falso alarme; cada uma fica travada aqui.
test("Lab 1 — o nome de uma política entre aspas guarda as maiúsculas no banco; o repositório lê-o em minúsculas: não é deriva", () => {
  const r = { ...repo, politicas: new Set([...repo.politicas, 'politica:profiles."users can view own profile"']) };
  const b = banco();
  b.politicas.push('politica:profiles."Users can view own profile"');
  assert.deepEqual(compararDeriva({ repo: r, banco: b }), []);
});

test("Lab 1 — um drop table leva consigo os gatilhos e as políticas da tabela (0089: reviews, property_reviews, avaliacoes)", () => {
  const e = estadoEsperado(".");
  assert.ok(!e.politicas.has('politica:reviews."avaliações públicas"'), "reviews caiu na 0089");
  assert.ok(!e.politicas.has('politica:property_reviews."avaliações de imóvel públicas"'), "property_reviews caiu na 0089");
  assert.ok(!e.gatilhos.has("trigger trg_avaliacao_valida on public.avaliacoes"), "o gatilho da avaliacoes antiga caiu com ela");
});

test("Lab 1 — as políticas que a 0253 cria por format() (qa_observador: nao escreve) são declaradas, não deriva; outra a mais continua vermelha", () => {
  const b = banco();
  b.politicas.push('politica:agentes."qa_observador: nao escreve (insert)"', 'politica:fotografos."qa_observador: nao escreve (delete)"');
  assert.deepEqual(compararDeriva({ repo, banco: b }), []);
  b.politicas.push('politica:agentes."qa_observador: escreve tudo"');
  assert.ok(compararDeriva({ repo, banco: b }).some((m) => m.includes("escreve tudo")));
  b.politicas.push('politica:agentes."qa_observador: nao escreve (select)"');
  assert.ok(compararDeriva({ repo, banco: b }).some((m) => m.includes("(select)")), "só os três comandos da 0253");
});

// O segundo Lab (head 9f1193c22, run 46474904816) deu sete diferenças, de duas causas; cada uma fica travada aqui.
test("Lab 2 — um ';' dentro de um nome entre aspas não parte a instrução (0244: \"…: a pessoa lê as suas; admin lê todas\")", () => {
  const e = estadoEsperado(".");
  assert.ok(e.politicas.has('politica:fotos_perfil_revisao."fotos_perfil_revisao: a pessoa lê as suas; admin lê todas"'), [...e.politicas].filter((p) => p.includes("fotos_perfil")).join("\n"));
});

test("Lab 2 — as políticas que a 0190 cria por format() (<tabela>_le, <tabela>_le_publico) são declaradas; outra tabela continua vermelha", () => {
  const b = banco();
  for (const t of ["parceiro_servicos", "parceiro_galeria", "parceiro_agenda"]) b.politicas.push(`politica:${t}.${t}_le`, `politica:${t}.${t}_le_publico`);
  assert.deepEqual(compararDeriva({ repo, banco: b }), []);
  b.politicas.push("politica:outra.outra_le");
  assert.ok(compararDeriva({ repo, banco: b }).some((m) => m.includes("outra_le")));
  b.politicas.push("politica:parceiro_agenda.alheia_le");
  assert.ok(compararDeriva({ repo, banco: b }).some((m) => m.includes("alheia_le")), "o nome tem de ser o da própria tabela");
});
