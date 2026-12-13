// Minha conta F4b (E1464): o seletor do pet da conta no pedido de moradia. Regras puras.
// Roda: node --test --experimental-strip-types src/lib/pedidos/pets-do-pedido.test.ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { MAX_PETS_PEDIDO, porteDoPedidoPelosPets, validarPetsDoPedido, TEXTO_SELETOR_PETS, TEXTO_SEM_FICHA } from "./pets-do-pedido.ts";

const A = "11111111-1111-4111-8111-111111111111";
const B = "22222222-2222-4222-8222-222222222222";
const C = "33333333-3333-4333-8333-333333333333";
const X = "99999999-9999-4999-8999-999999999999";
const meus = [
  { id: A, porte: "P" as const },
  { id: B, porte: "G" as const },
  { id: C, porte: "M" as const },
];

test("PP-1 o porte do pedido é o maior porte dos pets escolhidos; sem pets, nenhum", () => {
  assert.equal(porteDoPedidoPelosPets(["P"]), "pequeno");
  assert.equal(porteDoPedidoPelosPets(["P", "M"]), "medio");
  assert.equal(porteDoPedidoPelosPets(["M", "G", "P"]), "grande");
  assert.equal(porteDoPedidoPelosPets([]), null);
});

test("PP-2 só pets da própria conta, sem repetir, até 3; o porte sai da ficha", () => {
  assert.equal(MAX_PETS_PEDIDO, 3);
  assert.deepEqual(validarPetsDoPedido([A, C], { pets: true, meus }), { ok: true, petsIds: [A, C], portePet: "medio" });
  assert.deepEqual(validarPetsDoPedido([B], { pets: true, meus }), { ok: true, petsIds: [B], portePet: "grande" });
  assert.deepEqual(validarPetsDoPedido([A, X], { pets: true, meus }), { ok: false, error: "Escolha só pets da sua conta." });
  assert.deepEqual(validarPetsDoPedido([A, A], { pets: true, meus }), { ok: false, error: "Escolha cada pet uma vez." });
  assert.deepEqual(validarPetsDoPedido([A, B, C, A], { pets: true, meus }), { ok: false, error: "Até 3 pets por pedido." });
  assert.deepEqual(validarPetsDoPedido(["nao-e-uuid"], { pets: true, meus }), { ok: false, error: "Escolha só pets da sua conta." });
  assert.deepEqual(validarPetsDoPedido("lixo", { pets: true, meus }), { ok: false, error: "Escolha só pets da sua conta." });
});

test("PP-3 sem a escolha, nada muda (o porte digitado continua); 'Vou com pet' desligado limpa a escolha", () => {
  assert.deepEqual(validarPetsDoPedido(undefined, { pets: true, meus }), { ok: true, petsIds: [], portePet: undefined });
  assert.deepEqual(validarPetsDoPedido([], { pets: true, meus }), { ok: true, petsIds: [], portePet: undefined });
  assert.deepEqual(validarPetsDoPedido([A], { pets: false, meus }), { ok: true, petsIds: [], portePet: undefined });
});

test("PP-4 os textos não prometem o que esta fatia não faz", () => {
  assert.equal(TEXTO_SELETOR_PETS, "Escolha os pets da sua conta que vão com você. O porte vem da ficha.");
  assert.equal(TEXTO_SEM_FICHA, "Tem a ficha do pet na conta? Cadastre-a no seu perfil para escolher aqui.");
});

test("PP-5 (F4c) a ficha no pedido segue a ordem da escolha e ignora o pet que já saiu da conta", async () => {
  const { petsDoPedidoNaOrdem, rotuloFichaPetsPedido, TEXTO_FICHA_PEDIDO_INDISPONIVEL } = await import("./pets-do-pedido.ts");
  const linhas = [{ id: B, nome: "Luna" }, { id: A, nome: "Thor" }];
  assert.deepEqual(petsDoPedidoNaOrdem([A, X, B], linhas).map((l) => l.nome), ["Thor", "Luna"]);
  assert.deepEqual(petsDoPedidoNaOrdem([], linhas), []);
  assert.equal(rotuloFichaPetsPedido(1), "Ver a ficha do pet");
  assert.equal(rotuloFichaPetsPedido(2), "Ver a ficha dos 2 pets");
  assert.equal(rotuloFichaPetsPedido(0), null);
  assert.equal(TEXTO_FICHA_PEDIDO_INDISPONIVEL, "A ficha do pet não está disponível para este pedido.");
});
