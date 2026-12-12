/*
  Vistoria guiada — o lado do SITE da ponte "abrir-vistoria" (o aplicativo já a escuta: Viva-Nomads-App, src/vistoria/
  pedido.ts e chave.ts). Mede:
   1. a chave do piloto no site: a MESMA variável e o mesmo formato do app (VISTORIA_CONTAS_PILOTO, ids separados por
      vírgula ou espaço; um pedaço torto deita a lista toda fora); sem a variável, desligada; só no servidor;
   2. a mensagem: exatamente { tipo: "abrir-vistoria", fluxo: "entrada" | "saida", conta } — o que pedidoDeVistoria aceita;
   3. o botão: só com a chave e só dentro do app (a casca com ReactNativeWebView); sem a chave, a página da estadia não
      desenha nada novo.
  Roda: node --test src/lib/vistoria-guiada/e2410-ponte-abrir-vistoria.test.ts
*/
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { FLUXOS_DA_VISTORIA, contaDoPilotoDaVistoria, contasDoPiloto, mensagemAbrirVistoria } from "./ponte-app.ts";

const ler = (p: string) => readFileSync(new URL(`../../../${p}`, import.meta.url), "utf8");
const U = "8b1f0c2e-1d2a-4c3b-9e8f-0a1b2c3d4e5f";

test("chave: sem a variável (ou vazia), desligada para qualquer conta", () => {
  for (const v of [undefined, "", "   ", " , "]) {
    assert.deepEqual(contasDoPiloto(v), []);
    assert.equal(contaDoPilotoDaVistoria(v, U), null);
  }
});

test("chave: a conta da lista passa; a de fora, não; sem sessão, não", () => {
  const lista = `outra-conta, ${U}  terceira`;
  assert.deepEqual(contasDoPiloto(lista), ["outra-conta", U, "terceira"]);
  assert.equal(contaDoPilotoDaVistoria(lista, U), U);
  assert.equal(contaDoPilotoDaVistoria(lista, "8b1f0c2e-0000-4c3b-9e8f-0a1b2c3d4e5f"), null);
  assert.equal(contaDoPilotoDaVistoria(lista, null), null);
  assert.equal(contaDoPilotoDaVistoria(lista, undefined), null);
});

test("chave: um pedaço torto deita a lista toda fora (como no app)", () => {
  for (const torta of [`${U},conta;drop`, `${U} <script>`, `${U},${"a".repeat(65)}`, `${U},conta.com.ponto`]) {
    assert.deepEqual(contasDoPiloto(torta), [], torta);
    assert.equal(contaDoPilotoDaVistoria(torta, U), null, torta);
  }
});

test("chave: o id da sessão também tem de ser limpo (nunca vai torto na mensagem)", () => {
  assert.equal(contaDoPilotoDaVistoria("a b", "a b"), null);
});

test("mensagem: exatamente o contrato do app, para os dois fluxos", () => {
  assert.deepEqual([...FLUXOS_DA_VISTORIA], ["entrada", "saida"]);
  assert.equal(mensagemAbrirVistoria("entrada", U), JSON.stringify({ tipo: "abrir-vistoria", fluxo: "entrada", conta: U }));
  assert.deepEqual(JSON.parse(mensagemAbrirVistoria("saida", U)), { tipo: "abrir-vistoria", fluxo: "saida", conta: U });
});

test("servidor: a lista lê-se só no servidor (sem NEXT_PUBLIC_) e a página da estadia só desenha o botão com a chave", () => {
  const ponte = ler("src/lib/vistoria-guiada/ponte-app.ts");
  assert.doesNotMatch(ponte, /NEXT_PUBLIC_/);
  assert.doesNotMatch(ponte, /^"use client"/m);
  const servidor = ler("src/lib/vistoria-guiada/ponte-app-servidor.ts");
  assert.match(servidor, /^import "server-only";/m);
  assert.match(servidor, /const lista = process\.env\.VISTORIA_CONTAS_PILOTO;\n\s*if \(!lista\?\.trim\(\)\) return null;/);
  assert.match(servidor, /return contaDoPilotoDaVistoria\(lista, data\.user\?\.id\);/);
  const pagina = ler("src/app/(dashboard)/dashboard/estadia/[contratoId]/page.tsx");
  assert.match(pagina, /const contaVistoria = await contaDoPilotoDaVistoriaNaSessao\(\);/);
  assert.match(pagina, /\{contaVistoria && <AbrirVistoriaNoApp conta=\{contaVistoria\} \/>\}/);
  assert.equal((pagina.match(/<AbrirVistoriaNoApp /g) ?? []).length, 1, "um só sítio, sempre atrás da chave");
});

test("cliente: o botão só existe dentro do app e manda a mensagem pela casca", () => {
  const c = ler("src/components/estadia/abrir-vistoria-no-app.tsx");
  assert.match(c, /^"use client";/);
  assert.match(c, /if \(!noApp\) return null;/);
  assert.match(c, /enviar=\{\(m\) => \(window as unknown as Casca\)\.ReactNativeWebView\?\.postMessage\(m\)\}/);
  assert.match(c, /onClick=\{\(\) => enviar\(mensagemAbrirVistoria\(fluxo, conta\)\)\}/);
  assert.doesNotMatch(c, /VISTORIA_CONTAS_PILOTO|process\.env/, "a lista nunca vai para o cliente");
});
