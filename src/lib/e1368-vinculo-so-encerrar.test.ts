/*
  E1368 — decisão 2188 à letra (Gerente, 09/12/2026): com a chave dos parceiros de serviços desligada, o vínculo de
  serviços que já exista só se ENCERRA. A tela mostra só "Encerrar" (sem modo, sem instruções, sem "Salvar") e a ação
  recusa a edição nessas categorias: nada de passar um vínculo antigo para o automático.
  A chave é CATEGORIAS_CONVITE (vazia = desligada); quando os convites voltarem, a categoria convidável volta a editar.
  Roda: node --test src/lib/e1368-vinculo-so-encerrar.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fonteSemComentarios } from "./fonte-sem-comentarios.ts";
import { CATEGORIAS_CONVITE, CATEGORIAS_VINCULO, vinculoEditavel } from "./automacao/pedidos-do-evento.ts";

const SRC = new URL("../", import.meta.url).pathname;
const ler = (rel: string) => fonteSemComentarios(readFileSync(join(SRC, rel), "utf8"));

test("E1368/2188 — com a chave desligada, nenhuma categoria de vínculo se edita", () => {
  assert.deepEqual([...CATEGORIAS_CONVITE], []);
  for (const c of CATEGORIAS_VINCULO) assert.equal(vinculoEditavel(c), false, c);
});

test("E1368/2188 — a regra segue a chave: categoria convidável volta a editar, as outras não", () => {
  assert.equal(vinculoEditavel("limpeza", ["limpeza"]), true);
  assert.equal(vinculoEditavel("lavanderia", ["limpeza"]), false);
  assert.equal(vinculoEditavel("fotografia", []), false);
});

test("E1368/2188 — a tela do vínculo mostra só 'Encerrar' quando a categoria não se edita", () => {
  const t = ler("components/automacao/parceiros-do-imovel.tsx");
  const vinculado = t.slice(t.indexOf("function Vinculado("), t.indexOf("function Convidar("));
  assert.match(vinculado, /const editavel = vinculoEditavel\(v\.categoria\);/);
  const portoes = [...vinculado.matchAll(/\{editavel && \(\s*<>([\s\S]*?)<\/>\s*\)\}/g)];
  assert.ok(portoes.length > 0, "modo, instruções e Salvar ficam atrás de editavel");
  const dentro = portoes.map((g) => g[1]).join("\n");
  assert.match(dentro, /<EscolhaModo /);
  assert.match(dentro, /<Instrucoes /);
  assert.match(dentro, /salvar-vinculo-/);
  const fora = portoes.reduce((acc, g) => acc.replace(g[0], ""), vinculado);
  assert.doesNotMatch(fora, /<EscolhaModo |<Instrucoes |salvar-vinculo-|onClick=\{salvar\}/);
  assert.match(fora, /testid=\{`encerrar-vinculo-\$\{v\.categoria\}`\}/);
});

test("E1368/2188 — a ação recusa editar modo e instruções nessas categorias, antes de gravar", () => {
  const a = ler("lib/automacao/acoes.ts");
  const ini = a.indexOf("export async function atualizarVinculo(");
  const corpo = a.slice(ini, a.indexOf("export async function encerrarVinculo("));
  const recusa = corpo.indexOf('if (!vinculoEditavel(v.categoria)) return { ok: false, erro: "Este vínculo não aceita mudanças agora. Você pode encerrá-lo." };');
  assert.ok(recusa > 0, "a recusa existe");
  assert.ok(recusa < corpo.indexOf("validarModoInstrucoes("), "a recusa vem antes de validar");
  assert.ok(recusa < corpo.indexOf('.from("imovel_parceiros").update('), "a recusa vem antes de gravar");
  assert.ok(recusa > corpo.indexOf("Vínculo não encontrado."), "depois de achar o vínculo do dono");
});
