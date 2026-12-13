// Minha conta F4c (E1464): o dono vê, dentro do pedido, a ficha dos pets escolhidos — só para pedido do mural dele.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const ler = (p: string) => readFileSync(new URL(`../../../${p}`, import.meta.url), "utf8");
const corpo = (src: string, nome: string) => {
  const i = src.indexOf(nome);
  assert.ok(i >= 0, nome);
  return src.slice(i, src.indexOf("\n}\n", i));
};

test("FPP-1 a leitura do dono: só pedido do mural dele, os pets do próprio inquilino, links de 10 minutos, nunca o id do inquilino", () => {
  const s = ler("src/lib/data/pets-pedido.ts");
  assert.match(s, /^"use server";/);
  const f = corpo(s, "export async function fichaPetsDoPedido(");
  assert.match(f, /await sessao\.rpc\("pedidos_mural"\)/);
  assert.match(f, /if \(erroMural \|\| !\(\(mural \?\? \[\]\) as \{ id: string \}\[\]\)\.some\(\(p\) => String\(p\.id\) === pedidoId\)\) return vazio;/);
  assert.match(f, /\.from\("pedidos_moradia"\)\.select\("inquilino_id, pets, pets_ids"\)\.eq\("id", pedidoId\)\.maybeSingle\(\)/);
  assert.match(f, /if \(!ped \|\| ped\.pets !== true\) return vazio;/);
  assert.match(f, /\.from\("pets_inquilino"\)\s*\.select\("id, nome, especie, porte, raca, observacoes, fotos, carteira_vacina, peso_kg, vacinas_em_dia, carteira_valida_ate"\)\s*\.eq\("user_id", ped\.inquilino_id\)\s*\.in\("id", petsIds\)/);
  assert.match(f, /caminhoFotoPetValido\(c, ped\.inquilino_id\)/);
  assert.match(f, /createSignedUrls\(caminhos, PRAZO_LINK_FICHA_PET_S\)/);
  assert.match(f, /petsDoPedidoNaOrdem\(petsIds,/);
  assert.match(f, /vacinacao: estadoVacinacao\(/);
  assert.doesNotMatch(f.slice(f.indexOf("return {")), /inquilino_id/);
});

test("FPP-2 o mural do dono conta os pets da ficha e o cartão abre a ficha", () => {
  const a = ler("src/lib/data/pedidos-actions.ts");
  assert.match(a, /pets_na_ficha: number;/);
  assert.match(a, /\.select\("id, inquilino_id, pets_ids"\)\.in\("id", linhas\.map/);
  assert.match(a, /pets_na_ficha: p\.pets === true && p\.encerrado !== true \? \(petsNaFicha\.get\(id\) \?\? 0\) : 0,/);
  const c = ler("src/app/(dashboard)/dashboard/pedidos-cidade/pedidos-dono-client.tsx");
  assert.match(c, /\{p\.pets_na_ficha > 0 && <FichaPetPedido pedidoId=\{p\.id\} quantidade=\{p\.pets_na_ficha\} \/>\}/);
  const k = ler("src/components/pets/ficha-pet-pedido.tsx");
  assert.match(k, /fichaPetsDoPedido\(pedidoId\)/);
  assert.match(k, /data-testid="ficha-pet-pedido"/);
  assert.match(k, /\{TEXTO_FICHA_PEDIDO_INDISPONIVEL\}/);
  assert.match(k, /\{TEXTO_VALIDADE_PARA_O_DONO\}/);
  assert.match(k, /data-testid="ficha-pet-pedido-vacinacao"/);
});
