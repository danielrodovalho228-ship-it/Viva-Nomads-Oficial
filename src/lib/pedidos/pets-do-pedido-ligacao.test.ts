// Minha conta F4b (E1464): a ligação do seletor do pet da conta no pedido (servidor, formulário e migração 0416).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";

const ler = (p: string) => readFileSync(new URL(`../../../${p}`, import.meta.url), "utf8");
const corpo = (src: string, nome: string) => {
  const i = src.indexOf(nome);
  assert.ok(i >= 0, nome);
  return src.slice(i, src.indexOf("\n}\n", i));
};

test("PPL-1 o servidor confere os pets na conta da sessão, antes de gravar, ao publicar e ao editar", () => {
  const a = ler("src/lib/data/pedidos-actions.ts");
  assert.match(a, /petsIds\?: string\[\];/);
  const h = corpo(a, "async function petsDoPedidoNoServidor(");
  assert.match(h, /if \(!input\.pets \|\| !Array\.isArray\(input\.petsIds\) \|\| input\.petsIds\.length === 0\) return \{ ok: true, colunas: \{ pets_ids: \[\] \} \};/);
  assert.match(h, /\.from\("pets_inquilino"\)\.select\("id, porte"\)\.eq\("user_id", userId\)/);
  assert.match(h, /if \(error\) return \{ ok: false, error: "Não foi possível ler os seus pets agora\. Tente de novo\." \};/);
  assert.match(h, /validarPetsDoPedido\(input\.petsIds, \{ pets: true, meus: \(data \?\? \[\]\) as/);
  assert.match(h, /colunas: v\.portePet \? \{ pets_ids: v\.petsIds, porte_pet: v\.portePet \} : \{ pets_ids: v\.petsIds \}/);
  for (const nome of ["export async function criarPedido(", "export async function editarPedido("]) {
    const f = corpo(a, nome);
    const i = f.indexOf("await petsDoPedidoNoServidor(supabase, user.id, input)");
    assert.ok(i > 0, `${nome} confere os pets`);
    assert.ok(i < f.indexOf('.from("pedidos_moradia")\n    .update(') || f.indexOf(".insert(") > i, `${nome}: antes de gravar`);
    assert.match(f, /\.\.\.colunasDoPedido\(input, val\.v\), \.\.\.petsDoPedido\.colunas/);
  }
});

test("PPL-2 o formulário: os pets da conta (só com 'Vou com pet'), o porte da ficha e a edição", () => {
  const p = ler("src/app/(public)/pedidos/novo/page.tsx");
  assert.match(p, /import \{ meusPets, type PetSalvo \} from "@\/lib\/data\/pets-ficha-actions";/);
  assert.match(p, /data-testid="pedido-pets-da-conta"/);
  assert.match(p, /data-testid=\{`pedido-pet-da-conta-\$\{pt\.nome\}`\}/);
  assert.match(p, /petsIds: pets \? petsIds : \[\],/);
  assert.match(p, /portePet: pets \? \(porteDaFicha \?\? \(portePet \|\| null\)\) : null,/);
  assert.match(p, /const porteDaFicha = porteDoPedidoPelosPets\(/);
  assert.match(p, /\{porteDaFicha \? \(/);
  assert.match(p, /setPetsIds\(\(\(p\.pets_ids as string\[\] \| null\) \?\? \[\]\)\.slice\(0, MAX_PETS_PEDIDO\)\);/);
  assert.match(p, /\{TEXTO_SEM_FICHA\}/);
  assert.match(p, /\{TEXTO_SELETOR_PETS\}/);
});

test("PPL-3 a migração 0416: pets_ids com até 3, o aplicar registado e o rollback", () => {
  const m = ler("supabase/migrations/0416_pedido_pets_da_conta_e1464.sql");
  assert.match(m, /add column if not exists pets_ids uuid\[\] not null default '\{\}';/);
  assert.match(m, /check \(cardinality\(pets_ids\) <= 3\)/);
  const ap = ler("supabase/producao/aplicar-0416.sql");
  assert.ok(ap.includes("begin;") && ap.trimEnd().endsWith("commit;"));
  assert.match(ap, /select '20261212000416', '0416_pedido_pets_da_conta_e1464'\nwhere not exists/);
  assert.ok(existsSync(new URL("../../../supabase/producao/rollback/0416_rollback.sql", import.meta.url)));
});
