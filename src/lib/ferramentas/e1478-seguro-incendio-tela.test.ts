/*
  E1478 (Pista 4, ronda 6 sobre a F0, tela 20 "Seguro incêndio"): falta só "Avisem-me quando abrir" (o botão contornado
  em largura total) e a frase de finalidade. Sem promessa do que não existe (regra do E1472 em paginas.ts): o pedido fica
  anotado neste aparelho, como o "Avise-me" do cartão em Pagamentos, e a confirmação diz só isso.
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { SEGURO_EM_ESTRUTURACAO, AVISE_SEGURO, AVISE_SEGURO_ANOTADO, CTX_SEGURO, CHAVE_AVISE_SEGURO } from "./paginas.ts";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";

const ler = (p: string) => readFileSync(p, "utf8");

test("S1 os textos da tela 20", () => {
  assert.equal(CTX_SEGURO, "Proteção contra incêndio do imóvel, contratada via parceiro.");
  assert.equal(AVISE_SEGURO, "Avisem-me quando abrir");
  assert.equal(SEGURO_EM_ESTRUTURACAO.selo, "Em estruturação");
});

test("S2 a confirmação não promete aviso que não existe: diz que ficou anotado neste aparelho", () => {
  assert.match(AVISE_SEGURO_ANOTADO, /neste aparelho/);
  assert.doesNotMatch(AVISE_SEGURO_ANOTADO, /avisaremos|e-mail|notifica/i);
  assert.equal(CHAVE_AVISE_SEGURO, "vivanomads-seguro-incendio-interesse");
});

test("S3 a página: a frase de finalidade e o botão em largura total, que vira a confirmação", () => {
  const t = fonteSemComentarios(ler("src/app/(dashboard)/dashboard/ferramentas/seguro-incendio/page.tsx"));
  assert.match(t, /subtitle=\{CTX_SEGURO\}/);
  assert.match(t, /<AviseSeguro \/>/);
  const a = fonteSemComentarios(ler("src/app/(dashboard)/dashboard/ferramentas/seguro-incendio/avise-seguro.tsx"));
  assert.match(a, /useLocalStorageBruto\(CHAVE_AVISE_SEGURO\)/);
  assert.match(a, /gravarLocalStorageBruto\(CHAVE_AVISE_SEGURO, "1"\)/);
  assert.match(a, /className="[^"]*w-full[^"]*"/);
  assert.match(a, /data-testid="seguro-incendio-avise"/);
  assert.match(a, /\{AVISE_SEGURO_ANOTADO\}/);
});
