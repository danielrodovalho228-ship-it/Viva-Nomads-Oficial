/*
  Minha conta F1 — conta e perfil (regras PURAS).
  Roda: node --test --experimental-strip-types src/lib/conta/minha-conta.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  linhaContato,
  linhaIdentidadeDoTopo,
  linhasComoMeVeem,
  mesAnoBR,
  naVivaDesde,
  textoAvaliacao,
  TEXTO_FOTO_CONVITE,
  TEXTO_NUNCA_APARECE,
  TEXTO_PERFIL_QUEM_VE,
} from "./minha-conta.ts";

test("MC-1 'Na Viva desde' e o mês por extenso, no fuso de Brasília", () => {
  assert.equal(naVivaDesde("2026-03-10T12:00:00Z"), "Na Viva desde 2026");
  // 1 de janeiro às 01h UTC ainda é 31 de dezembro em Brasília.
  assert.equal(naVivaDesde("2026-01-01T01:00:00Z"), "Na Viva desde 2025");
  assert.equal(naVivaDesde(null), null);
  assert.equal(naVivaDesde("lixo"), null);
  assert.equal(mesAnoBR("2027-11-18T15:00:00Z"), "novembro de 2027");
  assert.equal(mesAnoBR("2027-12-01T01:00:00Z"), "novembro de 2027");
});

test("MC-2 a linha da identidade no topo: só o confirmado se afirma; o resto é convite; falha não inventa nada", () => {
  assert.deepEqual(linhaIdentidadeDoTopo({ estado: "confirmada", validoAte: "2027-11-18T15:00:00Z" }), {
    texto: "Identidade confirmada · até novembro de 2027",
    confirmada: true,
    href: null,
  });
  const vencida = linhaIdentidadeDoTopo({ estado: "vencida", validoAte: null });
  assert.equal(vencida?.confirmada, false);
  assert.match(vencida!.texto, /por confirmar/);
  assert.ok(vencida!.href);
  assert.equal(linhaIdentidadeDoTopo({ estado: "em_breve", validoAte: null })?.confirmada, false);
  assert.equal(linhaIdentidadeDoTopo({ estado: "indisponivel", validoAte: null }), null);
  assert.equal(linhaIdentidadeDoTopo(null), null);
  // Confirmada sem validade conhecida: afirma sem inventar data.
  assert.equal(linhaIdentidadeDoTopo({ estado: "confirmada", validoAte: null })?.texto, "Identidade confirmada");
});

test("MC-3 o contacto no perfil: verificado ou por verificar, e nunca um vazio mudo", () => {
  assert.equal(linhaContato("marina@exemplo.com", true), "marina@exemplo.com · verificado");
  assert.equal(linhaContato("(34) 90000-0000", false), "(34) 90000-0000 · por verificar");
  assert.equal(linhaContato("  ", true), "Não informado");
});

test("MC-4 a avaliação: média com vírgula e o número de estadias; sem avaliações, dito", () => {
  assert.equal(textoAvaliacao({ media: 5, n: 1 }), "5,0 · de 1 estadia");
  assert.equal(textoAvaliacao({ media: 4.75, n: 3 }), "4,8 · de 3 estadias");
  assert.equal(textoAvaliacao({ media: 0, n: 0 }), "Ainda sem avaliações");
});

test("MC-5 como os outros me veem: identidade só se confirmada; resposta só se houver; nunca contactos", () => {
  const base = { identidadeConfirmada: true, resposta: { taxa: 90, tempo: "em cerca de 2 horas" }, avaliacoes: { media: 5, n: 1 } };
  assert.deepEqual(linhasComoMeVeem(base), [
    { rotulo: "Identidade", valor: "Confirmada" },
    { rotulo: "Responde", valor: "em cerca de 2 horas" },
    { rotulo: "Avaliação", valor: "5,0 · de 1 estadia" },
  ]);
  const sem = linhasComoMeVeem({ identidadeConfirmada: false, resposta: null, avaliacoes: { media: 0, n: 0 } });
  assert.deepEqual(sem, [{ rotulo: "Avaliação", valor: "Ainda sem avaliações" }]);
  const semRespostas = linhasComoMeVeem({ identidadeConfirmada: false, resposta: { taxa: 0, tempo: "sem respostas ainda" }, avaliacoes: { media: 0, n: 0 } });
  assert.equal(semRespostas.length, 1);
  assert.match(TEXTO_NUNCA_APARECE, /e-mail.*telefone.*documentos.*dados fiscais/);
  assert.match(TEXTO_PERFIL_QUEM_VE, /nunca aparecem a ninguém/);
  assert.match(TEXTO_FOTO_CONVITE, /convite, nunca uma obrigação/);
});
