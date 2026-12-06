/*
  E1261 PR 3 — o dossiê por versões (lote 28; ESPEC-E1261 v21, 10.5 e 10.10 texto 7; PRONTIDAO-E1261-PR3-v7, 3.1; F30 e F31).
  Versão nova só se a linha do tempo mudou desde a última; senão, entrega a última, com o mesmo ficheiro. Cada versão guarda
  a marca da linha do tempo de que nasceu; nunca é gerada de novo.
  Roda: node --test src/lib/caucao/e1261-dossie-versoes.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";

const V = (await import("./dossie.ts").catch(() => ({}))) as Record<string, unknown>;
type Evento = { em: string; texto: string };
type Ultima = { versao: number; marcaLinhaDoTempo: string; caminho: string } | null;
const marca = (e: Evento[]) => (V.marcaDaLinhaDoTempo as (e: Evento[]) => string)(e);
const decidir = (u: Ultima, m: string) => (V.versaoDoDossie as (u: Ultima, m: string) => { acao: string; versao: number; caminho?: string })(u, m);

const eventos: Evento[] = [
  { em: "2026-11-01T15:00:00.000Z", texto: "Saída do imóvel" },
  { em: "2026-11-02T10:00:00.000Z", texto: "Parecer dado com 2 desconto(s), somando R$ 450,00" },
  { em: "2026-11-04T12:00:00.000Z", texto: "Respostas do morador: 1 aceito(s), 1 contestado(s)" },
];

test("a marca da linha do tempo: a mesma para os mesmos eventos, em qualquer ordem; outra com um evento a mais ou mudado", () => {
  assert.equal(typeof V.marcaDaLinhaDoTempo, "function", "marcaDaLinhaDoTempo existe");
  const a = marca(eventos);
  assert.match(a, /^[0-9a-f]{64}$/, "sha256 em hex");
  assert.equal(marca([...eventos].reverse()), a, "a ordem da leitura não muda a marca");
  assert.notEqual(marca([...eventos, { em: "2026-11-05T09:00:00.000Z", texto: "Proposta de acordo do morador: R$ 300,00" }]), a);
  assert.notEqual(marca([eventos[0], eventos[1], { ...eventos[2], texto: "Respostas do morador: 2 aceito(s), 0 contestado(s)" }]), a);
  assert.notEqual(marca([eventos[0], eventos[1], { ...eventos[2], em: "2026-11-04T12:00:01.000Z" }]), a, "a hora conta");
  // Separadores não se confundem: dois eventos não se fundem num.
  assert.notEqual(marca([{ em: "x", texto: "a|b" }]), marca([{ em: "x|a", texto: "b" }]));
});

test("F30 e F31: a primeira é a versão 1; sem mudança entrega a última com o mesmo ficheiro; com evento novo, a seguinte", () => {
  assert.equal(typeof V.versaoDoDossie, "function", "versaoDoDossie existe");
  const m = marca(eventos);
  assert.deepEqual(decidir(null, m), { acao: "gerar", versao: 1 });
  const ultima = { versao: 3, marcaLinhaDoTempo: m, caminho: "dossie/c1/v3.pdf" };
  assert.deepEqual(decidir(ultima, m), { acao: "entregar", versao: 3, caminho: "dossie/c1/v3.pdf" }, "F30: nada é gerado de novo");
  const nova = marca([...eventos, { em: "2026-11-05T09:00:00.000Z", texto: "Proposta de acordo do morador: R$ 300,00" }]);
  assert.deepEqual(decidir(ultima, nova), { acao: "gerar", versao: 4 }, "F31: a versão seguinte");
});

test("texto 7 do lote 28: cada versão, a recusa e a espera", () => {
  const rot = V.rotuloDaVersaoDoDossie as (p: { geradoEm: string; versao: number }) => string;
  assert.equal(typeof rot, "function", "rotuloDaVersaoDoDossie existe");
  assert.equal(rot({ geradoEm: "2026-12-10T18:05:00.000Z", versao: 2 }), "Dossiê de 10/12/2026 às 15:05 (versão 2)", "a hora de Brasília");
  assert.equal(V.MSG_DOSSIE_FALHOU, "Não foi possível gerar o dossiê agora. Tente de novo em instantes.");
  assert.equal(V.TEXTO_DOSSIE_EM_PREPARACAO, "Dossiê em preparação");
});
