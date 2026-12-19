/*
  Mensagens, fatia 1 (mockups aprovados de 17/12 e as 8 respostas do coordenador, §82, 19/12): a lista e o vazio.
  Resposta 5: os filtros são por papel ("Todas" · "Como morador" · "Como proprietário", mais "Como avaliador" só para quem
  tem esse papel), não por origem. Resposta 7: o que existe e o mockup não mostra fica. Resposta 2: PT-BR.
  O §66 fica: a regra do contato segue no vazio dos três modos.
  Roda: node --test --experimental-strip-types src/lib/mensagens/f2-lista-por-papel.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import { FILTROS, filtrosVisiveis, papelDaConversa, type Filtro } from "../mensagens-filtros.ts";
import { rotuloDoPapelDoItem } from "../menu-unico/modo-do-item.ts";
import { miniaturaDoItem } from "./miniatura-do-item.ts";
import { horaDaLista } from "./hora-da-bolha.ts";
import { NOTA_RODAPE_LISTA, NOTA_VAZIO_EQUIPE_VIVA, REGRA_CONTATO_MENSAGENS_VAZIO, TEXTO_MENSAGENS_VAZIO, TITULO_MENSAGENS_VAZIO } from "../mensagens-vazio.ts";
import { ACOES_MENSAGENS_VAZIO } from "../painel/textos-por-modo.ts";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";

const U = "eu";
const ids = (l: { id: Filtro }[]) => l.map((f) => f.id);
const zero: Record<Filtro, number> = { todas: 3, inquilino: 2, proprietario: 1, parceiros: 0, suporte: 0 };
const TELA = fonteSemComentarios(readFileSync("src/app/(dashboard)/dashboard/mensagens/messages-client.tsx", "utf8"));

test("resposta 5: os chips são por papel, na ordem da tela 8, e não há chip por origem nem «Falar com a Viva»", () => {
  assert.deepEqual(FILTROS.map((f) => f.rotulo), ["Todas", "Como morador", "Como proprietário", "Como avaliador"]);
  assert.deepEqual(FILTROS.map((f) => f.id), ["todas", "inquilino", "proprietario", "parceiros"]);
  for (const origem of ["Perguntas", "Pedidos", "Estadias", "Falar com a Viva", "Parceiros"]) {
    assert.ok(!FILTROS.some((f) => f.rotulo === origem), `sem o chip «${origem}»`);
  }
});

test("resposta 5: «Como avaliador» só aparece para quem tem esse papel (ou com o chip escolhido)", () => {
  assert.deepEqual(ids(filtrosVisiveis("owner", zero, "todas", { avaliador: false })), ["todas", "inquilino", "proprietario"]);
  assert.deepEqual(ids(filtrosVisiveis("owner", zero, "todas", { avaliador: true })), ["todas", "inquilino", "proprietario", "parceiros"]);
  assert.deepEqual(ids(filtrosVisiveis("owner", zero, "parceiros", { avaliador: false })), ["todas", "inquilino", "proprietario", "parceiros"]);
});

test("E1391 fica (regra decidida, §27): no modo morador, «Como proprietário» sem conversa não aparece", () => {
  const soMora: Record<Filtro, number> = { ...zero, proprietario: 0 };
  assert.deepEqual(ids(filtrosVisiveis("tenant", soMora, "todas", { avaliador: false })), ["todas", "inquilino"]);
  assert.deepEqual(ids(filtrosVisiveis("tenant", soMora, "proprietario", { avaliador: false })), ["todas", "inquilino", "proprietario"]);
});

test("resposta 5: na conversa de um pedido de serviço, só o lado do avaliador é «Como avaliador»; o cliente fica no papel dele", () => {
  // O avaliador (eu sou o parceiro do pedido).
  assert.equal(papelDaConversa({ propertyId: "p1", donoDoImovelId: "dono", pedidoParceiroId: "ped", clienteDoPedidoId: "dono" }, U), "parceiros");
  // O dono que pediu a avaliação do imóvel dele.
  assert.equal(papelDaConversa({ propertyId: "p1", donoDoImovelId: U, pedidoParceiroId: "ped", clienteDoPedidoId: U }, U), "proprietario");
  // O morador que pediu um serviço na casa onde mora.
  assert.equal(papelDaConversa({ propertyId: "p1", donoDoImovelId: "dono", pedidoParceiroId: "ped", clienteDoPedidoId: U }, U), "inquilino");
  // Sem imóvel, quem pediu é morador.
  assert.equal(papelDaConversa({ pedidoParceiroId: "ped", clienteDoPedidoId: U }, U), "inquilino");
});

test("a etiqueta de cada item diz o papel: «Como avaliador» e, na conversa com a equipe, «Suporte» (tela 8)", () => {
  assert.equal(rotuloDoPapelDoItem("parceiros"), "Como avaliador");
  assert.equal(rotuloDoPapelDoItem("suporte"), "Suporte");
  assert.equal(rotuloDoPapelDoItem("inquilino"), "Como morador");
  assert.equal(rotuloDoPapelDoItem("proprietario"), "Como proprietário");
});

test("telas 1 e 8: a hora da última mensagem à direita (hoje 9:12, ontem, dia da semana, data)", () => {
  const agora = new Date("2026-12-19T15:00:00-03:00");
  assert.equal(horaDaLista("2026-12-19T09:12:00-03:00", agora), "9:12");
  assert.equal(horaDaLista("2026-12-18T20:00:00-03:00", agora), "ontem");
  assert.equal(horaDaLista("2026-12-14T10:00:00-03:00", agora), "seg");
  assert.equal(horaDaLista("2026-12-02T10:00:00-03:00", agora), "02/12");
  assert.equal(horaDaLista("2025-11-02T10:00:00-03:00", agora), "02/11/2025");
  assert.equal(horaDaLista(undefined, agora), null);
  assert.equal(horaDaLista("nada", agora), null);
});

test("telas 1 e 8: a nota de rodapé da lista é a do mockup", () => {
  assert.equal(NOTA_RODAPE_LISTA, "Cada conversa nasce ligada a um imóvel, a um pedido ou a uma estadia. Nunca é uma conversa solta.");
});

test("tela 2 em PT-BR: o título com «você», a nota da equipe da Viva e o botão «Buscar um imóvel» do morador", () => {
  assert.equal(TITULO_MENSAGENS_VAZIO, "Você ainda não tem conversas");
  assert.equal(NOTA_VAZIO_EQUIPE_VIVA, "As conversas com a equipe da Viva aparecem nesta mesma lista, com o nome da Viva.");
  assert.deepEqual(ACOES_MENSAGENS_VAZIO.tenant.botao, { rotulo: "Buscar um imóvel", href: "/buscar" });
});

test("§66 fica: o corpo do vazio dos três modos segue com a regra do contato, sem mudar uma letra", () => {
  assert.ok(TEXTO_MENSAGENS_VAZIO.endsWith(REGRA_CONTATO_MENSAGENS_VAZIO));
  for (const modo of ["tenant", "owner", "avaliador"] as const) {
    assert.ok(ACOES_MENSAGENS_VAZIO[modo].corpo.endsWith(REGRA_CONTATO_MENSAGENS_VAZIO), modo);
  }
});

test("a tela: chips por filtrosVisiveis com o papel de avaliador da conta, dentro da coluna da lista (desktop)", () => {
  assert.match(TELA, /useParceiroAprovado\(\)/);
  assert.match(TELA, /filtrosVisiveis\(modoDaCaixa, contagem, filtro, \{ avaliador: contaAvaliadora \}\)/);
  // Os chips vivem dentro do <aside> da lista: no desktop ficam na coluna de 360 px, não por cima das duas colunas.
  const aside = TELA.slice(TELA.indexOf("<aside"), TELA.indexOf("</aside>"));
  assert.match(aside, /aria-label="Filtrar conversas"/);
  assert.match(aside, /data-testid="mensagens-filtro-adiadas"/);
  assert.match(TELA, /md:grid-cols-\[360px_minmax\(0,1fr\)\]/);
});

test("a tela: cada item tem a hora e o contador à direita, um bloco de cor com a casa sem foto, e a nota de rodapé", () => {
  const aside = TELA.slice(TELA.indexOf("<aside"), TELA.indexOf("</aside>"));
  assert.match(aside, /data-testid="mensagens-hora"/);
  assert.match(aside, /horaDaLista\(/);
  // O contador fica à direita, depois da hora (na mesma linha: trava MS-3 abaixo), não junto ao nome.
  assert.ok(aside.indexOf('data-testid="mensagens-hora"') < aside.indexOf('data-testid="mensagens-nao-lidas"'));
  assert.match(aside, /data-testid="mensagens-sem-foto"/);
  // A foto que não carrega cai no mesmo bloco (nunca a imagem partida).
  assert.match(aside, /onError=/);
  assert.match(aside, /data-testid="mensagens-nota-rodape"/);
  assert.match(aside, /NOTA_RODAPE_LISTA/);
});

test("a tela: o vazio tem o título novo, o botão cheio, a nota da equipe e mantém «Como funciona a conversa» (resposta 7)", () => {
  assert.match(TELA, /data-testid="mensagens-vazio-nota"/);
  assert.match(TELA, /NOTA_VAZIO_EQUIPE_VIVA/);
  const vazio = TELA.slice(TELA.indexOf('data-testid="mensagens-vazio"'), TELA.indexOf('data-testid="mensagens-vazio-nota"'));
  assert.match(vazio, /variant="primary"/);
  assert.match(TELA, /Como funciona a conversa/);
});

test("resposta 7: as peças de segurança e as do dia a dia ficam (PIX, Denunciar, Não envie documentos, Adiar, Respostas rápidas)", () => {
  assert.match(TELA, /<AvisoAntigolpe/);
  assert.match(TELA, /<DenunciarConversa/);
  assert.match(TELA, /AVISO_DOCUMENTOS/);
  assert.match(TELA, /data-testid="conversa-adiar"|PRAZOS_ADIAR/);
  assert.match(TELA, /<RespostasRapidasConversa/);
});

/* Curas da mordida da Pista 4 (comentários 7870778354 e 7870879842, cabeça 46970136a). */
const DADOS = fonteSemComentarios(readFileSync("src/lib/data/messages.ts", "utf8"));

