/*
  E1261 PR 1 — a marca do aviso da foto e os textos das conferências (ESPEC-E1261 v11, secção 4.1; PRONTIDAO-E1261-PR1-v4,
  secção 2.4; ORDENS-DUET 1332, 1378, 1379 e 1380).
   - a marca (conferencias.aviso_foto_em) nasce com a linha da conferência de ENTRADA, com a chave ligada, nos quatro sítios
     (todos passam por abrirConferencia); a conferência que já existia fica sem marca, e a marca não muda depois (I15, I16);
   - a tela mostra o texto da entrada, às duas partes, quando ainda não há linha ou quando a linha tem a marca (I15–I18);
   - a conferência de saída, só para o proprietário e só no regime dos itens, ganha as duas linhas do lote 23.
  Roda: node --test src/lib/e1261-marca-da-conferencia.test.ts
*/
process.env.NEXT_PUBLIC_CAUCAO_PRAZOS_ATIVA = "on";
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fonteSemComentarios } from "./fonte-sem-comentarios.ts";

const { criarBanco } = await import("./testes/banco-falso.ts");
const { abrirConferencia } = (await import("./data/janela-conferencia.ts")) as unknown as { abrirConferencia: (admin: unknown, p: { contratoId: string; tipo: "entrada" | "saida"; abertaPor: string }) => PromiseLike<unknown> };
const parecer = (await import("./caucao/parecer.ts")) as unknown as Record<string, unknown>;
const ler = (rel: string) => fonteSemComentarios(readFileSync(new URL(rel, import.meta.url), "utf8"));
const C = "c0c0c0c0-0000-4000-8000-0000000000c1";

test("I15. com a chave ligada, a conferência de ENTRADA nasce com a marca; a de saída não; a segunda abertura não a muda", async () => {
  const db = criarBanco({ conferencias: [] });
  await abrirConferencia(db.admin, { contratoId: C, tipo: "entrada", abertaPor: "u1" });
  await abrirConferencia(db.admin, { contratoId: C, tipo: "saida", abertaPor: "u1" });
  const entrada = db.banco.conferencias.find((c) => c.tipo === "entrada")!;
  const saida = db.banco.conferencias.find((c) => c.tipo === "saida")!;
  assert.ok(entrada.aviso_foto_em, "a entrada nasce com a marca");
  assert.equal(saida.aviso_foto_em ?? null, null, "a saída não tem marca");
  const primeira = entrada.aviso_foto_em;
  await new Promise((r) => setTimeout(r, 5));
  await abrirConferencia(db.admin, { contratoId: C, tipo: "entrada", abertaPor: "u2" });
  assert.equal(db.banco.conferencias.filter((c) => c.tipo === "entrada").length, 1);
  assert.equal(entrada.aviso_foto_em, primeira, "não muda depois");
});

test("I16. a conferência de entrada que já existia antes do aviso fica sem marca (o regime antigo)", async () => {
  const db = criarBanco({ conferencias: [{ id: "x", contrato_id: C, tipo: "entrada", aberta_por: "u1", aviso_foto_em: null }] });
  await abrirConferencia(db.admin, { contratoId: C, tipo: "entrada", abertaPor: "u1" });
  assert.equal(db.banco.conferencias[0].aviso_foto_em, null);
});

test("I15 a I18. quando a tela mostra cada texto: a entrada às duas partes (sem linha, ou com a marca); a saída só ao dono, no regime dos itens", () => {
  assert.equal(typeof parecer.avisoFotoNaConferencia, "function", "avisoFotoNaConferencia existe");
  const v = parecer.avisoFotoNaConferencia as (p: { chaveLigada: boolean; entrada: { existe: boolean; marca: string | null }; parte: "proprietario" | "inquilino" | null }) => { entrada: boolean; saida: boolean };
  const MARCA = "2026-09-20T12:00:00.000Z";
  for (const parte of ["proprietario", "inquilino"] as const) {
    assert.deepEqual(v({ chaveLigada: true, entrada: { existe: false, marca: null }, parte }).entrada, true, `${parte}: sem linha, o texto aparece`);
    assert.deepEqual(v({ chaveLigada: true, entrada: { existe: true, marca: MARCA }, parte }).entrada, true, `${parte}: com a marca (I17)`);
    assert.deepEqual(v({ chaveLigada: true, entrada: { existe: true, marca: null }, parte }).entrada, false, `${parte}: a aberta antes do aviso não o mostra (I16)`);
  }
  assert.equal(v({ chaveLigada: true, entrada: { existe: true, marca: MARCA }, parte: "proprietario" }).saida, true, "as duas linhas da saída: o dono, no regime dos itens");
  assert.equal(v({ chaveLigada: true, entrada: { existe: true, marca: MARCA }, parte: "inquilino" }).saida, false, "nunca ao morador");
  assert.equal(v({ chaveLigada: true, entrada: { existe: true, marca: null }, parte: "proprietario" }).saida, false, "no regime antigo, não (sem parecer, nem itens)");
  assert.equal(v({ chaveLigada: true, entrada: { existe: false, marca: null }, parte: "proprietario" }).saida, false, "I18: sem conferência de entrada, o regime antigo");
  assert.deepEqual(v({ chaveLigada: false, entrada: { existe: true, marca: MARCA }, parte: "proprietario" }), { entrada: false, saida: false }, "a chave desligada: nada");
});

test("a tela da conferência: o texto da entrada, as duas linhas da saída (acima da lista e no item do dono sem foto), pela regra pura e pelos textos do coordenador", () => {
  const tela = ler("../components/contrato/conferencia-contrato.tsx");
  assert.match(tela, /tipo === "entrada" && dados\.avisoFoto\?\.entrada && \(\s*<p[^>]*data-testid="conferencia-aviso-foto"[^>]*>\s*\{TEXTO_FOTO_ENTRADA\}/);
  assert.match(tela, /tipo === "saida" && dados\.avisoFoto\?\.saida && \(\s*<p[^>]*data-testid="conferencia-aviso-foto-saida"[^>]*>\s*\{TEXTO_FOTO_SAIDA\}/);
  assert.match(tela, /tipo === "saida" && dados\.avisoFoto\?\.saida && i\.parte === "proprietario" && !i\.fotoUrl && \(\s*<p[^>]*data-testid="item-sem-foto"[^>]*>\s*\{TEXTO_ITEM_SEM_FOTO\}/);
  const leitura = ler("./data/conferencia-actions.ts");
  // ASSERÇÃO ALTERADA (E1419, ORDEM-DUET-2386): a mesma leitura traz também a data das chaves.
  // Asserção alterada (check-in, tela 5 — ordem do Gerente de 15/12/2026; 0421): a mesma leitura traz também o regime.
  assert.match(leitura, /\.from\("conferencias"\)\.select\("id, tipo, aviso_foto_em, chaves_entregues_em, regime"\)\.eq\("contrato_id", contratoId\)/);
  assert.match(leitura, /const avisoFoto = avisoFotoNaConferencia\(\{ chaveLigada: CAUCAO_PRAZOS_ATIVA,/);
});
