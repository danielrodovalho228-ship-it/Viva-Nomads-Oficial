/*
  §29, fatia 1 (telas 1, 2 e 8 do mockup mensagens-sequencia-completa-celular-17-12.html): a lista das conversas.
  Regras puras da lista nova (atrás da chave MENSAGENS_V29): os quatro filtros do mockup, a etiqueta de cada conversa
  pela origem dela, a hora curta da lista e os textos da tela.
  Roda: node --test src/lib/mensagens/lista-v29.test.ts
*/
import test from "node:test";
import assert from "node:assert/strict";
import {
  FILTROS_V29,
  ROTULO_DO_TIPO,
  TEXTOS_LISTA_V29,
  conversasDoFiltro,
  horaDaLista,
  notaDaLista,
  tipoDaConversa,
} from "./lista-v29.ts";

test("L29-1: os quatro filtros do mockup, pela ordem: Todas, Perguntas, Pedidos, Estadias", () => {
  assert.deepEqual(FILTROS_V29.map((f) => f.rotulo), ["Todas", "Perguntas", "Pedidos", "Estadias"]);
  assert.deepEqual(FILTROS_V29.map((f) => f.id), ["todas", "perguntas", "pedidos", "estadias"]);
});

test("L29-2: a etiqueta de cada origem é a do mockup", () => {
  assert.deepEqual(ROTULO_DO_TIPO, { pergunta: "Pergunta", pedido: "Pedido", estadia: "Estadia", suporte: "Suporte" });
});

test("L29-3: a origem vem do dado quando existe; sem ele, só o que é certo (contrato → estadia, Viva → suporte)", () => {
  assert.equal(tipoDaConversa({ tipo: "pergunta" }), "pergunta");
  assert.equal(tipoDaConversa({ tipo: "pedido", contratoId: "c1" }), "pedido");
  assert.equal(tipoDaConversa({ contratoId: "c1" }), "estadia");
  assert.equal(tipoDaConversa({ papel: "suporte" }), "suporte");
  // Sem dado e sem contrato não se adivinha: pergunta e pedido só pela origem gravada.
  assert.equal(tipoDaConversa({ papel: "inquilino" }), null);
  assert.equal(tipoDaConversa({}), null);
});

test("L29-4: cada filtro mostra só a sua origem; a Viva e as sem origem ficam em Todas", () => {
  const cs = [
    { id: "a", tipo: "pergunta" as const },
    { id: "b", tipo: "pedido" as const },
    { id: "c", contratoId: "x" },
    { id: "d", papel: "suporte" as const },
    { id: "e" },
  ];
  const ids = (f: (typeof FILTROS_V29)[number]["id"]) => conversasDoFiltro(cs, f).map((c) => c.id);
  assert.deepEqual(ids("todas"), ["a", "b", "c", "d", "e"]);
  assert.deepEqual(ids("perguntas"), ["a"]);
  assert.deepEqual(ids("pedidos"), ["b"]);
  assert.deepEqual(ids("estadias"), ["c"]);
});

test("L29-5: a hora da lista, no fuso de Brasília: hoje a hora, ontem 'ontem', na semana o dia curto, antes a data", () => {
  const agora = new Date("2026-12-17T15:00:00-03:00"); // quinta
  assert.equal(horaDaLista("2026-12-17T09:12:00-03:00", agora), "9:12");
  assert.equal(horaDaLista("2026-12-17T14:05:00-03:00", agora), "14:05");
  assert.equal(horaDaLista("2026-12-16T22:00:00-03:00", agora), "ontem");
  assert.equal(horaDaLista("2026-12-14T10:00:00-03:00", agora), "seg");
  assert.equal(horaDaLista("2026-12-11T10:00:00-03:00", agora), "sex");
  assert.equal(horaDaLista("2026-12-10T10:00:00-03:00", agora), "10/12");
  assert.equal(horaDaLista("2025-12-10T10:00:00-03:00", agora), "10/12/2025");
  // Meia-noite e um em UTC ainda é ontem em Brasília.
  assert.equal(horaDaLista("2026-12-17T01:00:00Z", agora), "ontem");
  assert.equal(horaDaLista(null, agora), "");
  assert.equal(horaDaLista("nada", agora), "");
});

test("L29-6: os textos da tela são os do mockup, exatos", () => {
  assert.deepEqual(TEXTOS_LISTA_V29, {
    titulo: "Mensagens",
    vazioTitulo: "Ainda não tem conversas",
    vazioTexto: "Quando fizer uma pergunta num anúncio ou enviar um pedido, a conversa aparece aqui. Tudo fica guardado, do primeiro olá ao fim da estadia.",
    vazioBotao: "Buscar um imóvel",
    vazioNota: "As conversas com a equipe da Viva aparecem nesta mesma lista, com o nome da Viva.",
    notaMorador: "Cada conversa nasce ligada a um imóvel, a um pedido ou a uma estadia. Nunca é uma conversa solta.",
    notaProprietario: "Quem também mora pela Viva vê as conversas dele de morador na mesma lista. Os filtros separam os papéis.",
  });
});

test("L29-7: a nota do fim da lista é a do modo: a do proprietário só no modo proprietário", () => {
  assert.equal(notaDaLista("proprietario"), TEXTOS_LISTA_V29.notaProprietario);
  assert.equal(notaDaLista("morador"), TEXTOS_LISTA_V29.notaMorador);
  assert.equal(notaDaLista(null), TEXTOS_LISTA_V29.notaMorador);
});

test("L29-8: a conversa da caixa vira linha da lista (nome, origem, hora da última mensagem, imóvel, prévia, não lidas, capa)", async () => {
  const { itemDaLista } = await import("./lista-v29.ts");
  const agora = new Date("2026-12-17T15:00:00-03:00");
  const base = { id: "c1", name: "Paulo Mendes", property: "Casa 3 quartos · Tibery", preview: "Aceita um casal?", messages: [{ enviadaEm: "2026-12-16T10:00:00-03:00" }, { enviadaEm: "2026-12-17T09:12:00-03:00" }, {}] };
  assert.deepEqual(itemDaLista({ ...base, tipo: "pergunta", naoLidas: 1, foto: "https://x/f.webp" }, agora), {
    id: "c1", nome: "Paulo Mendes", tipo: "pergunta", hora: "9:12", imovel: "Casa 3 quartos · Tibery", ultima: "Aceita um casal?", naoLidas: 1, foto: "https://x/f.webp",
  });
  // Sem origem gravada, sem não lidas, sem capa e sem hora: nada se inventa.
  assert.deepEqual(itemDaLista({ ...base, messages: [] }, agora), { id: "c1", nome: "Paulo Mendes", tipo: null, hora: "", imovel: "Casa 3 quartos · Tibery", ultima: "Aceita um casal?", naoLidas: 0 });
  assert.equal(itemDaLista({ ...base, contratoId: "k" }, agora).tipo, "estadia");
});

test("LD-1 (computador): a conversa aberta ao lado da lista é a pedida, se estiver na lista; senão a primeira; sem conversas, nenhuma", async () => {
  const { conversaAberta } = await import("./lista-v29.ts");
  const itens = [{ id: "a" }, { id: "b" }, { id: "c" }];
  assert.equal(conversaAberta(itens, "b"), "b");
  assert.equal(conversaAberta(itens, null), "a", "o mockup do computador abre a primeira da lista (a Marina)");
  assert.equal(conversaAberta(itens, "z"), "a", "a pedida saiu da lista (outro filtro): abre a primeira, nunca uma que não se vê");
  assert.equal(conversaAberta([], "a"), null);
});