test("MS-1: o servidor lê o cliente_id do pedido e reaplica o papel do cliente (P3 e P4 morrem)", () => {
  // O select dos pedidos traz o cliente_id ao lado da foto do parceiro.
  assert.match(DADOS, /from\("parceiro_pedidos"\)\.select\("id, cliente_id, parceiro:parceiros\(avatar_path\)"\)/);
  // O mapa do cliente de cada pedido é preenchido (P3).
  assert.match(DADOS, /if \(p\.cliente_id\) clienteDoPedido\.set\(p\.id, p\.cliente_id\);/);
  // Na conversa do pedido, o papel é recalculado com o cliente (P4): lido do mapa e passado ao papelDaConversa.
  assert.match(
    DADOS,
    /const cliente = clienteDoPedido\.get\(c\.pedidoParceiroId\);\s*if \(cliente\) c\.papel = papelDaConversa\(\{ propertyId: c\.propertyId, donoDoImovelId: c\.donoDoImovelId, pedidoParceiroId: c\.pedidoParceiroId, clienteDoPedidoId: cliente \}, eu\);/
  );
  // E o dono do imóvel chega à conversa (sem ele, o cliente dono cairia em morador).
  assert.match(DADOS, /\.\.\.\(m\.property\?\.owner_id \? \{ donoDoImovelId: m\.property\.owner_id \} : \{\}\)/);
});

