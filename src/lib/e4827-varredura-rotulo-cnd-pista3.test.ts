/*
  Pista 3, remordida do #4827 (cabeça adeddb5ffe): a exceção da varredura para o rótulo do documento CND tinha dois
  mutantes vivos — tirar só a PRIMEIRA ocorrência do rótulo (replace em vez de split) e tirar o excerto do texto
  original com o índice do texto limpo. Estas travas prendem os dois.
  Roda: node --test src/lib/e4827-varredura-rotulo-cnd-pista3.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { achadosNoTexto } from "./varredura-texto.ts";

const vistoria = (t: string) => achadosNoTexto(t).filter((a) => a.includes("vistoria do imóvel"));

test("P3-1: o rótulo do documento sai do texto em TODAS as ocorrências (uma página com dois documentos CND)", () => {
  assert.deepEqual(vistoria("Documento: Conferência do imóvel · CND-1 · Documento: Conferência do imóvel · CND-2"), []);
});

test("P3-2: o achado mostra o trecho certo — o do texto em que a conferência da vistoria foi encontrada", () => {
  const [a] = vistoria("Conferência do imóvel emitida. Abra a conferência de saída amanhã.");
  assert.equal(a, 'termo proibido "conferência (a vistoria do imóvel)": …emitida. Abra a conferência de saída amanhã.…');
});
