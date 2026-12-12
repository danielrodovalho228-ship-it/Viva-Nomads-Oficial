/*
  Menu, telas 2 e 3 (mockup menu-destinos-celular): os Pedidos de moradia do proprietário — o filtro "Combinam comigo /
  Todos" e o detalhe de um pedido. Regras PURAS.
  Roda: node --test --experimental-strip-types src/lib/pedidos/pedido-do-dono.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { combinaComigo, contagemDoFiltro, detalheDoPedidoParaDono, filtrarPorCombina, TEXTO_CONTACTO_SO_NA_VIVA } from "./pedido-do-dono.ts";

const base = {
  id: "p1",
  cidade: "Uberlândia",
  uf: "MG",
  data_inicio: "2027-02-10",
  prazo_meses: 3,
  orcamento_min: null,
  orcamento_mensal: 3800,
  qtd_ocupantes: 2,
  motivos_partilhados: ["trabalho_remoto"],
  situacao: "compativel" as const,
  compat_imovel_id: "i1",
  compat_imovel_titulo: "Casa 3 quartos no Tibery",
  inquilino: null,
  selos: [{ codigo: "identidade", texto: "Identidade confirmada", ok: true }, { codigo: "telefone", texto: "Telefone por confirmar", ok: false }],
  aba: "novos" as const,
  encerrado: false,
  minhaResposta: null,
};

test("PD-1 combinam comigo: compatível e quase; o resto fica em Todos", () => {
  assert.equal(combinaComigo({ situacao: "compativel" }), true);
  assert.equal(combinaComigo({ situacao: "quase" }), true);
  assert.equal(combinaComigo({ situacao: "demais" }), false);
  const lista = [{ situacao: "compativel" }, { situacao: "demais" }, { situacao: "quase" }] as { situacao: "compativel" | "quase" | "demais" }[];
  assert.equal(filtrarPorCombina(lista, "combinam").length, 2);
  assert.equal(filtrarPorCombina(lista, "todos").length, 3);
  assert.deepEqual(contagemDoFiltro(lista), { combinam: 2, todos: 3 });
});

test("PD-2 o detalhe: a cidade com o estado, o período, o orçamento, os motivos só partilhados", () => {
  const d = detalheDoPedidoParaDono(base, [{ id: "i1", title: "Casa 3 quartos no Tibery", monthlyPrice: 3600 }]);
  assert.equal(d.titulo, "Pedido de Inquilino(a)");
  assert.deepEqual(d.linhas, [
    { rotulo: "Onde", valor: "Uberlândia · MG" },
    { rotulo: "Entrada", valor: "10/02/2027" },
    { rotulo: "Quanto tempo", valor: "3 meses" },
    { rotulo: "Pessoas", valor: "2" },
    { rotulo: "Orçamento por mês, tudo incluído", valor: "até R$ 3.800" },
    { rotulo: "Motivos partilhados", valor: "Trabalho remoto" },
  ]);
  // Só os selos confirmados aparecem.
  assert.deepEqual(d.selos, ["Identidade confirmada"]);
  assert.deepEqual(d.casas, ["Casa 3 quartos no Tibery, R$ 3.600/mês"]);
  assert.equal(d.convidar, "/dashboard/pedidos-cidade?pedido=p1&imovel=i1");
});

test("PD-3 sem partilha, 'Não partilhados'; sem casa que combine, nenhuma; depois do aceite, o nome curto", () => {
  const d = detalheDoPedidoParaDono({ ...base, motivos_partilhados: [], situacao: "demais", compat_imovel_id: null, compat_imovel_titulo: null, inquilino: { nome: "Marina" } }, []);
  assert.equal(d.titulo, "Pedido de Marina");
  assert.equal(d.linhas.find((l) => l.rotulo === "Motivos partilhados")?.valor, "Não partilhados");
  assert.deepEqual(d.casas, []);
  assert.equal(d.convidar, "/dashboard/pedidos-cidade?pedido=p1");
  // "Demais" com um imóvel calculado não é casa que combina; um mês diz-se no singular.
  const demais = detalheDoPedidoParaDono({ ...base, situacao: "demais", prazo_meses: 1 }, [{ id: "i1", title: "Casa", monthlyPrice: 3000 }]);
  assert.deepEqual(demais.casas, []);
  assert.equal(demais.linhas.find((l) => l.rotulo === "Quanto tempo")?.valor, "1 mês");
});

test("PD-4 convidar só enquanto o pedido é novo para o dono; respondido ou fora do ar, não", () => {
  assert.equal(detalheDoPedidoParaDono({ ...base, aba: "respondidos" }, []).convidar, null);
  assert.equal(detalheDoPedidoParaDono({ ...base, encerrado: true }, []).convidar, null);
  assert.match(TEXTO_CONTACTO_SO_NA_VIVA, /só dentro da Viva, até ao aceite/);
});
