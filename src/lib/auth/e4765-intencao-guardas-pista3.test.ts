/*
  Trava Pista 3 (#4765, E1486 peça 1): as três guardas da tela nova que nenhum teste prendia na cabeça 946d1cfbb.
   G1 (P13)  quem já respondeu (ou "Agora não") nunca revê a tela: segue para o destino.
   G2 (P15)  um segundo toque enquanto grava não grava de novo (os dois cartões e o "Agora não" partilham o mesmo concluir).
   G3 (P17)  a falha ao gravar aparece ao dono, num alerta, e a tela destrava para tentar de novo.
  Roda: node --test src/lib/auth/e4765-intencao-guardas-pista3.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";

const ler = (rel: string) => fonteSemComentarios(readFileSync(new URL(`../../../${rel}`, import.meta.url), "utf8"));

test("G1: com a intenção já respondida, a página segue para o destino antes de desenhar os cartões", () => {
  const pagina = ler("src/app/auth/intencao/page.tsx");
  const guarda = pagina.indexOf("if (intencao !== null) redirect(destino);");
  assert.ok(guarda > 0, "a guarda da intenção já respondida");
  assert.ok(guarda < pagina.indexOf("return <EscolhaIntencaoEntrada"), "antes de desenhar a tela");
});

test("G2 e G3: um só toque grava, e a falha aparece e destrava", () => {
  const tela = ler("src/components/auth/escolha-intencao.tsx");
  const corpo = tela.slice(tela.indexOf("async function concluir(cartao"), tela.indexOf("window.location.assign(alvo.destino);"));
  assert.match(corpo, /^async function concluir\(cartao: CartaoPrimeiroAcesso \| null\) \{\s*if \(salvando\) return;\s*setSalvando\(true\);/);
  assert.match(corpo, /if \(!r\.ok\) \{\s*setErro\(r\.error \?\? "Não foi possível salvar agora\."\);\s*setSalvando\(false\);\s*return;\s*\}/);
  const entrada = tela.slice(tela.indexOf("export function EscolhaIntencaoEntrada"), tela.indexOf("export function MinhaIntencao"));
  assert.match(entrada, /\{erro && \(\s*<p role="alert"[^>]*>\s*\{erro\}\s*<\/p>\s*\)\}/);
});
