// Menu tela 4 (Meus pedidos): a linha do andamento em cada cartão e o "Como funciona".
import { test } from "node:test";
import assert from "node:assert/strict";
import { linhaDoAndamento, TEXTO_COMO_FUNCIONA_SINO } from "./meus-pedidos-menu.ts";

const r = (proprietario_id: string) => ({ proprietario_id });

test("MPM-1 pedido ativo: as casas que combinam e os proprietários que convidaram, sem contar o mesmo dono duas vezes", () => {
  assert.equal(
    linhaDoAndamento({ status: "ativo", compativeis_ao_publicar: 5 }, [r("d1"), r("d2"), r("d1")]),
    "5 casas combinam. 2 proprietários convidaram você para conversar.",
  );
  assert.equal(linhaDoAndamento({ status: "ativo", compativeis_ao_publicar: 1 }, [r("d1")]), "1 casa combina. 1 proprietário convidou você para conversar.");
});

test("MPM-2 sem convites, só as casas; sem casas, diz que ainda nenhuma; sem cálculo, nada inventado", () => {
  assert.equal(linhaDoAndamento({ status: "ativo", compativeis_ao_publicar: 3 }, []), "3 casas combinam.");
  assert.equal(linhaDoAndamento({ status: "ativo", compativeis_ao_publicar: 0 }, []), "Ainda nenhuma casa combina.");
  assert.equal(linhaDoAndamento({ status: "ativo", compativeis_ao_publicar: null }, []), null);
  assert.equal(linhaDoAndamento({ status: "ativo", compativeis_ao_publicar: null }, [r("d1")]), "1 proprietário convidou você para conversar.");
});

test("MPM-3 só o pedido ativo tem andamento (pausado, expirado e atendido não)", () => {
  for (const status of ["pausado", "expirado", "atendido", "removido_admin"]) {
    assert.equal(linhaDoAndamento({ status, compativeis_ao_publicar: 4 }, [r("d1")]), null, status);
  }
});

test("MPM-4 o sino no Como funciona", () => {
  assert.equal(TEXTO_COMO_FUNCIONA_SINO, "Quando uma casa nova combina com o seu pedido, o sino avisa.");
});
