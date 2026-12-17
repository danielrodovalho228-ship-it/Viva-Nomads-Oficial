/*
  Pista 3, mordida do #4830 (V1-documentos, cabeça 2a4ae9161e): as travas V1D provam a regra do corte nas funções puras,
  mas não as duas portas de servidor que lhes dão a data — o pacote de provas registado (pacote-provas.ts) e a lista de
  emitidos do admin (emitidos-actions.ts). Sem a data, o pacote real diria "CONFERÊNCIAS" para sempre e a lista mostraria
  "Conferência" num CND emitido depois do corte; nenhum teste caía. Estas travas prendem as duas portas.
  Roda: node --test src/lib/fiscal/e4830-corte-nas-portas-pista3.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";

const plano = (p: string) => fonteSemComentarios(readFileSync(p, "utf8")).replace(/\s+/g, " ");

test("P3-1: o pacote de provas registado passa ao conteúdo o instante da emissão (o mesmo do cabeçalho)", () => {
  const f = plano("src/lib/fiscal/pacote-provas.ts");
  assert.match(f, /const emitidoEm = new Date\(\)\.toISOString\(\);/);
  assert.ok(
    f.includes("conteudoPacoteProvas(dados, { cabecalho: { numero: numeroExibido(numero, versao), emitidoEm: emitidoEmBrasilia(emitidoEm), conferir: linhaConferir(SITE_URL, codigo) }, contrato, emitidoEmIso: emitidoEm, })"),
    "o registo do pacote leva emitidoEmIso: emitidoEm",
  );
});

test("P3-2: a lista de emitidos do admin escolhe o rótulo pela data de emissão de cada documento", () => {
  const f = plano("src/lib/data/emitidos-actions.ts");
  assert.ok(f.includes("tipoRotulo: rotuloDoPrefixo(l.prefixo, l.emitido_em) ?? l.tipo,"), "rotuloDoPrefixo com l.emitido_em");
  assert.doesNotMatch(f, /PREFIXOS\[l\.prefixo/);
});
