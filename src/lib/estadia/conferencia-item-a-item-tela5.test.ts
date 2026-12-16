/*
  Check-in, tela 5 (ordem do Gerente de 15/12/2026; decisão (A) do coordenador: o mockup checkin-checkout-completo
  substitui a Option B do Prompt 35B). A conferência item a item:
  - um lado captura e o outro confere: na entrada o morador captura e o proprietário confere; na saída, ao contrário
    (a tela 5 do mockup: "O Paulo registou … Você pode aceitar ou contestar", vista pela moradora na saída);
  - o lado que confere responde a cada item, uma vez: "Confere" ou "Contesta" (com motivo e, se quiser, uma foto dele);
  - contestado segue para a divergência (a Central, item a item); aceite fica aceite;
  - a conferência antiga (Option B: resposta ao registo inteiro) fica no regime em que nasceu (conferencias.regime, 0421);
    a que nasce a partir da tela 5 é item a item;
  - as notas das partes ficam como as escreveram; o prazo é o de lib/conferencia.ts.
  Roda: node --test src/lib/estadia/conferencia-item-a-item-tela5.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import {
  itensParaConferir,
  estadoDoItem,
  contadorDaConferencia,
  listaPorComodo,
  contestacoesParaCentral,
  fraseDoItemContestado,
  TEXTOS_CONTESTACAO,
  type RespostaGravada,
} from "./conferencia-item-a-item.ts";
import { decidirRespostaItem, estadoConferencia, ladoQueCaptura, ladoQueConfirma, MOTIVO_MAX, regimeDaConferencia } from "../conferencia.ts";
import { aberturaDaConferencia, TEXTO_REGRA_ITEM_A_ITEM, TEXTO_REGRA_OPCAO_B } from "./abertura-conferencia.ts";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";

const RAIZ = new URL("../../../", import.meta.url).pathname;
const ler = (p: string) => readFileSync(join(RAIZ, p), "utf8");

const SAIDA = [
  { id: "i1", parte: "proprietario" as const, comodo: "Sala", descricao: "uma marca nova na parede da sala", estado: "dano", fotoUrl: null, criadoEm: "2027-04-10T15:00:00Z" },
  { id: "i2", parte: "proprietario" as const, comodo: "Sala", descricao: "Sofá sem manchas", estado: "ok", fotoUrl: null, criadoEm: "2027-04-10T15:01:00Z" },
  { id: "i3", parte: "proprietario" as const, comodo: "Cozinha", descricao: "Bancada com risco fino perto da pia, cerca de 5 cm", estado: "desgaste_normal", fotoUrl: null, criadoEm: "2027-04-10T15:02:00Z" },
];
const resp = (itemId: string, decisao: "confere" | "contesta", parte: "proprietario" | "inquilino" = "inquilino"): RespostaGravada => ({
  itemId,
  parte,
  decisao,
  motivo: decisao === "contesta" ? "A marca já estava na entrada." : null,
  fotoPath: null,
  decididoEm: "2027-04-11T10:00:00Z",
});
// A regra de cada resposta é decidirRespostaItem (lib/conferencia.ts, 0421); estas travas são as da ordem da tela 5.
const BASE = { tipo: "saida" as const, regime: "item_a_item" as const, janelaEncerrada: false, decisao: "confere" as const, motivo: "", fotoPath: null };

test("quem captura e quem confere: entrada morador/proprietário; saída ao contrário", () => {
  assert.equal(ladoQueCaptura("entrada"), "inquilino");
  assert.equal(ladoQueConfirma("entrada"), "proprietario");
  assert.equal(ladoQueCaptura("saida"), "proprietario");
  assert.equal(ladoQueConfirma("saida"), "inquilino");
});

test("TRAVA 1: o lado que capturou não consegue responder aos próprios itens", () => {
  const r = decidirRespostaItem({ ...BASE, parte: "proprietario", item: SAIDA[0], respostasItem: [] });
  assert.equal(r.ok, false);
  assert.match(!r.ok ? r.erro : "", /quem confere os itens desta vistoria é o inquilino/i);
  // Na entrada, o morador captura: também não responde aos seus.
  const e = decidirRespostaItem({ ...BASE, tipo: "entrada", parte: "inquilino", item: { id: "e1", parte: "inquilino" }, respostasItem: [] });
  assert.equal(e.ok, false);
  // O lado que confere responde.
  assert.deepEqual(decidirRespostaItem({ ...BASE, parte: "inquilino", item: SAIDA[0], respostasItem: [] }), { ok: true, motivo: null, fotoPath: null });
});

test("TRAVA 1b: um item registado pelo lado que confere (regime antigo) não entra para conferir", () => {
  const meu = { id: "x", parte: "inquilino" as const };
  const r = decidirRespostaItem({ ...BASE, parte: "inquilino", item: meu, respostasItem: [] });
  assert.equal(r.ok, false);
  assert.match(!r.ok ? r.erro : "", /item registrado pela outra parte/);
  assert.deepEqual(itensParaConferir("saida", [...SAIDA, { ...SAIDA[0], id: "x", parte: "inquilino" as const }]).map((i) => i.id), ["i1", "i2", "i3"]);
});

test("TRAVA 2: cada item só aceita uma resposta da parte que confere", () => {
  const ja = [resp("i1", "confere")];
  const r = decidirRespostaItem({ ...BASE, parte: "inquilino", item: SAIDA[0], respostasItem: ja, decisao: "contesta", motivo: "Mudei de ideia" });
  assert.equal(r.ok, false);
  assert.match(!r.ok ? r.erro : "", /já respondeu este item/i);
  // A resposta de outro item não conta.
  assert.equal(decidirRespostaItem({ ...BASE, parte: "inquilino", item: SAIDA[1], respostasItem: ja }).ok, true);
  // Duas respostas gravadas para o mesmo item (o banco não deixa): vale a primeira, a mais antiga.
  const duas = [{ ...resp("i1", "contesta"), decididoEm: "2027-04-11T09:00:00Z" }, resp("i1", "confere")];
  assert.equal(estadoDoItem("i1", duas), "contestado");
  assert.equal(estadoDoItem("i1", [...duas].reverse()), "contestado");
});

test("contestar pede o motivo (até o limite de sempre); a foto do lado que confere é opcional e validada", () => {
  const sem = decidirRespostaItem({ ...BASE, parte: "inquilino", item: SAIDA[0], respostasItem: [], decisao: "contesta", motivo: "   " });
  assert.equal(sem.ok, false);
  const longo = decidirRespostaItem({ ...BASE, parte: "inquilino", item: SAIDA[0], respostasItem: [], decisao: "contesta", motivo: "x".repeat(MOTIVO_MAX + 1) });
  assert.equal(longo.ok, false);
  const com = decidirRespostaItem({ ...BASE, parte: "inquilino", item: SAIDA[0], respostasItem: [], decisao: "contesta", motivo: "  A marca já estava.  ", fotoPath: "uid-1/foto.jpg" });
  assert.deepEqual(com, { ok: true, motivo: "A marca já estava.", fotoPath: "uid-1/foto.jpg" });
  const fora = decidirRespostaItem({ ...BASE, parte: "inquilino", item: SAIDA[0], respostasItem: [], decisao: "contesta", motivo: "m", fotoPath: "../outro/foto.jpg" });
  assert.equal(fora.ok, false);
  // "Confere" não leva motivo nem foto.
  assert.deepEqual(decidirRespostaItem({ ...BASE, parte: "inquilino", item: SAIDA[0], respostasItem: [], motivo: "ignorado", fotoPath: "uid-1/f.jpg" }), { ok: true, motivo: null, fotoPath: null });
});

test("o prazo é o de hoje: com a janela encerrada, nada mais se responde", () => {
  const r = decidirRespostaItem({ ...BASE, parte: "inquilino", item: SAIDA[0], respostasItem: [], janelaEncerrada: true });
  assert.equal(r.ok, false);
  assert.match(!r.ok ? r.erro : "", /prazo/i);
});

test("TRAVA 3: a conferência antiga (Option B) fica no regime em que nasceu e conta como antes", () => {
  // O regime é a coluna (0421): as de antes são opcao_b (o default); a linha lida sem ela também.
  assert.equal(regimeDaConferencia({ regime: "opcao_b" }), "opcao_b");
  assert.equal(regimeDaConferencia({}), "opcao_b");
  assert.equal(regimeDaConferencia({ regime: "item_a_item" }), "item_a_item");
  // Nela não se responde item a item.
  const r = decidirRespostaItem({ ...BASE, regime: "opcao_b", parte: "inquilino", item: SAIDA[0], respostasItem: [] });
  assert.equal(r.ok, false);
  assert.match(!r.ok ? r.erro : "", /não é respondida item a item/i);
  // O estado do registo inteiro, que o acerto e o fecho leem, continua o mesmo.
  const legado = [{ parte: "proprietario" as const, decisao: "confirmou" as const, motivo: null }];
  assert.equal(estadoConferencia([...legado, { parte: "inquilino", decisao: "confirmou", motivo: null }]), "confirmada");
  assert.equal(estadoConferencia([{ parte: "inquilino", decisao: "contestou", motivo: "m" }]), "contestada");
  // O fecho (CND) e o dossiê da caução continuam a ler o registo inteiro, como antes.
  const fecho = fonteSemComentarios(ler("src/lib/fiscal/conferencia-fechamento.ts"));
  assert.match(fecho, /from\("conferencia_respostas"\)\.select\("parte, decisao, motivo, decidido_em"\)/);
  const dossie = fonteSemComentarios(ler("src/lib/caucao/dossie-servidor.ts"));
  assert.match(dossie, /from\("conferencias"\)\.select\("fechada_em"\)/);
  // A antiga continua a abrir: na tela 2 com a regra de sempre e o roteiro; no contrato com Confirmar/Contestar.
  const ABRE = { tipo: "entrada" as const, papel: "proprietario" as const, status: "ativo", assinadoPorAmbos: true, contratoId: "k1", imovel: { titulo: "Casa", cidade: null }, morador: "Marina", ficha: null, banheiros: null, conferencia: null, prazoEm: null, janelaEncerrada: false };
  const antiga = aberturaDaConferencia({ ...ABRE, regime: "opcao_b" })!;
  assert.equal(antiga.regra, TEXTO_REGRA_OPCAO_B);
  assert.match(antiga.botao.href, /\/roteiro$/);
  const nova = aberturaDaConferencia({ ...ABRE, regime: "item_a_item" })!;
  assert.equal(nova.regra, TEXTO_REGRA_ITEM_A_ITEM);
  assert.deepEqual(nova.botao, { rotulo: "Conferir os itens", href: "/dashboard/estadia/k1/conferencia/entrada/conferir" }, "quem confere vai à lista");
  assert.match(aberturaDaConferencia({ ...ABRE, papel: "inquilino", regime: "item_a_item" })!.botao.href, /\/roteiro$/, "quem captura vai ao roteiro");
  assert.deepEqual(nova.quem.map((q) => q.texto), ["Faz a captura: registra o que vê, cômodo por cômodo.", "Confere cada item do morador: aceita ou contesta, com o motivo."]);
  const contrato = fonteSemComentarios(ler("src/components/contrato/conferencia-contrato.tsx"));
  assert.match(contrato, /const itemAItem = conf \? conf\.regime === "item_a_item" : true;/);
  assert.match(contrato, /\{parte && !itemAItem && !respondeu && !travada && liberado && \(/);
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
const VISTA = { tipo: "saida" as const, regime: "item_a_item" as const, encerrada: false, itens: SAIDA.map((i) => ({ ...i, fotoUrl: `https://x/${i.id}.jpg` })), respostas: [] as (RespostaGravada & { fotoUrl: string | null })[] };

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

test("TRAVAS no servidor: a ação de cada item passa pela regra; os dois regimes não se misturam; a conferência nova nasce item a item", () => {
  const acoes = fonteSemComentarios(ler("src/lib/data/conferencia-actions.ts"));
  const porItem = acoes.slice(acoes.indexOf("export async function responderItemConferencia"), acoes.indexOf("export interface ConferenciaView"));
  // A regra decide, com o regime da coluna, o lado de quem pede (do contrato, nunca do pedido), o lado de quem registou o item e o prazo de hoje.
  assert.match(porItem, /decidirRespostaItem\(\{/);
  assert.match(porItem, /from\("conferencias"\)\.select\("id, regime"\)/);
  assert.match(porItem, /regime: regimeDaConferencia\(conf\),/);
  assert.match(porItem, /janelaEncerrada: janelaEncerrada\(input\.tipo, ctx\.entrada, new Date\(\), ctx\.gravado\[input\.tipo\]\)/);
  assert.match(porItem, /parte: ctx\.parte,\s*item: \{ id: item\.id as string, parte: item\.parte as ParteConferencia \}/);
  assert.match(porItem, /parte: ctx\.parte,\s*autor_id: ctx\.uid,/);
  assert.match(porItem, /if \(!d\.ok\) return \{ ok: false, error: d\.erro \}/);
  // O item tem de ser desta conferência; a resposta repetida esbarra no índice único (23505); a foto é da pasta de quem responde.
  assert.match(porItem, /\.eq\("id", input\.itemId\)\.eq\("conferencia_id", conf\.id\)/);
  assert.match(porItem, /error\.code === "23505"\) return \{ ok: false/);
  assert.match(porItem, /d\.fotoPath && !d\.fotoPath\.startsWith\(`\$\{ctx\.uid\}\/`\)/);
  assert.match(porItem, /if \(await estaFechada\(admin, input\.contratoId, input\.tipo\)\) return/);
  // A resposta ao registo inteiro (Option B) é recusada na conferência item a item.
  const doRegisto = acoes.slice(acoes.indexOf("export async function responderConferencia"), acoes.indexOf("export async function responderItemConferencia"));
  assert.match(doRegisto, /if \(regimeDaConferencia\(conf\) === "item_a_item"\) return erro\(ERRO_JA_ITEM_A_ITEM\)/);
  assert.equal((doRegisto.match(/select\("id, regime"\)/g) ?? []).length, 2, "as duas leituras da conferência trazem o regime");
  // A conferência que nasce agora é item a item; a que já existia fica como estava (ignoreDuplicates).
  const janela = fonteSemComentarios(ler("src/lib/data/janela-conferencia.ts"));
  assert.match(janela, /upsert\(\{ contrato_id: p\.contratoId, tipo: p\.tipo, aberta_por: p\.abertaPor, regime: "item_a_item", \.\.\.marca \}, \{ onConflict: "contrato_id,tipo", ignoreDuplicates: true \}\)/);
  // A vista traz o regime da coluna.
  assert.match(acoes, /select\("id, tipo, aviso_foto_em, chaves_entregues_em, regime"\)/);
  assert.match(acoes, /regime: regimeDaConferencia\(c as \{ regime\?: string \| null \}\),/);
  // A página: o regime antigo só se lê (sem Confere/Contesta), e o resto passa pela vista pura.
  const pagina = fonteSemComentarios(ler("src/app/(dashboard)/dashboard/estadia/[contratoId]/conferencia/[tipo]/conferir/page.tsx"));
  assert.match(pagina, /const regime = conf \? conf\.regime : "item_a_item";/);
  const antigo = pagina.slice(pagina.indexOf('if (conf && regime === "opcao_b")'), pagina.indexOf("respostasDosItens(contratoId"));
  assert.ok(antigo.length > 30 && !/ListaParaConferir|ContestacaoItem/.test(antigo), "no regime antigo a página não mostra Confere/Contesta");
  assert.match(pagina, /vistaParaConferir\(base\)/);
  assert.match(pagina, /contestacaoDoItem\(\{ \.\.\.base/);
});

test("fidelidade: as capturas do mockup refazem-se no laboratório (linhas-de-base.yml), não na máquina de quem constrói", () => {
  // A 1.ª prévia (0d5084fa) reprovou a t2475 com 7,9% a 390 e 18 px a mais a 1280: as capturas tinham sido tiradas fora da
  // imagem oficial do Playwright, que desenha o texto de outra largura. Como a C8 da F1: a referência sai do laboratório.
  const wf = ler(".github/workflows/linhas-de-base.yml");
  assert.match(wf, /so_capturas_checkin_tela5:/, "o disparo manual tem a opção das capturas da tela 5");
  const passo = wf.slice(wf.indexOf("- name: Refazer as capturas da tela 5 do check-in"), wf.indexOf("- name: Listar o que mudou"));
  assert.match(passo, /git fetch --no-tags --depth=1 origin 65c75e6b9154be0b09e91d916ecfb7ace331cd7c/, "o mockup é o do commit fixado");
  assert.match(passo, /npx playwright test t2486-checkin-tela5-capturas/);
  assert.match(passo, /GERAR_CAPTURAS_CHECKIN_TELA5: "1"/);
  assert.match(passo, /mcr\.microsoft\.com\/playwright:/, "na imagem oficial do Playwright, a mesma da prévia");
  // Asserção alterada (tela 6): o passo por defeito pode ganhar mais saltos `&& !inputs.so_capturas_…` depois do da
  // tela 5 (a tela 6 junta o seu); o da tela 5 continua obrigatório.
  assert.match(wf, /if: \$\{\{ !inputs\.so_capturas_f1 && !inputs\.so_capturas_e1427 && !inputs\.so_capturas_cadastro_passo3 && !inputs\.so_capturas_checkin_tela5( && !inputs\.so_capturas_\w+)* \}\}/);
  assert.match(wf, /git ls-files -m -o --exclude-standard [^\n]*docs\/capturas\/checkin-tela5/, "as capturas entram na evidência");
  // A t2486 só escreve a pedido; numa corrida normal salta, e a t2475 compara com as do repositório.
  const t2486 = ler("tests/e2e/specs/t2486-checkin-tela5-capturas.spec.ts");
  assert.match(t2486, /test\.skip\(process\.env\.GERAR_CAPTURAS_CHECKIN_TELA5 !== "1"/);
  assert.match(t2486, /docs\/capturas\/checkin-tela5/);
  // Nenhuma outra forma de gerar: o script local saiu.
  assert.throws(() => ler("scripts/capturas-checkin-tela5.cjs"));
});

// Defeito da prova do Gerente (15/12, VN-CT-72174EE5, digest 810333709): a página /conferir passava a função
// `hrefContestar` ao componente de cliente ListaParaConferir, e o Next recusa funções nas props que atravessam do
// servidor para o cliente ("Functions cannot be passed directly to Client Components"). A tela do dono abria só o erro.
test("conferir: nenhuma função atravessa do servidor para a ListaParaConferir (digest 810333709)", () => {
  const lista = fonteSemComentarios(ler("src/components/estadia/lista-para-conferir.tsx"));
  const props = lista.slice(lista.indexOf("export interface ListaParaConferirProps"), lista.indexOf("\n}", lista.indexOf("export interface ListaParaConferirProps")));
  assert.doesNotMatch(props, /=>/, "as props da lista são só dados serializáveis");
  assert.match(props, /hrefContestarBase: string;/);
  assert.match(lista, /href=\{`\$\{p\.hrefContestarBase\}\?item=\$\{encodeURIComponent\(i\.id\)\}`\}/);
  const pagina = fonteSemComentarios(ler("src/app/(dashboard)/dashboard/estadia/[contratoId]/conferencia/[tipo]/conferir/page.tsx"));
  assert.match(pagina, /hrefContestarBase=\{aqui\}/);
});

test("nenhuma página ou ficheiro de servidor em src/app passa uma função inline como prop (o erro 810333709 em geral)", () => {
  const raiz = join(RAIZ, "src/app");
  const achados: string[] = [];
  const andar = (dir: string) => {
    for (const n of readdirSync(dir)) {
      const p = join(dir, n);
      if (statSync(p).isDirectory()) andar(p);
      else if (p.endsWith(".tsx")) {
        const fonte = readFileSync(p, "utf8");
        if (/^\s*["']use client["']/.test(fonte)) continue;
        if (/=\{\s*(async\s*)?\([^)]*\)\s*=>/.test(fonteSemComentarios(fonte))) achados.push(p.slice(raiz.length + 1));
      }
    }
  };
  andar(raiz);
  assert.deepEqual(achados, []);
});
