/*
  E748 (Phoenix, RELATORIO-003, B12/D5): o Passo 10 (revisão) mostrava "Sua identidade: Confirmação ainda não disponível" enquanto
  Conta › Segurança mostrava "Conferida pela equipe da Viva" para a MESMA conta (estado `em_breve`). Causa: a revisão inventava
  o próprio texto do estado. Agora usa o texto da fonte única (estado.ts), o mesmo da Segurança.
  Roda: node --test src/lib/anuncio/e748-identidade-fonte-unica.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { secoesAntesDePublicar, type EntradaSecoes } from "./passo10-colunas.ts";
import { estadoIdentidadeDe, TEXTO_EM_BREVE } from "../identidade/estado.ts";
import { IDENTIDADE_OPCIONAL } from "../identidade/situacao.ts";

const base: EntradaSecoes = {
  faltaOperacao: "", rotuloOperacao: "Sou o proprietário", identidade: "em_breve", documento: "nenhum",
  declaracoes: { iptuOk: true, habitavel: true, convencao: "" } as EntradaSecoes["declaracoes"], emCondominio: false,
};
const resumoIdentidade = (e: Partial<EntradaSecoes>) => secoesAntesDePublicar({ ...base, ...e }).find((s) => s.id === "identidade")!.resumo;

test("em_breve: a revisão mostra o MESMO texto da Segurança (fonte única)", () => {
  const segur = estadoIdentidadeDe(null, false, new Date("2026-11-08T12:00:00Z")); // conta real, CAF ainda não ativa
  assert.equal(segur.estado, "em_breve");
  assert.equal(segur.texto, "Conferida pela equipe da Viva");
  // PR 2 (E1324): fora de "confirmada", a revisão diz a frase única do Passo 1 (IDENTIDADE_OPCIONAL), a mesma do componente.
  assert.equal(resumoIdentidade({ identidade: "em_breve", identidadeTexto: segur.texto }), IDENTIDADE_OPCIONAL);
  assert.equal(resumoIdentidade({ identidade: "em_breve" }), IDENTIDADE_OPCIONAL);
  assert.ok(TEXTO_EM_BREVE.length > 0);
  assert.doesNotMatch(resumoIdentidade({ identidade: "em_breve" }), /ainda não disponível/);
});

test("confirmada: a revisão usa o texto do estado; os demais estados seguem como antes", () => {
  assert.equal(resumoIdentidade({ identidade: "ok", identidadeTexto: "Identidade confirmada · válida até 18/10/2027" }), "Identidade confirmada · válida até 18/10/2027");
  assert.equal(resumoIdentidade({ identidade: "ok" }), "Confirmada");
  assert.equal(resumoIdentidade({ identidade: "carregando" }), "Conferindo…");
  // PR 2 (E1324): a frase única.
  assert.equal(resumoIdentidade({ identidade: "pendente" }), IDENTIDADE_OPCIONAL);
});

test("a etapa passa o texto da fonte única à revisão", () => {
  // MUDANÇA DECLARADA (E1328, etapa D — Passo 10): a Revisão do desenho aprovado diz a situação pela fonte única do
  // Passo 1 (useEstadoIdentidade → situacao: o mesmo título de IdentidadeOpcional) e a frase única (IDENTIDADE_OPCIONAL);
  // enquanto a situação não chega, só "Identidade" — nunca um estado inventado.
  // Asserção alterada (E1436 fatia 1, 11/12): o bloco da identidade sai da revisão para a etapa Documentos e confiança (Passo 9), com a mesma fonte única.
  const t = readFileSync(new URL("../../app/(dashboard)/dashboard/imoveis/novo/etapa-documentos.tsx", import.meta.url), "utf8");
  // Asserção alterada (E1436 fatia 1, 11/12): a etapa 9 também recarrega a situação ao confirmar (o grupo "Verificar a identidade" passou da revisão para ela); a fonte continua uma só.
  assert.match(t, /const \{ situacao, recarregar \} = useEstadoIdentidade\(\);/);
  assert.match(t, /titulo: chaveIdentidade \? ESTADO_IDENTIDADE\[chaveIdentidade\] : "Identidade",\s*texto: IDENTIDADE_OPCIONAL,/);
  assert.doesNotMatch(t, /ainda não disponível/);
});