test("MS-2 (P21): a nota da equipe da Viva está DENTRO do parágrafo do vazio", () => {
  assert.match(TELA, /<p className="[^"]*" data-testid="mensagens-vazio-nota">\s*\{NOTA_VAZIO_EQUIPE_VIVA\}\s*<\/p>/);
});

test("MS-2 (P17): a miniatura de cada item — foto, casa (conversa de imóvel ou de pedido sem foto) ou avatar", () => {
  assert.equal(miniaturaDoItem({ foto: "f.jpg", propertyId: "p" }, false), "foto");
  assert.equal(miniaturaDoItem({ foto: "f.jpg", propertyId: "p" }, true), "casa");
  assert.equal(miniaturaDoItem({ propertyId: "p" }, false), "casa");
  assert.equal(miniaturaDoItem({ pedidoParceiroId: "ped" }, false), "casa");
  assert.equal(miniaturaDoItem({}, false), "avatar");
  assert.equal(miniaturaDoItem({ foto: "f.jpg" }, true), "avatar");
  // A tela desenha o bloco de cor exatamente no caso "casa".
  const aside = TELA.slice(TELA.indexOf("<aside"), TELA.indexOf("</aside>"));
  assert.match(aside, /const miniatura = miniaturaDoItem\(c, !!fotoPartida\[c\.id\]\);/);
  assert.match(aside, /miniatura === "foto" \? \(/);
  assert.match(aside, /\) : miniatura === "casa" \? \([^<]*<span data-testid="mensagens-sem-foto"/);
});

test("MS-3 (P15): o contador das não lidas fica AO LADO da hora, na mesma linha (telas 1 e 8 e desktop do mockup)", () => {
  const aside = TELA.slice(TELA.indexOf("<aside"), TELA.indexOf("</aside>"));
  const m = aside.match(/<span className="([^"]*)" data-testid="mensagens-hora-e-contador">([^]*?)<\/span>\s*<\/button>/);
  assert.ok(m, "o bloco da hora e do contador existe");
  const [, classes, dentro] = m!;
  assert.match(classes, /\bflex-row\b/);
  assert.match(classes, /\bitems-center\b/);
  assert.doesNotMatch(classes, /\bflex-col\b/);
  assert.ok(dentro.indexOf('data-testid="mensagens-hora"') >= 0 && dentro.indexOf('data-testid="mensagens-hora"') < dentro.indexOf('data-testid="mensagens-nao-lidas"'));
});

test("nota da mordida (P13 e P14): a janela de 6 dias e o dia da semana no calendário de Brasília", () => {
  // 7 dias antes já é data, não dia da semana.
  assert.equal(horaDaLista("2026-12-12T10:00:00-03:00", new Date("2026-12-19T15:00:00-03:00")), "12/12");
  // Perto da meia-noite: 14/12 às 23:50 em Brasília é segunda, mesmo sendo 15/12 em UTC.
  assert.equal(horaDaLista("2026-12-14T23:50:00-03:00", new Date("2026-12-19T00:30:00-03:00")), "seg");
});
