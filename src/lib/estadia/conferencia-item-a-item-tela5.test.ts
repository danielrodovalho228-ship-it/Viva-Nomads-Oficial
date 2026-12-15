/*
  Check-in, tela 5 (ordem do Gerente de 15/12/2026; decisão (A) do coordenador: o mockup checkin-checkout-completo
  substitui a Option B do Prompt 35B). A conferência item a item:
  - um lado captura e o outro confere: na entrada o morador captura e o proprietário confere; na saída, ao contrário
    (a tela 5 do mockup: "O Paulo registou … Você pode aceitar ou contestar", vista pela moradora na saída);
  - o lado que confere responde a cada item, uma vez: "Confere" ou "Contesta" (com motivo e, se quiser, uma foto dele);
  - contestado segue para a divergência (a Central, item a item); aceite fica aceite;
  - a conferência antiga (Option B: resposta ao registo inteiro) fica no regime em que nasceu;
  - as notas das partes ficam como as escreveram; o prazo é o de lib/conferencia.ts.
  Roda: node --test src/lib/estadia/conferencia-item-a-item-tela5.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  LADO_QUE_CAPTURA,
  ladoQueConfere,
  regimeDaConferencia,
  itensParaConferir,
  decidirRespostaItem,
  estadoDoItem,
  contadorDaConferencia,
  listaPorComodo,
  contestacoesParaCentral,
  fraseDoItemContestado,
  TEXTOS_CONTESTACAO,
  type RespostaItem,
} from "./conferencia-item-a-item.ts";
import { estadoConferencia, MOTIVO_MAX } from "../conferencia.ts";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";

const RAIZ = new URL("../../../", import.meta.url).pathname;
const ler = (p: string) => readFileSync(join(RAIZ, p), "utf8");

const SAIDA = [
  { id: "i1", parte: "proprietario" as const, comodo: "Sala", descricao: "uma marca nova na parede da sala", estado: "dano", fotoUrl: null, criadoEm: "2027-04-10T15:00:00Z" },
  { id: "i2", parte: "proprietario" as const, comodo: "Sala", descricao: "Sofá sem manchas", estado: "ok", fotoUrl: null, criadoEm: "2027-04-10T15:01:00Z" },
  { id: "i3", parte: "proprietario" as const, comodo: "Cozinha", descricao: "Bancada com risco fino perto da pia, cerca de 5 cm", estado: "desgaste_normal", fotoUrl: null, criadoEm: "2027-04-10T15:02:00Z" },
];
const resp = (itemId: string, decisao: "confere" | "contesta", parte: "proprietario" | "inquilino" = "inquilino"): RespostaItem => ({
  itemId,
  parte,
  decisao,
  motivo: decisao === "contesta" ? "A marca já estava na entrada." : null,
  fotoPath: null,
  decididoEm: "2027-04-11T10:00:00Z",
});
const BASE = { tipo: "saida" as const, regime: "item_a_item" as const, encerrada: false, decisao: "confere" as const, motivo: "", fotoPath: null };

test("quem captura e quem confere: entrada morador/proprietário; saída ao contrário", () => {
  assert.equal(LADO_QUE_CAPTURA.entrada, "inquilino");
  assert.equal(ladoQueConfere("entrada"), "proprietario");
  assert.equal(LADO_QUE_CAPTURA.saida, "proprietario");
  assert.equal(ladoQueConfere("saida"), "inquilino");
});

test("TRAVA 1: o lado que capturou não consegue responder aos próprios itens", () => {
  const r = decidirRespostaItem({ ...BASE, parte: "proprietario", item: SAIDA[0], respostas: [] });
  assert.equal(r.ok, false);
  assert.match(!r.ok ? r.erro : "", /quem confere é/i);
  // Na entrada, o morador captura: também não responde aos seus.
  const e = decidirRespostaItem({ ...BASE, tipo: "entrada", parte: "inquilino", item: { id: "e1", parte: "inquilino" }, respostas: [] });
  assert.equal(e.ok, false);
  // O lado que confere responde.
  assert.deepEqual(decidirRespostaItem({ ...BASE, parte: "inquilino", item: SAIDA[0], respostas: [] }), { ok: true, resposta: { decisao: "confere", motivo: null, fotoPath: null } });
});

test("TRAVA 1b: um item registado pelo lado que confere (regime antigo) não entra para conferir", () => {
  const meu = { id: "x", parte: "inquilino" as const };
  const r = decidirRespostaItem({ ...BASE, parte: "inquilino", item: meu, respostas: [] });
  assert.equal(r.ok, false);
  assert.deepEqual(itensParaConferir("saida", [...SAIDA, { ...SAIDA[0], id: "x", parte: "inquilino" as const }]).map((i) => i.id), ["i1", "i2", "i3"]);
});

test("TRAVA 2: cada item só aceita uma resposta da parte que confere", () => {
  const ja = [resp("i1", "confere")];
  const r = decidirRespostaItem({ ...BASE, parte: "inquilino", item: SAIDA[0], respostas: ja, decisao: "contesta", motivo: "Mudei de ideia" });
  assert.equal(r.ok, false);
  assert.match(!r.ok ? r.erro : "", /já tem resposta/i);
  // A resposta de outro item não conta.
  assert.equal(decidirRespostaItem({ ...BASE, parte: "inquilino", item: SAIDA[1], respostas: ja }).ok, true);
  // Duas respostas gravadas para o mesmo item (não devia haver): vale a primeira, a mais antiga.
  const duas = [{ ...resp("i1", "contesta"), decididoEm: "2027-04-11T09:00:00Z" }, resp("i1", "confere")];
  assert.equal(estadoDoItem("i1", duas), "contestado");
});

test("contestar pede o motivo (até o limite de sempre); a foto do lado que confere é opcional e validada", () => {
  const sem = decidirRespostaItem({ ...BASE, parte: "inquilino", item: SAIDA[0], respostas: [], decisao: "contesta", motivo: "   " });
  assert.equal(sem.ok, false);
  const longo = decidirRespostaItem({ ...BASE, parte: "inquilino", item: SAIDA[0], respostas: [], decisao: "contesta", motivo: "x".repeat(MOTIVO_MAX + 1) });
  assert.equal(longo.ok, false);
  const com = decidirRespostaItem({ ...BASE, parte: "inquilino", item: SAIDA[0], respostas: [], decisao: "contesta", motivo: "  A marca já estava.  ", fotoPath: "uid-1/foto.jpg" });
  assert.deepEqual(com, { ok: true, resposta: { decisao: "contesta", motivo: "A marca já estava.", fotoPath: "uid-1/foto.jpg" } });
  const fora = decidirRespostaItem({ ...BASE, parte: "inquilino", item: SAIDA[0], respostas: [], decisao: "contesta", motivo: "m", fotoPath: "../outro/foto.jpg" });
  assert.equal(fora.ok, false);
  // "Confere" não leva motivo nem foto.
  assert.deepEqual(decidirRespostaItem({ ...BASE, parte: "inquilino", item: SAIDA[0], respostas: [], motivo: "ignorado", fotoPath: "uid-1/f.jpg" }), { ok: true, resposta: { decisao: "confere", motivo: null, fotoPath: null } });
});

test("o prazo é o de hoje: com a janela encerrada, nada mais se responde", () => {
  const r = decidirRespostaItem({ ...BASE, parte: "inquilino", item: SAIDA[0], respostas: [], encerrada: true });
  assert.equal(r.ok, false);
  assert.match(!r.ok ? r.erro : "", /prazo/i);
});

test("TRAVA 3: a conferência antiga (Option B) fica no regime em que nasceu e conta como antes", () => {
  const legado = [{ parte: "proprietario" as const, decisao: "confirmou" as const, motivo: null }];
  assert.equal(regimeDaConferencia(legado), "opcao_b");
  assert.equal(regimeDaConferencia([]), "item_a_item");
  // Nela não se responde item a item.
  const r = decidirRespostaItem({ ...BASE, regime: "opcao_b", parte: "inquilino", item: SAIDA[0], respostas: [] });
  assert.equal(r.ok, false);
  assert.match(!r.ok ? r.erro : "", /regime anterior/i);
  // O estado do registo inteiro, que o acerto e o fecho leem, continua o mesmo.
  assert.equal(estadoConferencia([...legado, { parte: "inquilino", decisao: "confirmou", motivo: null }]), "confirmada");
  assert.equal(estadoConferencia([{ parte: "inquilino", decisao: "contestou", motivo: "m" }]), "contestada");
  // O fecho (CND) e o dossiê da caução continuam a ler o registo inteiro, como antes.
  const fecho = fonteSemComentarios(ler("src/lib/fiscal/conferencia-fechamento.ts"));
  assert.match(fecho, /from\("conferencia_respostas"\)\.select\("parte, decisao, motivo, decidido_em"\)/);
  const dossie = fonteSemComentarios(ler("src/lib/caucao/dossie-servidor.ts"));
  assert.match(dossie, /from\("conferencias"\)\.select\("fechada_em"\)/);
});

test("o contador: aceites, contestados e por conferir, só dos itens do lado que captura", () => {
  const itens = [...SAIDA, { ...SAIDA[0], id: "x", parte: "inquilino" as const }];
  assert.deepEqual(contadorDaConferencia("saida", itens, [resp("i1", "contesta"), resp("i2", "confere")]), { aceites: 1, contestados: 1, porConferir: 1, total: 3 });
  assert.deepEqual(contadorDaConferencia("saida", itens, []), { aceites: 0, contestados: 0, porConferir: 3, total: 3 });
});

test("a lista por cômodo, na ordem do registo, com o estado e as notas como foram escritas", () => {
  const l = listaPorComodo("saida", SAIDA, [resp("i1", "contesta")]);
  assert.deepEqual(l.map((c) => [c.comodo, c.itens.map((i) => [i.id, i.situacao])]), [
    ["Sala", [["i1", "contestado"], ["i2", "por_conferir"]]],
    ["Cozinha", [["i3", "por_conferir"]]],
  ]);
  assert.equal(l[0].itens[0].descricao, "uma marca nova na parede da sala");
  assert.equal(l[0].itens[0].resposta?.motivo, "A marca já estava na entrada.");
});

test("TRAVA 4: um item contestado aparece na Central; um item aceite (ou por conferir) não", () => {
  const c = contestacoesParaCentral({ conferenciaId: "c1", contratoId: "k1", tipo: "saida", itens: SAIDA, respostas: [resp("i1", "contesta"), resp("i2", "confere")] });
  assert.deepEqual(c.map((x) => x.itemId), ["i1"]);
  assert.deepEqual(c[0], {
    conferenciaId: "c1",
    contratoId: "k1",
    tipo: "saida",
    itemId: "i1",
    comodo: "Sala",
    descricao: "uma marca nova na parede da sala",
    capturadoPor: "proprietario",
    contestadoPor: "inquilino",
    motivo: "A marca já estava na entrada.",
    fotoDaContestacao: null,
    contestadoEm: "2027-04-11T10:00:00Z",
  });
  assert.deepEqual(contestacoesParaCentral({ conferenciaId: "c1", contratoId: "k1", tipo: "saida", itens: SAIDA, respostas: [resp("i2", "confere")] }), []);
});

test("a contestação no texto do mockup (tela 5); a nota de quem registou fica como foi escrita", () => {
  assert.deepEqual(TEXTOS_CONTESTACAO, {
    titulo: "Contestação",
    secaoItem: "O item contestado",
    secaoMotivo: "Motivo da contestação",
    exemploMotivo: "Ex.: A marca já estava na entrada, aparece na foto da vistoria.",
    notaViva: "Se os dois lados não concordarem, a equipe da Viva decide o que fica tratado, com as fotos dos dois lados. A Viva não decide quem paga: isso segue o contrato e o acerto.",
    enviar: "Enviar contestação",
    rodape: "Depois de confirmar ou contestar, a vistoria não pode mais ser alterada.",
    fotoEntrada: "Entrada",
    fotoSaida: "Saída",
    confere: "Confere",
    contestaComFoto: "Contesta com foto",
  });
  assert.equal(fraseDoItemContestado("Paulo", "uma marca nova na parede da sala"), "Paulo registou: uma marca nova na parede da sala. Você pode aceitar ou contestar com o motivo.");
  // Nada se reescreve na nota: nem maiúscula, nem ponto a mais.
  assert.equal(fraseDoItemContestado("Paulo", "Risco fino."), "Paulo registou: Risco fino. Você pode aceitar ou contestar com o motivo.");
});

import { vistaParaConferir, contestacaoDoItem } from "./conferencia-item-a-item.ts";

const ENTRADA_SALA = [{ id: "e1", parte: "inquilino" as const, comodo: "sala", descricao: "Parede da sala sem marcas", estado: "ok", fotoUrl: "https://x/entrada-sala.jpg", criadoEm: "2026-12-10T15:00:00Z" }];
const VISTA = { tipo: "saida" as const, regime: "item_a_item" as const, encerrada: false, itens: SAIDA.map((i) => ({ ...i, fotoUrl: `https://x/${i.id}.jpg` })), respostas: [] as (RespostaItem & { fotoUrl: string | null })[] };

test("a vista: só o lado que confere responde; quem capturou lê e sabe quem confere", () => {
  const conferindo = vistaParaConferir({ ...VISTA, parte: "inquilino" });
  assert.equal(conferindo.podeResponder, true);
  assert.equal(conferindo.aviso, null);
  assert.deepEqual(conferindo.contador, { aceites: 0, contestados: 0, porConferir: 3, total: 3 });
  assert.equal(conferindo.comodos[0].itens[0].estado, "Dano");
  const capturou = vistaParaConferir({ ...VISTA, parte: "proprietario" });
  assert.equal(capturou.podeResponder, false);
  assert.equal(capturou.aviso, "Quem confere esta vistoria é o morador. Você registou os itens e acompanha aqui as respostas.");
  const fim = vistaParaConferir({ ...VISTA, parte: "inquilino", encerrada: true });
  assert.equal(fim.podeResponder, false);
  assert.equal(fim.aviso, "O prazo para conferir já terminou.");
});

test("a contestação de um item: o contexto, a nota como foi escrita e as fotos de entrada (do mesmo cômodo) e de saída", () => {
  const c = contestacaoDoItem({ ...VISTA, parte: "inquilino", itemId: "i1", imovel: "Casa 3 quartos, Tibery", itensEntrada: ENTRADA_SALA });
  assert.deepEqual(c, {
    contexto: "Sala · Vistoria de saída · Casa 3 quartos, Tibery",
    descricao: "uma marca nova na parede da sala",
    fotoEntrada: "https://x/entrada-sala.jpg",
    fotoSaida: "https://x/i1.jpg",
  });
  // Na entrada não há "antes": a foto do item é a da entrada.
  const naEntrada = contestacaoDoItem({ tipo: "entrada", regime: "item_a_item", encerrada: false, parte: "proprietario", itemId: "e1", imovel: "Casa", itens: ENTRADA_SALA, respostas: [], itensEntrada: [] });
  assert.deepEqual(naEntrada && [naEntrada.fotoEntrada, naEntrada.fotoSaida], ["https://x/entrada-sala.jpg", null]);
  // Não abre: quem capturou, item já respondido, prazo encerrado, regime anterior, item que não existe.
  assert.equal(contestacaoDoItem({ ...VISTA, parte: "proprietario", itemId: "i1", imovel: "Casa", itensEntrada: [] }), null);
  assert.equal(contestacaoDoItem({ ...VISTA, respostas: [{ ...resp("i1", "confere"), fotoUrl: null }], parte: "inquilino", itemId: "i1", imovel: "Casa", itensEntrada: [] }), null);
  assert.equal(contestacaoDoItem({ ...VISTA, encerrada: true, parte: "inquilino", itemId: "i1", imovel: "Casa", itensEntrada: [] }), null);
  assert.equal(contestacaoDoItem({ ...VISTA, regime: "opcao_b", parte: "inquilino", itemId: "i1", imovel: "Casa", itensEntrada: [] }), null);
  assert.equal(contestacaoDoItem({ ...VISTA, parte: "inquilino", itemId: "nada", imovel: "Casa", itensEntrada: [] }), null);
});

test("TRAVAS no servidor: a ação de cada item passa pela regra pura; os dois regimes não se misturam; a página separa o regime antigo", () => {
  const acoes = fonteSemComentarios(ler("src/lib/data/conferencia-actions.ts"));
  const porItem = acoes.slice(acoes.indexOf("export async function responderItemConferencia"), acoes.indexOf("export interface ConferenciaView"));
  // A regra pura decide, com o lado de quem pede (do contrato, nunca do pedido), o lado de quem registou o item, o regime e o prazo de hoje.
  assert.match(porItem, /decidirRespostaItem\(\{/);
  assert.match(porItem, /regime: regimeDaConferencia\(/);
  assert.match(porItem, /encerrada: janelaEncerrada\(input\.tipo, ctx\.entrada, new Date\(\), ctx\.gravado\[input\.tipo\]\)/);
  assert.match(porItem, /parte: ctx\.parte,\s*item: \{ id: item\.id as string, parte: item\.parte as ParteConferencia \}/);
  assert.match(porItem, /parte: ctx\.parte,\s*autor_id: ctx\.uid,/);
  assert.match(porItem, /if \(!d\.ok\) return \{ ok: false, error: d\.erro \}/);
  // O item tem de ser desta conferência; a resposta repetida esbarra no índice único (23505); a foto é da pasta de quem responde.
  assert.match(porItem, /\.eq\("id", input\.itemId\)\.eq\("conferencia_id", conf\.id\)/);
  assert.match(porItem, /error\.code === "23505"\) return \{ ok: false/);
  assert.match(porItem, /d\.resposta\.fotoPath && !d\.resposta\.fotoPath\.startsWith\(`\$\{ctx\.uid\}\/`\)/);
  assert.match(porItem, /if \(await estaFechada\(admin, input\.contratoId, input\.tipo\)\) return/);
  // A resposta ao registo inteiro (Option B) é recusada quando já há respostas item a item.
  const doRegisto = acoes.slice(acoes.indexOf("export async function responderConferencia"), acoes.indexOf("export async function responderItemConferencia"));
  assert.match(doRegisto, /from\("conferencia_item_respostas"\)\.select\("item_id", \{ count: "exact", head: true \}\)\.eq\("conferencia_id", conf\.id\)/);
  assert.match(doRegisto, /if \(!porItem\.error && \(porItem\.count \?\? 0\) > 0\) return erro\(ERRO_JA_ITEM_A_ITEM\)/);
  // A página: o regime antigo só se lê (sem Confere/Contesta), e o resto passa pela vista pura.
  const pagina = fonteSemComentarios(ler("src/app/(dashboard)/dashboard/estadia/[contratoId]/conferencia/[tipo]/conferir/page.tsx"));
  const antigo = pagina.slice(pagina.indexOf('if (regime === "opcao_b")'), pagina.indexOf("respostasDosItens(contratoId"));
  assert.ok(antigo.length > 0 && !/ListaParaConferir|ContestacaoItem/.test(antigo), "no regime antigo a página não mostra Confere/Contesta");
  assert.match(pagina, /vistaParaConferir\(base\)/);
  assert.match(pagina, /contestacaoDoItem\(\{ \.\.\.base/);
});
