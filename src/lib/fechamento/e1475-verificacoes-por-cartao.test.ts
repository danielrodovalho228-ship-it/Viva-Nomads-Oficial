/*
  E1475 (decisão do Gerente, 13/12): as 4 verificações por cartão da tela 15 "Fechamento" — Identidade dos dois lados,
  Garantia definida, Contrato, Entrega e vistoria de entrada — lidas de dados reais. A leitura que falha mostra "—",
  nunca um "Confirmada" ou um "Por marcar" que não se leu.
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { verificacoesDoFecho, REGRA_VERIFICACOES, ROTULOS_VERIFICACOES, type EntradaVerificacoes } from "./verificacoes-do-fecho.ts";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";

const ler = (p: string) => readFileSync(p, "utf8");

const CONFIRMADA = { estado: "confirmada" } as const;
const PENDENTE = { estado: "em_breve" } as const;

const pronto: EntradaVerificacoes = {
  identidades: { dono: CONFIRMADA, morador: CONFIRMADA },
  contrato: { garantia: "caucao", assinadoDono: true, assinadoMorador: true, inicio: "2027-01-02" },
  entrega: { horario: "14:00", vistoriaEntrada: null },
};

const valores = (e: EntradaVerificacoes) => verificacoesDoFecho(e).map((v) => v.valor);

test("V1 os 4 rótulos do mockup, nesta ordem, e o cartão do mockup", () => {
  assert.deepEqual(ROTULOS_VERIFICACOES, ["Identidade dos dois lados", "Garantia definida", "Contrato", "Entrega e vistoria de entrada"]);
  assert.deepEqual(
    verificacoesDoFecho(pronto).map((v) => [v.rotulo, v.valor, v.feita]),
    [
      ["Identidade dos dois lados", "Confirmada", true],
      ["Garantia definida", "Caução", true],
      ["Contrato", "Assinado", true],
      ["Entrega e vistoria de entrada", "02/01, 14h", false],
    ],
  );
  assert.equal(REGRA_VERIFICACOES, "Cada passo fica guardado no contrato. Nada anda sem o passo anterior estar fechado.");
});

test("V2 identidade: cada lado que falta diz qual; a leitura que falhou é '—', nunca 'Confirmada'", () => {
  assert.equal(valores({ ...pronto, identidades: { dono: PENDENTE, morador: CONFIRMADA } })[0], "Falta a sua");
  assert.equal(valores({ ...pronto, identidades: { dono: CONFIRMADA, morador: null } })[0], "Falta a do morador");
  assert.equal(valores({ ...pronto, identidades: { dono: null, morador: PENDENTE } })[0], "Falta nos dois lados");
  assert.equal(valores({ ...pronto, identidades: "falhou" })[0], "—");
  assert.equal(verificacoesDoFecho({ ...pronto, identidades: "falhou" })[0].feita, false);
});

test("V3 sem contrato: garantia por definir, contrato por gerar, entrega por marcar", () => {
  const v = valores({ ...pronto, contrato: null, entrega: null });
  assert.deepEqual(v.slice(1), ["Por definir", "Por gerar", "Por marcar"]);
});

test("V4 contrato: as assinaturas contam uma a uma; a garantia gravada dá o nome", () => {
  const c = pronto.contrato!;
  assert.equal(valores({ ...pronto, contrato: { ...c, assinadoDono: false, assinadoMorador: false } })[2], "Por assinar");
  assert.equal(valores({ ...pronto, contrato: { ...c, assinadoDono: true, assinadoMorador: false } })[2], "Falta 1 assinatura");
  assert.equal(valores({ ...pronto, contrato: { ...c, garantia: "seguro_fianca" } })[1], "Seguro-fiança");
  assert.equal(valores({ ...pronto, contrato: { ...c, garantia: null } })[1], "Por definir");
});

test("V5 entrega: a data da entrada do contrato, a hora das instruções; vistoria assinada é 'Feita'; falha é '—'", () => {
  assert.equal(valores({ ...pronto, entrega: { horario: "09:30", vistoriaEntrada: null } })[3], "02/01, 9h30");
  assert.equal(valores({ ...pronto, entrega: { horario: null, vistoriaEntrada: null } })[3], "02/01");
  assert.equal(valores({ ...pronto, entrega: null })[3], "02/01");
  assert.equal(valores({ ...pronto, entrega: { horario: "14:00", vistoriaEntrada: "aguardando_confirmacao" } })[3], "02/01, 14h");
  const feita = verificacoesDoFecho({ ...pronto, entrega: { horario: "14:00", vistoriaEntrada: "assinada" } })[3];
  assert.deepEqual([feita.valor, feita.feita], ["Feita", true]);
  assert.equal(valores({ ...pronto, entrega: "falhou" })[3], "—");
  assert.equal(valores({ ...pronto, contrato: { ...pronto.contrato!, inicio: null } })[3], "Por marcar");
});

test("V6 o servidor lê as 4 e a lista mostra-as no cartão, com a regra por baixo", () => {
  const s = fonteSemComentarios(ler("src/lib/data/fechos-do-dono-servidor.ts"));
  assert.match(s, /estadosIdentidade\(admin, \[user\.id, \.\.\.[^\]]*\]\)\.catch\(\(\) => null\)/);
  assert.match(s, /from\("contratos_checkin"\)\.select\("contrato_id, horario"\)/);
  assert.match(s, /from\("vistorias"\)\.select\("contrato_id, status"\)\.eq\("tipo", "entrada"\)/);
  assert.match(s, /verificacoes: verificacoesDoFecho\(/);
  // A falha das instruções ou da vistoria é "—" (falhou), não "nada gravado".
  assert.match(s, /const entregaFalhou = Boolean\(rCheckin\.error \|\| rVistorias\.error\);/);
  assert.match(s, /entrega: !c \? null : entregaFalhou \? "falhou" :/);
  const l = fonteSemComentarios(ler("src/app/(dashboard)/dashboard/fechamento/seus-fechamentos.tsx"));
  assert.match(l, /data-testid="fecho-verificacoes"/);
  assert.match(l, /\{REGRA_VERIFICACOES\}/);
});
