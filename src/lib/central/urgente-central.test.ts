/*
  Central da equipe, fatia 4c (mockup, tela 13 "Prazos e prioridades"): "Estadia a decorrer e dinheiro passam à frente de
  tudo. O resto segue por antiguidade. Marcar um item urgente pede o motivo e fica no registo."
   - no chamado do atendimento, escolher "Urgente · P1" pede o motivo antes de mandar; as outras prioridades mudam
     como antes;
   - o servidor confere o motivo e marca pela função marcar_atendimento_urgente (0404), com quem marca;
   - a frase das prioridades na tela.
  Roda: node --test src/lib/central/urgente-central.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";
import { TEXTO_PRIORIDADES, validarMotivoUrgente, fraseDoErroUrgente } from "./urgente-central.ts";

const ler = (p: string) => fonteSemComentarios(readFileSync(new URL(p, import.meta.url), "utf8"));
const corpoDe = (f: string, nome: string) => {
  const i = f.indexOf(`export async function ${nome}`);
  assert.ok(i >= 0, nome);
  const j = f.indexOf("\nexport ", i + 10);
  return f.slice(i, j < 0 ? undefined : j);
};

test("a frase do mockup", () => {
  assert.equal(TEXTO_PRIORIDADES, "Estadia a decorrer e dinheiro passam à frente de tudo. O resto segue por antiguidade. Marcar um item urgente pede o motivo e fica no registo.");
});

test("o motivo: obrigatório, de 3 a 500, sem espaços nas pontas", () => {
  assert.deepEqual(validarMotivoUrgente(""), { ok: false, erro: "Escreva o motivo: marcar urgente fica no registo." });
  assert.deepEqual(validarMotivoUrgente(undefined), { ok: false, erro: "Escreva o motivo: marcar urgente fica no registo." });
  assert.deepEqual(validarMotivoUrgente(" ab "), { ok: false, erro: "O motivo precisa de pelo menos 3 letras." });
  assert.deepEqual(validarMotivoUrgente("y".repeat(501)), { ok: false, erro: "O motivo cabe em 500 caracteres." });
  assert.deepEqual(validarMotivoUrgente("  Morador sem água desde ontem.  "), { ok: true, motivo: "Morador sem água desde ontem." });
});

test("o erro do banco em frase", () => {
  assert.equal(fraseDoErroUrgente({ code: "P0002" }), "Chamado não encontrado.");
  assert.equal(fraseDoErroUrgente({ code: "23514", message: "registo_acoes_equipe_motivo_chk" }), "Escreva o motivo: marcar urgente fica no registo.");
  assert.equal(fraseDoErroUrgente({ message: "x" }), "Não foi possível marcar como urgente.");
});

test("o servidor: P1 só com o motivo, pela função, com quem marca e os prazos novos; o resto como antes", () => {
  const c = corpoDe(ler("../data/atendimento-actions.ts"), "alterarChamado");
  assert.match(c, /mud: \{ prioridade\?: string; status\?: string; atribuirAMim\?: boolean; motivo\?: string \}/);
  const guarda = c.indexOf("await recusaObservador(ctx.userId)");
  const valida = c.search(/const m = validarMotivoUrgente\(mud\.motivo\);\s*if \(!m\.ok\) return \{ ok: false, error: m\.erro \};/);
  const rpc = c.search(/ctx\.admin\.rpc\("marcar_atendimento_urgente", \{\s*p_autor: ctx\.userId,\s*p_chamado: id,\s*p_motivo: m\.motivo,\s*p_prazo_primeira: novos\.primeiraResposta\.toISOString\(\),\s*p_prazo_resolucao: novos\.resolucao\.toISOString\(\),\s*\}\)/);
  assert.ok(guarda > 0 && valida > guarda && rpc > valida, "observador, motivo, função — nesta ordem");
  assert.match(c, /if \(mud\.prioridade === "p1"\)/);
  // Os prazos novos são os do P1, contados da abertura do chamado (a mesma conta do caminho antigo).
  assert.match(c, /const novos = calcularPrazos\("p1", new Date\(c\.criado_em as string\)\);/);
  assert.match(c, /fraseDoErroUrgente\(eUrgente\)/);
  assert.match(c, /if \(marcouUrgente \|\| upd\.prioridade \|\| upd\.status \|\| resolveu\) await ctx\.admin\.rpc\("atendimento_varrer_prazos"\);/);
});

test("a tela: P1 abre o motivo e só manda com ele; as outras prioridades mudam na hora", () => {
  const t = ler("../../app/(dashboard)/admin/atendimento/[id]/chamado-client.tsx");
  assert.match(t, /e\.target\.value === "p1" \? setPedirUrgente\(true\) : agir\(\(\) => alterarChamado\(c\.id, \{ prioridade: e\.target\.value \}\)\)/);
  for (const id of ["chamado-urgente-motivo", "chamado-urgente-confirmar", "chamado-urgente-erro", "chamado-prioridades-nota"]) assert.ok(t.includes(`data-testid="${id}"`), id);
  assert.match(t, /validarMotivoUrgente\(motivoUrgente\)/);
  assert.match(t, /alterarChamado\(c\.id, \{ prioridade: "p1", motivo: v\.motivo \}\)/);
  assert.match(t, /\{TEXTO_PRIORIDADES\}/);
});
