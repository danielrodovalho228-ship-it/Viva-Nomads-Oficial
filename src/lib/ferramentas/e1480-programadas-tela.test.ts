/*
  E1480 (Pista 4, ronda 6 sobre a F0, tela 22 "Mensagens programadas"): a tabela das 3 mensagens sempre à vista (7 dias
  antes: Preparar a chegada · No dia da entrada: Bem-vindo e vistoria · No dia da saída: Conferência e caução), a regra
  do silêncio e da edição por contrato, e "Ver em Contratos" em largura total. Sem estadia, a tabela continua (o vazio
  fica por baixo, sem "Ver interessados").
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { linhasProgramadas, CTX_PROGRAMADAS, SECAO_PROGRAMADAS, NOTA_PROGRAMADAS, CTA_PROGRAMADAS, HREF_CONTRATOS } from "./programadas-tela.ts";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";

const ler = (p: string) => readFileSync(p, "utf8");

test("P1 as três mensagens, na ordem e com os momentos da regra (MODELOS)", () => {
  assert.deepEqual(linhasProgramadas(), [
    { quando: "7 dias antes da entrada", assunto: "Preparar a chegada" },
    { quando: "No dia da entrada", assunto: "Bem-vindo e vistoria" },
    { quando: "No dia da saída", assunto: "Conferência e caução" },
  ]);
});

test("P2 os textos da tela 22", () => {
  assert.equal(CTX_PROGRAMADAS, "As mensagens de cada estadia, enviadas sozinhas nas datas certas.");
  assert.equal(SECAO_PROGRAMADAS, "Em cada estadia, pelos Contratos");
  assert.equal(NOTA_PROGRAMADAS, "Nada é enviado entre as 22h e as 7h. Você edita o texto de cada mensagem por contrato.");
  assert.equal(CTA_PROGRAMADAS, "Ver em Contratos");
  assert.equal(HREF_CONTRATOS, "/dashboard/contratos");
});

// ASSERÇÃO ALTERADA (F0-5, Pista 4, 14/12): sem o estado vazio ilustrado; a lista das estadias só aparece quando há.
test("P3 a página: a tabela antes de tudo, o botão em largura total, e nenhum vazio ilustrado", () => {
  const t = fonteSemComentarios(ler("src/app/(dashboard)/dashboard/ferramentas/mensagens-programadas/page.tsx"));
  assert.match(t, /subtitle=\{CTX_PROGRAMADAS\}/);
  assert.match(t, /linhasProgramadas\(\)\.map\(/);
  assert.match(t, /data-testid="programadas-tabela"/);
  assert.ok(t.indexOf('data-testid="programadas-tabela"') < t.indexOf("contratos.length > 0 && ("), "a tabela vem antes das estadias");
  assert.match(t, /\{NOTA_PROGRAMADAS\}/);
  assert.match(t, /href=\{HREF_CONTRATOS\}[^>]*className="[^"]*w-full/);
  assert.doesNotMatch(t, /Ver interessados/);
});
