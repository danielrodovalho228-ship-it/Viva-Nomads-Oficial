/*
  E1261 PR 3 — as telas da disputa (ESPEC-E1261 v21, 6 e 10.2; lote 28, textos 1 a 7; secção 10.4, o estado arquivado;
  PRONTIDAO-E1261-PR3-v7, 3.3, 3.4 e 3.7). As escolhas da tela são PURAS (o que cada papel pode fazer em cada estado); o
  componente usa os textos do coordenador e as ações próprias; a leitura vive no servidor, com a chave dentro; as duas
  páginas passam-na ao cartão. Casos F8, F27 (o botão de retirar some depois do fim), e o lado puro de F29 e F33.
  Roda: node --test src/lib/caucao/e1261-disputa-telas.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { brl } from "./devolucao-maquina.ts";

const D = (await import("./disputa.ts")) as unknown as Record<string, unknown>;
const R = (await import("./resposta.ts")) as unknown as Record<string, unknown>;
const ler = (p: string) => (existsSync(p) ? readFileSync(p, "utf8") : "");
type V = { papel: "dono" | "morador"; estado: string; proposta: { id: string; papel: "dono" | "morador"; valor: number; criadaEm: string } | null; falta: number | null };
const v = (x: Partial<V> = {}): V => ({ papel: "dono", estado: "aberta", proposta: null, falta: null, ...x });
const acoes = (x: V) => (D.acoesDaDisputa as (v: V) => Record<string, boolean>)(x);

test("os três botões do estado em disputa (10.2) e o da devolução (texto 6)", () => {
  assert.deepEqual(D.BOTOES_DA_DISPUTA, ["Baixar o dossiê", "Propor um acordo", "Registrar o resultado"]);
  assert.equal(D.ROTULO_REGISTRAR_DEVOLUCAO, "Registrar a devolução");
});

test("o que cada papel pode fazer: aberta ou arquivada — o dossiê, propor (sem proposta aberta), responder (a que recebeu), o resultado", () => {
  assert.equal(typeof D.acoesDaDisputa, "function", "acoesDaDisputa existe");
  assert.deepEqual(acoes(v()), { dossie: true, propor: true, responder: false, resultado: true, registrarDevolucao: false });
  const minha = { id: "p", papel: "dono" as const, valor: 850, criadaEm: "2026-12-01T12:00:00.000Z" };
  assert.deepEqual(acoes(v({ proposta: minha })), { dossie: true, propor: false, responder: false, resultado: true, registrarDevolucao: false }, "quem propôs só espera");
  assert.deepEqual(acoes(v({ papel: "morador", proposta: minha })), { dossie: true, propor: false, responder: true, resultado: true, registrarDevolucao: false }, "quem recebe responde");
  assert.deepEqual(acoes(v({ estado: "arquivada" })), { dossie: true, propor: true, responder: false, resultado: true, registrarDevolucao: false }, "arquivada: retoma-se por um acordo ou pelo resultado");
});

test("encerrada: só o dossiê; o dono regista a devolução enquanto falta valor; o morador não", () => {
  for (const estado of ["acordo", "resultado"]) {
    assert.deepEqual(acoes(v({ estado, falta: 200 })), { dossie: true, propor: false, responder: false, resultado: false, registrarDevolucao: true }, estado);
    assert.deepEqual(acoes(v({ estado, falta: 0 })), { dossie: true, propor: false, responder: false, resultado: false, registrarDevolucao: false }, `${estado}, sem falta`);
    assert.equal(acoes(v({ papel: "morador", estado, falta: 200 })).registrarDevolucao, false);
  }
});

test("texto 6: o estado depois de a disputa acabar, por acordo e pelo resultado", () => {
  assert.equal(D.TITULO_ENCERRADA_POR_ACORDO, "Disputa encerrada por acordo");
  const t = D.tituloEncerradaPeloResultado as (p: { saida: "vistoriador" | "juizado" }) => string;
  assert.equal(t({ saida: "vistoriador" }), "Disputa encerrada pelo resultado do vistoriador parceiro");
  assert.equal(t({ saida: "juizado" }), "Disputa encerrada pelo resultado do Juizado Especial");
  const acordo = D.textoEncerradaPorAcordo as (p: { data: string; valor: number; devolvido: number; falta: number; devolverAte: string }) => string;
  assert.equal(acordo({ data: "2026-12-10T15:00:00.000Z", valor: 900, devolvido: 700, falta: 200, devolverAte: "2027-01-10" }), `Acordo aceito em 10/12/2026: devolução total de ${brl(900)}. Já devolvido: ${brl(700)}. Falta devolver: ${brl(200)}, até 10/01/2027.`);
  const resultado = D.textoEncerradaPeloResultado as (p: { data: string; papel: "dono" | "morador"; valor: number; devolvido: number; falta: number; devolverAte: string }) => string;
  assert.equal(resultado({ data: "2026-12-10T15:00:00.000Z", papel: "morador", valor: 800, devolvido: 0, falta: 800, devolverAte: "2027-01-10" }), `Resultado registrado em 10/12/2026 pelo morador: devolução total de ${brl(800)}. Já devolvido: ${brl(0)}. Falta devolver: ${brl(800)}, até 10/01/2027. O documento está no contrato.`);
});

test("F27 na tela: depois do acordo ou do resultado, o botão de retirar um desconto não aparece", () => {
  type Item = { id: string; valor: number; tipo: string; comodo: string; status: string; retiradoEm: string | null };
  const pode = R.podeRetirar as (v: Record<string, unknown>, i: Item) => boolean;
  const it: Item = { id: "d1", valor: 300, tipo: "Dano", comodo: "Sala", status: "contestado", retiradoEm: null };
  const base = { papel: "dono", caucao: 1000, janelaAberta: false, respondido: true, devolvida: false, itens: [it] };
  assert.equal(pode(base, it), true, "com a disputa aberta, retira");
  assert.equal(pode({ ...base, disputaEncerrada: true }, it), false, "depois do fim, não");
});

test("o cartão da disputa: os textos do coordenador, as ações próprias, os testids, e nenhuma frase de decisão da Viva (F8)", () => {
  const c = ler("src/components/caucao/disputa-caucao.tsx");
  assert.ok(c, "o componente existe");
  for (const n of [
    "BOTOES_DA_DISPUTA", "CAMPO_DA_PROPOSTA", "textoAjudaDaProposta", "BOTAO_ENVIAR_PROPOSTA", "textoConfirmarProposta", "textoPropostaPropria", "textoPropostaRecebida", "BOTOES_DA_PROPOSTA",
    "textoConfirmarAceite", "textoConfirmarRecusa", "PERGUNTA_DO_RESULTADO", "ROTULOS_DO_RESULTADO", "CAMPO_DO_VALOR_DO_RESULTADO", "CAMPO_DO_DOCUMENTO_DO_RESULTADO", "BOTAO_REGISTRAR_RESULTADO",
    "textoConfirmarResultado", "TITULO_ENCERRADA_POR_ACORDO", "tituloEncerradaPeloResultado", "textoEncerradaPorAcordo", "textoEncerradaPeloResultado", "TITULO_ESTADO_ARQUIVADO", "textoEstadoArquivado",
    "TEXTO_DOSSIE_EM_PREPARACAO", "MSG_DOSSIE_FALHOU", "rotuloDaVersaoDoDossie", "acoesDaDisputa",
  ]) assert.ok(c.includes(n), n);
  for (const a of ["proporAcordoDaCaucao", "aceitarAcordoDaCaucao", "registrarResultadoDaCaucao"]) assert.match(c, new RegExp(a), a);
  assert.match(c, /\/api\/contrato\/\$\{[^}]+\}\/dossie/, "o dossiê pela rota própria");
  for (const id of ["disputa-caucao", "disputa-dossie", "disputa-propor", "disputa-resultado", "disputa-proposta", "disputa-aceitar", "disputa-recusar", "disputa-valor", "disputa-confirmar", "disputa-feito", "disputa-encerrada", "disputa-arquivada", "disputa-documento"]) assert.ok(c.includes(`"${id}"`), id);
  assert.doesNotMatch(c, /a Viva decidiu|decisão da Viva|a Viva julgou/i, "F8");
});

test("a leitura no servidor, com a chave dentro, para as duas partes; as duas páginas passam-na ao cartão", () => {
  const d = ler("src/lib/data/disputa-dados.ts");
  assert.ok(d, "a leitura existe");
  assert.match(d, /import "server-only"/);
  assert.match(d, /CAUCAO_PRAZOS_ATIVA/);
  assert.match(d, /diaDoCorte\(\)/);
  assert.match(d, /linkDoComprovante|linkProtegidoDe/, "o documento do resultado pelo link protegido");
  assert.match(ler("src/app/(dashboard)/dashboard/locacoes/page.tsx"), /disputasDosContratos\([^;]*"morador"\)/);
  assert.match(ler("src/app/(dashboard)/dashboard/locacoes/locacoes-client.tsx"), /<DisputaDaCaucao /);
  assert.match(ler("src/app/(dashboard)/dashboard/contratos/page.tsx"), /disputasDosContratos\([^;]*"dono"\)/);
  assert.match(ler("src/app/(dashboard)/dashboard/contratos/contratos-client.tsx"), /<DisputaDaCaucao /);
});
