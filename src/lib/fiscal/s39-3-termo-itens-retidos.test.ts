/*
  §39(3) — o termo de devolução da máquina da E1248 lista os itens retidos (cada desconto, com o item da vistoria de saída).
  Puro (conteudoDocumento) e cadeado da emissão (emitirTermoDevolucao lê caucao_acerto_itens, e só fora do regime dos itens).
  Roda: node --test src/lib/fiscal/s39-3-termo-itens-retidos.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { conteudoDocumento, textoDocumento, type DadosDocumento } from "./documento.ts";
import { TITULO_ITENS_RETIDOS } from "../caucao/acerto-itens-e1248.ts";

const BASE: DadosDocumento = {
  tipo: "termo_devolucao_caucao",
  numero: "TDC-2026-000001",
  emitidoEm: "2026-12-26T15:00:00Z",
  locador: { nome: "Dono Um", doc: "123.456.789-00" },
  locatario: { nome: "Inquilina Dois", doc: "987.654.321-00" },
  imovelEndereco: "Rua das Flores 123, Uberlândia",
  contratoRef: "VN-CT-ABC123",
  periodoInicio: null,
  periodoFim: null,
  valor: 3000,
  encargos: [],
  caucaoTotal: 3200,
  confirmadoEm: "2026-12-26T17:45:00.000Z",
  conferirUrl: "https://vivanomads.com.br/conferir",
};

test("TI1. com itens retidos: o termo lista cada um depois da declaração, com cômodo, descrição e valor", () => {
  const c = conteudoDocumento({
    ...BASE,
    itensRetidos: [
      { comodo: "Sala", descricao: "Sofá rasgado", valor: 150 },
      { comodo: "Cozinha", descricao: "Vidro do forno partido", valor: 50 },
    ],
  });
  const i = c.corpo.indexOf(TITULO_ITENS_RETIDOS);
  assert.ok(i > 0, "o título vem depois da declaração");
  assert.match(c.corpo[0], /com descontos de R\$ 200,00/);
  assert.deepEqual(c.corpo.slice(i + 1, i + 3), ["Sala — Sofá rasgado: R$ 150,00", "Cozinha — Vidro do forno partido: R$ 50,00"]);
  assert.match(textoDocumento(conteudoDocumento({ ...BASE, itensRetidos: [{ comodo: "Sala", descricao: "Sofá rasgado", valor: 200 }] })), /Itens retidos, da vistoria de saída:[\s\S]*Sala — Sofá rasgado: R\$ 200,00/);
});

test("TI2. sem itens (a integral, ou acerto anterior ao §39(3)): o termo é o de hoje, sem o título", () => {
  for (const itensRetidos of [undefined, null, []]) {
    const c = conteudoDocumento({ ...BASE, valor: 3200, itensRetidos });
    assert.ok(!c.corpo.includes(TITULO_ITENS_RETIDOS), String(itensRetidos));
    assert.deepEqual(c, conteudoDocumento({ ...BASE, valor: 3200 }));
  }
});

test("TI3. a emissão lê os itens do acerto, só fora do regime dos itens, e uma falha não emite o termo sem eles", () => {
  const s = readFileSync(new URL("./emitir.ts", import.meta.url), "utf8");
  const f = s.slice(s.indexOf("export async function emitirTermoDevolucao("), s.indexOf("export async function urlAssinadaDoDocumento"));
  assert.match(f, /const itensRetidos = conta \? null : await itensRetidosDoAcerto\(admin, acertoId\);/);
  assert.match(f, /itensRetidos,/);
  const l = s.slice(s.indexOf("async function itensRetidosDoAcerto("));
  assert.match(l.slice(0, 900), /\.from\("caucao_acerto_itens"\)/);
  assert.match(l.slice(0, 900), /\.eq\("acerto_id", acertoId\)/);
  assert.match(l.slice(0, 900), /if \(error\) throw new Error/);
});
