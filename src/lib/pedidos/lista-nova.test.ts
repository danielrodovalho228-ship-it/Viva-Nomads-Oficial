/*
  §30 (18/12): a lista nova dos Pedidos, igual ao mockup e1422-meus-pedidos.html de 17/12 (docs/mockups-pedidos/).
  Roda: node --test --experimental-strip-types src/lib/pedidos/lista-nova.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  FOTOS_DO_PEDIDO,
  TEXTOS_LISTA_PEDIDOS as T,
  acoesDoCartao,
  contarCompativeisAgora,
  contagemDePedidos,
  dataCurtaDoPedido,
  estadoDoCartao,
  fotoDoPedido,
  linhasDoCartao,
  resumoDoCartao,
  tituloDoCartao,
  type PedidoDaLista,
} from "./lista-nova.ts";

const base: PedidoDaLista = {
  id: "11111111-1111-4111-8111-111111111111",
  status: "ativo",
  cidade: "Uberlândia",
  bairros: ["Santa Mônica", "Jardim Karaíba", "Centro"],
  data_inicio: "2027-02-01",
  prazo_meses: 2,
  qtd_ocupantes: 2,
  quartos_min: 2,
  orcamento_min: null,
  orcamento_mensal: 3500,
  necessidades: ["garagem"],
  motivo: null,
  motivos: ["relocacao_corporativa"],
  expira_em: "2027-01-20T02:59:59Z",
  compativeis_ao_publicar: 6,
};

test("a contagem do topo diz quantos abertos e quantos fechados, como no mockup", () => {
  const p = (status: string) => ({ ...base, status });
  assert.equal(contagemDePedidos([p("ativo"), p("ativo"), p("atendido")]), "Você tem 2 pedidos abertos e 1 fechado.");
  assert.equal(contagemDePedidos([p("ativo")]), "Você tem 1 pedido aberto.");
  assert.equal(contagemDePedidos([p("expirado"), p("atendido")]), "Você tem 2 pedidos fechados.");
  // O pausado continua aberto (volta ao mural com um toque); expirado, atendido e removido fecham.
  assert.equal(contagemDePedidos([p("pausado"), p("expirado"), p("removido_admin")]), "Você tem 1 pedido aberto e 2 fechados.");
  assert.equal(contagemDePedidos([]), "");
});

test("a pílula do estado: Aberto, Com respostas, Fechado; as regras da casa acrescentam Pausado e Expirado", () => {
  assert.deepEqual(estadoDoCartao("ativo", 0), { rotulo: "Aberto", tom: "aberto", fechado: false });
  assert.deepEqual(estadoDoCartao("ativo", 3), { rotulo: "Com respostas", tom: "respostas", fechado: false });
  assert.deepEqual(estadoDoCartao("pausado", 0), { rotulo: "Pausado", tom: "pausado", fechado: false });
  assert.deepEqual(estadoDoCartao("atendido", 2), { rotulo: "Fechado", tom: "fechado", fechado: true });
  assert.deepEqual(estadoDoCartao("expirado", 0), { rotulo: "Expirado", tom: "fechado", fechado: true });
  assert.deepEqual(estadoDoCartao("removido_admin", 0), { rotulo: "Removido pela moderação", tom: "fechado", fechado: true });
});

test("a data curta do cartão é a do mockup (1 de fev. de 2027), no dia de Brasília", () => {
  assert.equal(dataCurtaDoPedido("2027-02-01"), "1 de fev. de 2027");
  assert.equal(dataCurtaDoPedido("2027-03-01T02:00:00Z"), "28 de fev. de 2027");
  assert.equal(dataCurtaDoPedido("lixo"), "");
});

test("as três linhas do cartão: onde, quando e quanto", () => {
  const l = linhasDoCartao(base);
  assert.deepEqual(l.onde, { cidade: "Uberlândia", resto: "Santa Mônica, Jardim Karaíba ou Centro" });
  // O pedido guarda o prazo em meses (o formulário pergunta meses): o cartão diz meses, não dias.
  assert.deepEqual(l.quando, { data: "1 de fev. de 2027", prazo: "2 meses", resto: "2 pessoas · 2 quartos" });
  assert.deepEqual(l.quanto, { prefixo: "Até", valor: "R$ 3.500 por mês", resto: "com garagem" });

  const outro = linhasDoCartao({ ...base, bairros: [], prazo_meses: 1, qtd_ocupantes: 1, quartos_min: null, necessidades: [], orcamento_min: 2000 });
  assert.deepEqual(outro.onde, { cidade: "Uberlândia", resto: "qualquer bairro" });
  assert.deepEqual(outro.quando, { data: "1 de fev. de 2027", prazo: "1 mês", resto: "1 pessoa" });
  assert.deepEqual(outro.quanto, { prefixo: "", valor: "R$ 2.000 a R$ 3.500 por mês", resto: "" });
  assert.equal(linhasDoCartao({ ...base, bairros: ["Centro"] }).onde.resto, "Centro");
  assert.equal(linhasDoCartao({ ...base, necessidades: ["garagem", "home_office"] }).quanto.resto, "com garagem e home office");
});

test("o resumo verde de cada estado (texto das constantes)", () => {
  assert.deepEqual(resumoDoCartao(base, 0), { destaque: "6 imóveis compatíveis", texto: T.resumoCompativeis });
  assert.deepEqual(resumoDoCartao({ ...base, compativeis_ao_publicar: 1 }, 0), { destaque: "1 imóvel compatível", texto: T.resumoCompativeis });
  assert.deepEqual(resumoDoCartao({ ...base, compativeis_ao_publicar: 0 }, 0), { destaque: "", texto: T.resumoSemCompativeis });
  assert.deepEqual(resumoDoCartao({ ...base, compativeis_ao_publicar: null }, 0), { destaque: "", texto: T.resumoSemCompativeis });
  assert.deepEqual(resumoDoCartao(base, 3), { destaque: "3 proprietários responderam.", texto: T.resumoRespostas });
  assert.deepEqual(resumoDoCartao(base, 1), { destaque: "1 proprietário respondeu.", texto: T.resumoRespostas });
  assert.deepEqual(resumoDoCartao({ ...base, status: "pausado" }, 0), { destaque: "", texto: T.resumoPausado });
  assert.deepEqual(resumoDoCartao({ ...base, status: "atendido" }, 0), { destaque: "", texto: T.resumoAtendido });
  assert.deepEqual(resumoDoCartao({ ...base, status: "expirado" }, 0), { destaque: "", texto: T.resumoExpirado });
  assert.deepEqual(resumoDoCartao({ ...base, status: "removido_admin" }, 0), { destaque: "", texto: T.resumoRemovido });
});

test("as ações: a principal muda pelo estado; Editar e Encerrar enquanto o pedido está aberto", () => {
  assert.deepEqual(acoesDoCartao("ativo", 0), ["compativeis", "editar", "encerrar"]);
  assert.deepEqual(acoesDoCartao("ativo", 3), ["respostas", "editar", "encerrar"]);
  assert.deepEqual(acoesDoCartao("pausado", 0), ["reativar", "editar", "encerrar"]);
  // Expirado: reativar é renovar (renovarPedido aceita expirado). Atendido e removido não reabrem (o banco não deixa).
  assert.deepEqual(acoesDoCartao("expirado", 0), ["renovar"]);
  assert.deepEqual(acoesDoCartao("atendido", 2), ["respostas"]);
  assert.deepEqual(acoesDoCartao("atendido", 0), []);
  assert.deepEqual(acoesDoCartao("removido_admin", 0), []);
});

test("os rótulos das ações e o resto dos textos são os do mockup", () => {
  assert.equal(T.titulo, "Meus pedidos");
  assert.equal(T.novo, "+ Novo pedido de moradia");
  assert.equal(T.verCompativeis, "Ver imóveis compatíveis");
  assert.equal(T.verRespostas(3), "Ver respostas (3)");
  assert.equal(T.editar, "Editar");
  assert.equal(T.encerrar, "Encerrar");
  assert.equal(T.reativar, "Reativar pedido");
  assert.equal(T.nota, "Cada pedido mostra foto, motivo, onde, quando, quanto e o estado. A ação principal da tela é publicar um pedido novo.");
  assert.equal(T.resumoCompativeis, "agora. A Viva avisou os proprietários quando você publicou e avisa de novo quando um imóvel novo combina com o pedido.");
  assert.equal(T.resumoRespostas, "Veja as respostas e continue a conversa com cada um deles.");
});

test("a foto do cartão é uma das fotos da casa, sempre a mesma para o mesmo pedido", () => {
  assert.ok(FOTOS_DO_PEDIDO.length >= 3);
  for (const f of FOTOS_DO_PEDIDO) assert.ok(readFileSync(new URL(`../../../public${f}`, import.meta.url)).length > 0, f);
  const a = fotoDoPedido(base.id);
  assert.equal(fotoDoPedido(base.id), a);
  assert.ok(FOTOS_DO_PEDIDO.includes(a));
  const vistas = new Set(["a", "b", "c", "d", "e", "f"].map((c) => fotoDoPedido(c.repeat(8) + base.id.slice(8))));
  assert.ok(vistas.size >= 2, "pedidos diferentes não ficam todos com a mesma foto");
});

// Cura da mordida da Pista 3 (#4876, 7840645068), L4: com UMA resposta, pílula, resumo e ação principal concordam.
// E para qualquer número de respostas: as três regras nunca divergem.
test("com uma resposta só, a pílula diz Com respostas, o resumo conta 1 e a ação principal é Ver respostas", () => {
  assert.deepEqual(estadoDoCartao("ativo", 1), { rotulo: "Com respostas", tom: "respostas", fechado: false });
  assert.deepEqual(resumoDoCartao(base, 1), { destaque: "1 proprietário respondeu.", texto: T.resumoRespostas });
  assert.deepEqual(acoesDoCartao("ativo", 1), ["respostas", "editar", "encerrar"]);
  assert.equal(T.verRespostas(1), "Ver respostas (1)");
  // As três regras leem um limiar só (temRespostas): nenhuma comparação de respostas à parte.
  const src = readFileSync(new URL("./lista-nova.ts", import.meta.url), "utf8");
  assert.doesNotMatch(src, /respostas\s*(>|>=|<|<=|!==)\s*\d/);
  for (const n of [0, 1, 2, 3, 7]) {
    const pilula = estadoDoCartao("ativo", n).tom === "respostas";
    const resumo = resumoDoCartao(base, n).texto === T.resumoRespostas;
    const acao = acoesDoCartao("ativo", n)[0] === "respostas";
    assert.ok(pilula === resumo && resumo === acao && acao === n > 0, `${n} resposta(s): pílula ${pilula}, resumo ${resumo}, ação ${acao}`);
  }
});

// L7: o título é o primeiro dos motivos do morador (motivos[0]), não o motivo partilhado com os donos (motivo).
test("o título do cartão é o primeiro motivo do pedido, mesmo quando o motivo partilhado é outro", () => {
  assert.equal(tituloDoCartao({ motivos: ["mudanca_familiar", "relocacao_corporativa"], motivo: "relocacao_corporativa" }), "Mudança familiar");
  assert.equal(tituloDoCartao({ motivos: ["trabalho_remoto"], motivo: null }), "Trabalho remoto");
  assert.equal(tituloDoCartao({ motivos: [], motivo: null }), "Pedido de moradia");
});

// §30 (19/12, fecho da lista): o resumo diz «N imóveis compatíveis agora», por isso o N é a contagem de agora (a função
// do banco compatibilidade_pedidos, a mesma regra do aviso aos donos). A do momento da publicação só entra quando a
// leitura de agora falha; um zero de agora vence o número antigo.
test("o «agora» do resumo é a contagem de agora; a da publicação só quando a de agora falha", () => {
  assert.deepEqual(resumoDoCartao({ ...base, compativeis_agora: 9 }, 0), { destaque: "9 imóveis compatíveis", texto: T.resumoCompativeis });
  assert.deepEqual(resumoDoCartao({ ...base, compativeis_agora: 1 }, 0), { destaque: "1 imóvel compatível", texto: T.resumoCompativeis });
  assert.deepEqual(resumoDoCartao({ ...base, compativeis_agora: 0 }, 0), { destaque: "", texto: T.resumoSemCompativeis }, "zero de agora vence o 6 antigo");
  assert.deepEqual(resumoDoCartao({ ...base, compativeis_agora: null }, 0), { destaque: "6 imóveis compatíveis", texto: T.resumoCompativeis }, "sem a leitura de agora, o número guardado");
  assert.deepEqual(resumoDoCartao({ ...base }, 0), { destaque: "6 imóveis compatíveis", texto: T.resumoCompativeis });
  // As respostas continuam a mandar no resumo.
  assert.deepEqual(resumoDoCartao({ ...base, compativeis_agora: 9 }, 2), { destaque: "2 proprietários responderam.", texto: T.resumoRespostas });
});

test("a contagem de agora conta só as linhas compatíveis (o «quase» não entra), como o aviso aos donos", () => {
  assert.equal(contarCompativeisAgora([]), 0);
  assert.equal(contarCompativeisAgora([{ situacao: "compativel" }, { situacao: "quase" }, { situacao: "compativel" }, { situacao: "incompativel" }]), 2);
});
