/*
  P1 — "Pedir ajuda para publicar" (/para-proprietarios) leva direto ao formulário "Publicamos para você" do Passo 1, sem as
  5 telas de qualificação (opcionais por desenho), por uma rota interna fixa que o mecanismo de destino depois do login já
  preserva. Nenhum ficheiro de login é alterado: o teste só USA `destinoAposLogin` para provar que o destino sobrevive.
  Roda: node --test src/lib/anuncio/p1-pedir-ajuda.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { DESTINO_PEDIR_AJUDA, pediuAjudaNaUrl } from "./pedir-ajuda.ts";
import { destinoAposLogin } from "../destino-login.ts";
import { etapaDaUrl } from "../etapas-anuncio.ts";
import { ETAPA } from "./etapas-ids.ts";

const ler = (p: string) => readFileSync(new URL(`../../${p}`, import.meta.url), "utf8");
const proprietarios = ler("app/(public)/para-proprietarios/page.tsx");
const assistente = ler("app/(dashboard)/dashboard/imoveis/novo/page.tsx");
const atalhos = ler("app/(dashboard)/dashboard/imoveis/novo/etapa-onde-fica.tsx");

test("P1: o botão 'Pedir ajuda para publicar' usa o destino fixo (não o cadastro solto)", () => {
  const i = proprietarios.indexOf('data-testid="proprietarios-pedir-ajuda"');
  assert.ok(i > 0);
  const tag = proprietarios.slice(proprietarios.lastIndexOf("<ButtonLink", i), i);
  assert.match(tag, /href=\{DESTINO_PEDIR_AJUDA\}/);
  assert.doesNotMatch(tag, /href="\/dashboard\/imoveis\/novo"/);
});

test("P1: o destino é uma rota interna fixa e sobrevive ao login sem mudar", () => {
  assert.match(DESTINO_PEDIR_AJUDA, /^\/dashboard\/imoveis\/novo\?/);
  assert.doesNotMatch(DESTINO_PEDIR_AJUDA, /:\/\/|^\/\//);
  const u = new URL(DESTINO_PEDIR_AJUDA, "https://x.invalid");
  assert.equal(destinoAposLogin(u.pathname, u.search), DESTINO_PEDIR_AJUDA);
});

test("P1: o destino salta a qualificação (etapa na URL = Passo 1) e pede o formulário aberto", () => {
  const u = new URL(DESTINO_PEDIR_AJUDA, "https://x.invalid");
  assert.equal(etapaDaUrl(u.searchParams.get("etapa")), ETAPA.tipo);
  assert.equal(ETAPA.tipo, 0);
  assert.equal(pediuAjudaNaUrl(u.searchParams.get("ajuda")), true);
});

test("P1: só 'ajuda=1' abre o formulário; ausência ou outro valor, não", () => {
  for (const v of [null, undefined, "", "0", "sim", "true", "11"]) assert.equal(pediuAjudaNaUrl(v), false, String(v));
});

// MUDANÇA DECLARADA (E1328, etapa D — Passo 1, regra W-1): a ajuda é o grupo fechado "Pedir ajuda para publicar" do
// Passo 1 (AtalhoAjuda, o formulário já aberto dentro dele); o sinal ?ajuda=1 abre o grupo e a tela rola até ele.
test("P1: o Passo 1 abre o formulário com o sinal; sem o sinal, segue fechado; só no cadastro novo", () => {
  const corpo = atalhos.slice(atalhos.indexOf("export function AtalhoAjuda"));
  assert.match(corpo, /const ajudaAberta = pediuAjudaNaUrl\(useSearchParams\(\)\.get\("ajuda"\)\);/);
  assert.match(corpo, /if \(ajudaAberta\) caixa\.current\?\.scrollIntoView/);
  assert.match(corpo, /<AjudaPublicar abertoInicial \/>/); // o formulário segue no Passo 1, no grupo da ajuda
  // O grupo da ajuda: aberto com o sinal, fechado sem ele; os atalhos (e o formulário) só no cadastro novo.
  assert.match(assistente, /\{ id: "ajuda", titulo: TIPO\.grupos\.ajuda, aberto: pediuAjudaNaUrl\(searchParams\.get\("ajuda"\)\), conteudo: <AtalhoAjuda \/> \}/);
  assert.match(assistente, /\.\.\.\(editingId\s*\? \[\]\s*: \[/);
});
