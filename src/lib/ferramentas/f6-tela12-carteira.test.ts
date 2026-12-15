/*
  E1471 F6+, tela 12 do mockup aprovado (Análise da carteira): o subtítulo das N casas, os 4 números da cabeça
  (Receita do mês, Ocupação, Casas ativas, Próximo vencimento), "Receita dos últimos 6 meses" só das casas ativas, a
  nota da fonte e "Vencimentos a chegar" com o contrato e os dias. Uma leitura falhada nunca vira "R$ 0": fica "—".
  Roda: node --test src/lib/ferramentas/f6-tela12-carteira.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import type { ItemCarteira } from "../carteira-dono.ts";
import { formatBRL } from "../utils.ts";
import {
  subtituloDaCarteira,
  cabecaDaCarteira,
  seisMesesDaCarteira,
  vencimentosAChegar,
  NOTA_FONTE_CARTEIRA,
  NOTA_RENOVACAO_CARTEIRA,
} from "./carteira-tela.ts";

const TELA = readFileSync(new URL("../../app/(dashboard)/dashboard/carteira/carteira-client.tsx", import.meta.url), "utf8");
const PAGINA = readFileSync(new URL("../../app/(dashboard)/dashboard/carteira/page.tsx", import.meta.url), "utf8");

const item = (p: Partial<ItemCarteira>): ItemCarteira => ({
  propertyId: "p",
  titulo: "Casa",
  bairro: "Centro",
  situacao: "vago",
  valorMensal: 0,
  inicio: null,
  fim: null,
  diasAteFim: null,
  morador: null,
  contratoId: null,
  contratoNumero: null,
  ...p,
});

const ITENS: ItemCarteira[] = [
  item({ propertyId: "a", titulo: "Casa Santa Mônica", bairro: "Santa Mônica", situacao: "ocupado", valorMensal: 3000, diasAteFim: 60, contratoId: "c-a", contratoNumero: "aaaa1111" }),
  item({ propertyId: "b", titulo: "Casa Tibery", bairro: "Tibery", situacao: "ocupado", valorMensal: 3500, diasAteFim: 23, contratoId: "c-b", contratoNumero: "bbbb2222" }),
  item({ propertyId: "c", titulo: "Casa Centro", bairro: "Centro", situacao: "reservado", valorMensal: 3340, diasAteFim: 200, contratoId: "c-c", contratoNumero: "cccc3333" }),
  item({ propertyId: "d", titulo: "Casa Vaga", situacao: "vago" }),
];

test("T1: o subtítulo diz as N casas ativas, palavra por palavra do mockup", () => {
  assert.equal(subtituloDaCarteira(3), "As suas 3 casas juntas: ocupação, receita e vencimentos, num sítio só.");
  assert.equal(subtituloDaCarteira(1), "A sua casa: ocupação, receita e vencimentos, num sítio só.");
});

test("T2: os 6 meses contam só os aluguéis das casas ativas da carteira (fora cancelados e caução)", () => {
  const contratos = [
    { propertyId: "a", status: "ativo", pagamentos: [{ tipo: "aluguel", valor: 3000, dataPagamento: "2026-12-05" }, { tipo: "caucao", valor: 3000, dataPagamento: "2026-12-05" }] },
    { propertyId: "b", status: "concluido", pagamentos: [{ tipo: "aluguel", valor: 1500, dataPagamento: "2026-07-10" }] },
    { propertyId: "z", status: "ativo", pagamentos: [{ tipo: "aluguel", valor: 9999, dataPagamento: "2026-12-05" }] },
    { propertyId: "a", status: "cancelado", pagamentos: [{ tipo: "aluguel", valor: 777, dataPagamento: "2026-12-06" }] },
  ];
  const s = seisMesesDaCarteira(contratos, ITENS, "2026-12-14");
  assert.ok(s);
  assert.deepEqual(s!.map((m) => m.mes), ["2026-07", "2026-08", "2026-09", "2026-10", "2026-11", "2026-12"]);
  assert.equal(s![5].valor, 3000);
  assert.equal(s![0].valor, 1500);
  assert.equal(seisMesesDaCarteira(null, ITENS, "2026-12-14"), null);
});

test("T3: a cabeça — receita do mês do gráfico, ocupação, casas ativas, próximo vencimento pela saída", () => {
  const s = seisMesesDaCarteira([{ propertyId: "a", status: "ativo", pagamentos: [{ tipo: "aluguel", valor: 9840, dataPagamento: "2026-12-01" }] }], ITENS, "2026-12-14");
  const c = cabecaDaCarteira(ITENS, s);
  assert.deepEqual(
    c.map((x) => [x.chave, x.rotulo, x.valor]),
    [
      ["receita-mes", "Receita do mês", formatBRL(9840)],
      ["ocupacao", "Ocupação", "50%"],
      ["ativos", "Casas ativas", "4"],
      ["proximo", "Próximo vencimento", "Tibery, 24 dias"],
    ],
  );
});

test("T4: leitura falhada dos pagamentos mostra '—', nunca R$ 0; sem contrato a terminar diz 'Nenhum'", () => {
  const c = cabecaDaCarteira([item({ situacao: "vago" })], null);
  assert.equal(c[0].valor, "—");
  assert.equal(c[3].valor, "Nenhum");
  const um = cabecaDaCarteira([item({ situacao: "ocupado", bairro: "", titulo: "Casa X", diasAteFim: 0, contratoId: "x" })], null);
  assert.equal(um[3].valor, "Casa X, 1 dia");
});

test("T5: vencimentos a chegar — até 90 dias até a saída, do mais perto ao mais longe, com o contrato e os dias", () => {
  const v = vencimentosAChegar(ITENS);
  assert.deepEqual(
    v.map((x) => [x.titulo, x.contrato, x.dias, x.tom]),
    [
      ["Casa Tibery", "bbbb2222", "24 dias", "urgente"],
      ["Casa Santa Mônica", "aaaa1111", "61 dias", "atencao"],
    ],
  );
  assert.equal(v[0].contratoId, "c-b");
});

test("T6: as duas notas do mockup, palavra por palavra", () => {
  assert.equal(NOTA_FONTE_CARTEIRA, "Só casas ativas contam. Números da sua conta, nunca de contas de teste nem da equipe.");
  assert.equal(NOTA_RENOVACAO_CARTEIRA, "A renovação aparece aqui e no sino, com tempo de negociar.");
});

test("T7: a tela usa a cabeça, o gráfico e a lista; a página lê os pagamentos sem transformar falha em zero", () => {
  assert.match(TELA, /subtituloDaCarteira\(/);
  assert.match(TELA, /cabecaDaCarteira\(/);
  assert.match(TELA, /titulo="Receita dos últimos 6 meses"/);
  assert.match(TELA, /data-testid="carteira-a-chegar"/);
  assert.match(TELA, /NOTA_FONTE_CARTEIRA/);
  assert.match(TELA, /NOTA_RENOVACAO_CARTEIRA/);
  assert.match(PAGINA, /catch \{\s*return null;/);
  assert.match(PAGINA, /getMeusContratos\(\{ exigir: true \}\)/);
});
