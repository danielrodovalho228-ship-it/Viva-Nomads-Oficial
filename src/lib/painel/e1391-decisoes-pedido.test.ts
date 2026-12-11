/*
  E1391 (lote 1, defeitos 1 e 2) — o Início não diz "nada pede sua decisão" com um pedido ou uma oferta à espera.
    D1: o pedido de moradia compatível, avisado ao dono e ainda sem resposta dele, é uma decisão do proprietário — a
        mesma regra do sino (pedidosNovosCompativeis: avisado, ativo, sem resposta, não ignorado).
    D2: a oferta recebida no pedido do morador, ainda sem aceite nem recusa, é uma decisão do morador — a mesma condição
        que mostra "Aceitar para conversa" em Meus pedidos (ofertaAguardaMorador).
  Roda: node --test src/lib/painel/e1391-decisoes-pedido.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { PRIORIDADE_TIPO, decisoesDoMorador, decisoesDoProprietario, juntarDecisoes, tituloDecisoes, type DadosDecisoes } from "./decisoes.ts";
import { blocoPrincipalDono } from "./inicio-dono.ts";
import { ofertaAguardaMorador } from "../pedidos/pedidos.ts";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";

const agora = new Date("2026-12-10T12:00:00Z");
const ler = (rel: string) => fonteSemComentarios(readFileSync(new URL(rel, import.meta.url), "utf8"));

test("D1: um pedido compatível novo é uma decisão do proprietário, com o texto do sino e o caminho do mural", () => {
  const dados = { pedidosCompativeis: { total: 1, recentes: [{ id: "p1", cidade: "Uberlândia", criadoEm: "2026-12-10T10:00:00Z" }] } } as DadosDecisoes;
  const d = decisoesDoProprietario(dados, agora);
  assert.equal(d.length, 1);
  assert.equal(d[0].tipo, "pedido");
  assert.equal(d[0].texto, "Pedido de moradia compatível com o seu imóvel em Uberlândia");
  assert.equal(d[0].href, "/dashboard/pedidos-cidade");
});

test("D1: vários pedidos compatíveis viram uma linha só, com o número", () => {
  const recentes = [1, 2, 3].map((i) => ({ id: `p${i}`, cidade: "Uberlândia", criadoEm: "2026-12-10T10:00:00Z" }));
  const d = decisoesDoProprietario({ pedidosCompativeis: { total: 3, recentes } } as DadosDecisoes, agora);
  assert.equal(d.length, 1);
  assert.equal(d[0].texto, "3 pedidos de moradia compatíveis com os seus imóveis");
});

test("D1: sem pedido compatível novo, nenhuma decisão de pedido", () => {
  assert.equal(decisoesDoProprietario({ pedidosCompativeis: { total: 0, recentes: [] } } as DadosDecisoes, agora).length, 0);
});

test("D1: com o pedido compatível à espera, o bloco principal do dono não diz 'Tudo em dia'", () => {
  const decisoes = decisoesDoProprietario({ pedidosCompativeis: { total: 1, recentes: [{ id: "p1", cidade: "Uberlândia", criadoEm: "2026-12-10T10:00:00Z" }] } } as DadosDecisoes, agora);
  const bloco = blocoPrincipalDono({ rascunho: null, decisoes, temAnuncio: true, fotoAnuncio: null });
  assert.equal(bloco.tipo, "decisao");
  assert.notEqual(bloco.titulo, "Tudo em dia");
  assert.equal(bloco.botao?.href, "/dashboard/pedidos-cidade");
});

test("D2: a regra única da oferta que espera o morador (a mesma do botão Aceitar para conversa)", () => {
  assert.equal(ofertaAguardaMorador("enviada"), true);
  assert.equal(ofertaAguardaMorador("vista"), true);
  assert.equal(ofertaAguardaMorador("aceita_para_conversa"), false);
  assert.equal(ofertaAguardaMorador("recusada"), false);
});

test("D2: cada oferta à espera é uma decisão do morador; aceite e recusa já não são", () => {
  const ofertasPedido = [
    { id: "r1", imovel: "Studio Centro", status: "enviada" },
    { id: "r2", imovel: "Loft Fundinho", status: "vista" },
    { id: "r3", imovel: "Casa Tibery", status: "aceita_para_conversa" },
    { id: "r4", imovel: "Apto Umuarama", status: "recusada" },
  ];
  const d = decisoesDoMorador({ ofertasPedido } as DadosDecisoes, agora);
  assert.deepEqual(d.map((x) => x.tipo), ["oferta", "oferta"]);
  assert.deepEqual(d.map((x) => x.texto).sort(), ["Oferta de Loft Fundinho para o seu pedido de moradia", "Oferta de Studio Centro para o seu pedido de moradia"]);
  assert.ok(d.every((x) => x.href === "/dashboard/pedidos"));
  assert.equal(tituloDecisoes(d.length), "Hoje você tem 2 decisões");
  // Conta única: a oferta é do papel morador.
  assert.deepEqual(juntarDecisoes([], d).map((x) => x.papel), ["morador", "morador"]);
});

test("D2: Meus pedidos usa a mesma regra para mostrar Aceitar e Recusar (uma fonte)", () => {
  const cliente = ler("../../app/(dashboard)/dashboard/pedidos/pedidos-client.tsx");
  assert.match(cliente, /ofertaAguardaMorador\(r\.status\) && \(/);
  assert.doesNotMatch(cliente, /r\.status !== "aceita_para_conversa" && r\.status !== "recusada"/);
});

test("D1/D2: o servidor lê os pedidos compatíveis e as ofertas, e o Início passa-os às regras", () => {
  const dados = ler("../data/painel-decisoes.ts");
  assert.match(dados, /pedidosNovosCompativeis\(\{ exigir: opcoes\.exigir \}\)/);
  assert.match(dados, /from\("respostas_pedido"\)/);
  const inicio = ler("../../app/(dashboard)/dashboard/inicio-dados.tsx");
  assert.match(inicio, /pedidosCompativeis: dados\.pedidosCompativeis/);
  assert.match(inicio, /ofertasPedido: dados\.ofertasPedido/);
});

// Mordida da Pista 3 (#4525): o Início lê os pedidos compatíveis com `exigir` e conta que a leitura que falha LANÇA
// (E1093: "não li", nunca "Tudo em dia"). Sem esta guarda, tirar qualquer dos dois `throw` passava a suíte inteira.
test("D1: com exigir, a leitura dos pedidos compatíveis que falha lança (avisos e as três leituras seguintes)", () => {
  const f = ler("../data/pedidos-actions.ts");
  const corpo = f.slice(f.indexOf("export async function pedidosNovosCompativeis"), f.indexOf("return { total: novos.length"));
  assert.match(corpo, /pedidosNovosCompativeis\(opcoes: \{ exigir\?: boolean \} = \{\}\)/);
  assert.match(corpo, /const \{ data: avisos, error: erroAvisos \} = await admin\.from\("pedido_avisos"\)/);
  assert.match(corpo, /if \(erroAvisos && opcoes\.exigir\) throw new Error\(MSG_PEDIDOS_NAO_CARREGARAM\);/);
  assert.match(corpo, /\[\{ data: ativos, error: e1 \}, \{ data: resps, error: e2 \}, \{ data: ign, error: e3 \}\]/);
  assert.match(corpo, /if \(\(e1 \|\| e2 \|\| e3\) && opcoes\.exigir\) throw new Error\(MSG_PEDIDOS_NAO_CARREGARAM\);/);
  assert.ok(corpo.indexOf("if (erroAvisos && opcoes.exigir)") < corpo.indexOf("if (!ids.length) return"), "a falha dos avisos lança antes de virar lista vazia");
});

// Mordida da Pista 3 (#4525): o número vem do total (a regra do sino), não da amostra `recentes` (no máximo 5).
test("D1: com mais de cinco pedidos compatíveis, o número é o total, não o tamanho da amostra", () => {
  const recentes = [1, 2, 3, 4, 5].map((i) => ({ id: `p${i}`, cidade: "Uberlândia", criadoEm: "2026-12-10T10:00:00Z" }));
  const d = decisoesDoProprietario({ pedidosCompativeis: { total: 7, recentes } } as DadosDecisoes, agora);
  assert.equal(d[0].texto, "7 pedidos de moradia compatíveis com os seus imóveis");
});

test("D2: a oferta de um imóvel sem título diz 'um imóvel', nunca 'Oferta de  para'", () => {
  const d = decisoesDoMorador({ ofertasPedido: [{ id: "r9", imovel: null, status: "enviada" }, { id: "r8", imovel: "  ", status: "vista" }] } as DadosDecisoes, agora);
  assert.deepEqual(d.map((x) => x.texto), ["Oferta de um imóvel para o seu pedido de moradia", "Oferta de um imóvel para o seu pedido de moradia"]);
});

test("D1/D2: as decisões novas têm a prioridade 6 no empate (a da candidatura), como declarado no PR", () => {
  assert.equal(PRIORIDADE_TIPO.pedido, 6);
  assert.equal(PRIORIDADE_TIPO.oferta, 6);
});
