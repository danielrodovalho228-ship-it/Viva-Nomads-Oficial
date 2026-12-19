/*
  §39(3) — a tela 6 (Acerto de saída) na máquina da E1248: sem a chave dos prazos, a conta é a do último acerto, com os
  descontos apontados aos itens da vistoria de saída (caucao_acerto_itens, 0423). PURO (contaDaMaquinaE1248, vistaDoAcerto)
  e cadeado da leitura (acerto-dados.ts só lê; falha de leitura lança).
  Roda: node --test src/lib/estadia/s39-3-tela6-maquina-e1248.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";
import { contaDaMaquinaE1248, vistaDoAcerto, TEXTOS_ACERTO, type EntradaAcerto } from "./acerto-de-saida.ts";

const RETIDOS = [
  { comodo: "Sala", descricao: "Sofá rasgado", valor: 150, temFoto: true },
  { comodo: "Cozinha", descricao: "Vidro do forno partido", valor: 50, temFoto: true },
];
const BASE: EntradaAcerto = {
  contratoId: "6f1c2a90-1111-4222-8333-944455556666",
  papel: "morador",
  duracaoMeses: 1,
  encerradaEm: "2026-12-25",
  vistoriaSaida: "aceita",
  conta: null,
  acertos: [],
  termoId: null,
};

test("E1. sem acerto registado, não há conta", () => {
  assert.equal(contaDaMaquinaE1248(null, []), null);
});

test("E2. a conta é a do acerto: a caução gravada, os itens da vistoria e o total que o dono registou", () => {
  const conta = contaDaMaquinaE1248({ status: "aguardando_confirmacao", caucaoTotal: 3200, valorDevolvido: 3000 }, RETIDOS);
  assert.deepEqual(conta, {
    caucao: 3200,
    valorDevido: 3000,
    itens: [
      { descricao: "Sofá rasgado", comodo: "Sala", valor: 150, status: "aceito", comFotos: true },
      { descricao: "Vidro do forno partido", comodo: "Cozinha", valor: 50, status: "aceito", comFotos: true },
    ],
  });
  const v = vistaDoAcerto({ ...BASE, conta, acertos: [{ status: "aguardando_confirmacao", via: null, valorDevolvido: 3000 }] });
  assert.deepEqual(v.conta?.descontos, [{ rotulo: "Sofá rasgado", valor: "− R$ 150" }, { rotulo: "Vidro do forno partido", valor: "− R$ 50" }]);
  assert.deepEqual(v.conta?.total, { rotulo: TEXTOS_ACERTO.total, valor: "R$ 3.000" });
});

test("E3. com o acerto contestado, os itens levam a marca e o total fica em apuração (nunca o número do dono)", () => {
  const conta = contaDaMaquinaE1248({ status: "desconto_contestado", caucaoTotal: 3200, valorDevolvido: 3000 }, RETIDOS);
  assert.equal(conta?.valorDevido, null);
  const v = vistaDoAcerto({ ...BASE, conta, acertos: [{ status: "desconto_contestado", via: null, valorDevolvido: 3000 }] });
  assert.equal(v.conta?.total.valor, TEXTOS_ACERTO.emApuracao);
  assert.ok(v.conta?.descontos.every((d) => d.valor.endsWith(" · contestado")));
});

test("E4. a integral (sem itens): a conta mostra a caução e o total, sem descontos", () => {
  const conta = contaDaMaquinaE1248({ status: "devolvida_integral", caucaoTotal: 3200, valorDevolvido: 3200 }, []);
  const v = vistaDoAcerto({ ...BASE, conta, acertos: [{ status: "devolvida_integral", via: "morador", valorDevolvido: 3200 }] });
  assert.deepEqual(v.conta?.descontos, []);
  assert.equal(v.conta?.total.valor, "R$ 3.200");
});

test("E5. na fonte: a leitura dos itens retidos só lê, é do último acerto, e a falha lança", () => {
  const dados = fonteSemComentarios(readFileSync(new URL("../data/acerto-dados.ts", import.meta.url), "utf8"));
  assert.doesNotMatch(dados, /\.(insert|update|upsert|delete|rpc)\(/);
  assert.match(dados, /const ultimo = listaDeAcertos\[listaDeAcertos\.length - 1\] \?\? null;/);
  assert.match(dados, /\.from\("caucao_acerto_itens"\)\.select\("valor, item_id, conferencia_itens\(comodo, descricao, foto_path, criado_em\)"\)\.eq\("acerto_id", ultimo\.id\)/);
  assert.match(dados, /if \(ret\.error\) throw new Error/);
  assert.match(dados, /: contaE1248,/, "sem a conta dos prazos, a da E1248");
});
