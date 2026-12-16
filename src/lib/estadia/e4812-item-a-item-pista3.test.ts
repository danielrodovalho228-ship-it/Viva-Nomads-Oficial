/*
  Pista 3, mordida do #4812 (@770c4c7f6b, 15/12/2026). Com o #4812, toda a conferência que nasce é item a item
  (abrirConferencia grava regime "item_a_item"). Duas coisas do registo inteiro (Opção B) continuavam a mandar nela:

  1. O FECHO (CND, gravado uma vez, prova da vistoria): semResposta lia só conferencia_respostas, que no regime item a
     item fica sempre vazia. A entrada em que o proprietário respondeu a TODOS os itens fechava com "Resposta do item
     (proprietario) contesta …" e, linhas abaixo, "Sem resposta: proprietario" e "Sem resposta: inquilino". No regime
     item a item só o lado que confere responde, e falta-lhe a resposta só enquanto houver item da outra parte por
     responder; quem captura não responde (regista).
  2. O REGISTO DE ITENS: registrarItemConferencia (e o formulário de /contrato#conferencia) aceitava itens do lado que
     CONFERE, que ninguém pode responder (a 0421 recusa; a trava 1b tira-os da lista) mas entravam no fecho. No regime
     item a item, quem regista é só o lado que captura.

  As conferências da Opção B (regime ausente) ficam byte a byte como estavam.
  Roda: node --test src/lib/estadia/e4812-item-a-item-pista3.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";
import { conteudoFechamento, semResposta, type EstadoParaFechar } from "../fiscal/fechamento.ts";

const ler = (p: string) => fonteSemComentarios(readFileSync(new URL(p, import.meta.url), "utf8"));

const item = (id: string, parte: "proprietario" | "inquilino", comodo: string) => ({ id, parte, comodo, descricao: `${comodo}: estado`, fotoPath: null, criadoEm: `2026-12-15T10:0${id.slice(-1)}:00Z` });
const resposta = (itemId: string, parte: "proprietario" | "inquilino", decisao: "confere" | "contesta") => ({
  itemId,
  parte,
  decisao,
  motivo: decisao === "contesta" ? "A marca já existia" : null,
  fotoPath: null,
  decididoEm: "2026-12-15T11:00:00Z",
});
const base = (o: Partial<EstadoParaFechar>): EstadoParaFechar => ({
  conferenciaId: "c1",
  contrato: "VN-1",
  tipo: "entrada",
  itens: [],
  respostas: [],
  laudo: null,
  conforto: [],
  hashes: {},
  ...o,
});

test("P3-1 entrada item a item, o proprietário respondeu a todos os itens do morador: ninguém fica 'Sem resposta'", () => {
  const e = base({
    regime: "item_a_item",
    itens: [item("i1", "inquilino", "Sala"), item("i2", "inquilino", "Quarto")],
    itemRespostas: [resposta("i1", "proprietario", "confere"), resposta("i2", "proprietario", "contesta")],
  });
  assert.deepEqual(semResposta(e), []);
  assert.doesNotMatch(conteudoFechamento(e, "janela_encerrada"), /Sem resposta/);
  // Um item do próprio lado que confere (de antes desta trava; ninguém o pode responder) não conta como resposta em falta.
  assert.deepEqual(semResposta({ ...e, itens: [...e.itens, item("i3", "proprietario", "Cozinha")] }), []);
});

test("P3-2 falta responder a um item: só o lado que confere fica 'Sem resposta' (quem captura não responde)", () => {
  const entrada = base({
    regime: "item_a_item",
    itens: [item("i1", "inquilino", "Sala"), item("i2", "inquilino", "Quarto")],
    itemRespostas: [resposta("i1", "proprietario", "confere")],
  });
  assert.deepEqual(semResposta(entrada), ["proprietario"]);
  const saida = base({ tipo: "saida", regime: "item_a_item", itens: [item("i3", "proprietario", "Cozinha")], itemRespostas: [] });
  assert.deepEqual(semResposta(saida), ["inquilino"]);
  assert.match(conteudoFechamento(saida, "janela_encerrada"), /Sem resposta: inquilino/);
  assert.doesNotMatch(conteudoFechamento(saida, "janela_encerrada"), /Sem resposta: proprietario/);
});

test("P3-3 a Opção B (sem regime) fica como estava: conta as respostas ao registo inteiro", () => {
  const e = base({ itens: [item("i1", "inquilino", "Sala")], respostas: [{ parte: "proprietario", decisao: "confirma", motivo: null, decididoEm: "2026-12-15T11:00:00Z" }] });
  assert.deepEqual(semResposta(e), ["inquilino"]);
  assert.deepEqual(semResposta(base({})), ["proprietario", "inquilino"]);
  // Uma resposta por item numa conferência sem regime não muda quem respondeu (os regimes não se misturam).
  assert.deepEqual(semResposta(base({ itens: [item("i1", "inquilino", "Sala")], itemRespostas: [resposta("i1", "proprietario", "confere")] })), ["proprietario", "inquilino"]);
});

test("P3-4 o fecho lê o regime da conferência e passa-o ao estado (só o item a item; a Opção B fica sem a chave)", () => {
  const f = ler("../fiscal/conferencia-fechamento.ts");
  assert.match(f, /from\("conferencias"\)\s*\.select\("id, tipo, regime, contrato_id, fechada_em, /);
  assert.match(f, /\.\.\.\(c\.regime === "item_a_item" \? \{ regime: "item_a_item" as const \} : \{\}\),/);
});

test("P3-5 no regime item a item, só o lado que captura regista itens (servidor e formulário)", () => {
  const a = ler("../data/conferencia-actions.ts");
  const ini = a.indexOf("export async function registrarItemConferencia(");
  const corpo = a.slice(ini, a.indexOf("\nexport ", ini + 1));
  const guarda = corpo.indexOf('if (regimeDaConferencia(confRow) === "item_a_item" && ctx.parte !== ladoQueCaptura(input.tipo)) return erro(ERRO_SO_QUEM_CAPTURA);');
  assert.ok(guarda >= 0, "a guarda do lado que captura");
  assert.ok(guarda < corpo.indexOf('.from("conferencia_itens")'), "antes de gravar o item");
  assert.match(corpo, /abrirConferencia\(admin, \{ contratoId: input\.contratoId, tipo: input\.tipo, abertaPor: ctx\.uid \}\)\s*\.select\("id, regime"\)/);
  assert.match(corpo, /\.from\("conferencias"\)\.select\("id, regime"\)\.eq\("contrato_id", input\.contratoId\)\.eq\("tipo", input\.tipo\)/);
  const tela = ler("../../components/contrato/conferencia-contrato.tsx");
  assert.match(tela, /\{parte && !travada && \(!itemAItem \|\| parte === ladoQueCaptura\(tipo\)\) && \(\s*<form onSubmit=\{adicionar\}/);
});

/*
  O mutante E15 (o insert com input.motivo e input.fotoPath crus, em vez do que a regra decidiu) sobrevivia: o motivo da
  contestação ficava gravado sem o corte de espaços, e o "Confere" com motivo só caía no banco (erro genérico).
*/
test("P3-6 a resposta grava o motivo e a foto que a regra decidiu, não o que veio no pedido", () => {
  const a = ler("../data/conferencia-actions.ts");
  const ini = a.indexOf("export async function responderItemConferencia(");
  const corpo = a.slice(ini, a.indexOf("\nexport ", ini + 1));
  const insert = corpo.slice(corpo.indexOf('.from("conferencia_item_respostas").insert('), corpo.indexOf("if (error)"));
  assert.ok(insert.length > 0, "o insert existe");
  assert.match(insert, /motivo: d\.motivo,\s*foto_path: d\.fotoPath,/);
  assert.doesNotMatch(insert, /input\.motivo|input\.fotoPath/);
});
