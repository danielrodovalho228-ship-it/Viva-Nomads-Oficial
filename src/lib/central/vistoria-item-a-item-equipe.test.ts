/*
  Central, depois da tela 5 do check-in (#4812, regime da 0421): a equipe recebe o ITEM contestado, não o registo
  inteiro. Na tela do contrato do admin (/admin/contratos/[id], para onde a fila da Central leva), a vistoria item a item
  mostra o contador e cada item contestado (cômodo, a nota como foi escrita, quem registou, quem contestou, o motivo,
  a foto e a hora). Antes, a tela só lia conferencia_respostas e dizia "Nenhuma das partes respondeu" com itens já
  contestados.
  Roda: node --test src/lib/central/vistoria-item-a-item-equipe.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { blocoItemAItemEquipe, linhaDaContestacaoEquipe, TEXTOS_ITEM_A_ITEM_EQUIPE } from "./vistoria-item-a-item-equipe.ts";

const ler = (p: string) => readFileSync(p, "utf8");
const DADOS = ler("src/lib/data/contrato-admin.ts");
const TELA = ler("src/app/(dashboard)/admin/contratos/[id]/page.tsx");

const SAIDA = [
  { id: "i1", parte: "proprietario" as const, comodo: "Sala", descricao: "Marca nova na parede" },
  { id: "i2", parte: "proprietario" as const, comodo: "Cozinha", descricao: "Torneira a pingar" },
  { id: "i3", parte: "proprietario" as const, comodo: "Quarto", descricao: "Estore partido" },
  // Item do outro lado (regime antigo): não se confere, não conta.
  { id: "i4", parte: "inquilino" as const, comodo: "Sala", descricao: "Nota do morador" },
];
const resp = (itemId: string, decisao: "confere" | "contesta", motivo: string | null = null, fotoPath: string | null = null) => ({
  itemId,
  parte: "inquilino" as const,
  decisao,
  motivo,
  fotoPath,
  decididoEm: `2026-12-10T1${itemId.slice(1)}:00:00.000Z`,
});

test("o bloco da equipe conta aceites, contestados e por conferir só nos itens do lado que captura", () => {
  const b = blocoItemAItemEquipe({
    conferenciaId: "c1",
    contratoId: "k1",
    tipo: "saida",
    itens: SAIDA,
    respostas: [resp("i1", "contesta", "A marca já estava na entrada.", "u-morador/f.jpg"), resp("i2", "confere"), resp("i4", "contesta", "x")],
  });
  assert.deepEqual(b.contador, { aceites: 1, contestados: 1, porConferir: 1, total: 3 });
  assert.equal(b.contestacoes.length, 1);
  const c = b.contestacoes[0];
  assert.equal(c.itemId, "i1");
  assert.equal(c.comodo, "Sala");
  assert.equal(c.descricao, "Marca nova na parede"); // a nota como foi escrita
  assert.equal(c.capturadoPor, "proprietario");
  assert.equal(c.contestadoPor, "inquilino");
  assert.equal(c.motivo, "A marca já estava na entrada.");
  assert.equal(c.fotoDaContestacao, "u-morador/f.jpg");
  assert.equal(c.contestadoEm, "2026-12-10T11:00:00.000Z");
});

test("sem contestação, a lista vem vazia (o aceite e o por conferir não vão à equipe como contestação)", () => {
  const b = blocoItemAItemEquipe({ conferenciaId: "c1", contratoId: "k1", tipo: "saida", itens: SAIDA, respostas: [resp("i2", "confere")] });
  assert.deepEqual(b.contestacoes, []);
  assert.deepEqual(b.contador, { aceites: 1, contestados: 0, porConferir: 2, total: 3 });
});

test("a linha da contestação diz quem registou, quem contestou, quando e o motivo, como foi escrito", () => {
  const l = linhaDaContestacaoEquipe({ capturadoPor: "proprietario", contestadoPor: "inquilino", motivo: "A marca já estava na entrada.", contestadoEm: "2026-12-10T14:05:00.000Z" });
  assert.equal(l, "Registado pelo proprietário · contestado pelo inquilino em 10/12/2026 11:05 — motivo: A marca já estava na entrada.");
  const semMotivo = linhaDaContestacaoEquipe({ capturadoPor: "inquilino", contestadoPor: "proprietario", motivo: null, contestadoEm: "2026-12-10T14:05:00.000Z" });
  assert.equal(semMotivo, "Registado pelo inquilino · contestado pelo proprietário em 10/12/2026 11:05");
});

test("os textos fixos da equipe", () => {
  assert.equal(TEXTOS_ITEM_A_ITEM_EQUIPE.regime, "Conferida item a item");
  assert.equal(TEXTOS_ITEM_A_ITEM_EQUIPE.contestados, "Itens contestados");
  assert.equal(TEXTOS_ITEM_A_ITEM_EQUIPE.nenhumContestado, "Nenhum item contestado.");
});

test("os dados do admin leem o regime e as respostas por item (0421), com a leitura que falha a fechar", () => {
  assert.match(DADOS, /from\("conferencias"\)\.select\(`\$\{COLUNAS_PROVAS\.conferencias\}, regime`\)/);
  assert.match(DADOS, /from\("conferencia_item_respostas"\)\.select\("conferencia_id, item_id, parte, decisao, motivo, foto_path, decidido_em"\)\.in\("conferencia_id", ids\)/);
  // A leitura das respostas por item está na rodada que passa por semFalhaDeLeitura (não vira "ninguém respondeu").
  const r2 = DADOS.slice(DADOS.indexOf("const rodada2"), DADOS.indexOf("semFalhaDeLeitura(rodada2)"));
  assert.match(r2, /conferencia_item_respostas/);
  assert.match(DADOS, /const regime = regimeDaConferencia\(c\);/);
  assert.match(DADOS, /regime === "item_a_item" \? await itemAItemDaEquipe\(/);
  assert.match(DADOS, /blocoItemAItemEquipe\(/);
  // A foto da contestação sai pela URL assinada de 10 min, como as fotos dos itens.
  assert.match(DADOS, /fotoUrl: await assinar\(x\.fotoDaContestacao\)/);
});

test("a tela do contrato mostra o contador e os itens contestados na vistoria item a item, e não diz 'ninguém respondeu'", () => {
  assert.match(TELA, /conf\.itemAItem \? \(\s*<ItemAItemEquipe tipo=\{conf\.tipo\} bloco=\{conf\.itemAItem\} \/>/);
  assert.match(TELA, /data-testid=\{`admin-conferencia-\$\{tipo\}-item-a-item`\}/);
  assert.match(TELA, /data-testid=\{`admin-conferencia-\$\{tipo\}-contador`\}/);
  assert.match(TELA, /data-testid=\{`admin-conferencia-\$\{tipo\}-contestacao`\}/);
  assert.match(TELA, /linhaDaContestacaoEquipe\(x\)/);
  assert.match(TELA, /TEXTOS_ITEM_A_ITEM_EQUIPE\.nenhumContestado/);
  // O "Nenhuma das partes respondeu" e o estado do regime antigo ficam só no ramo da Option B.
  const ini = TELA.indexOf("{conf.itemAItem ? (");
  assert.ok(ini > 0);
  const ramoItem = TELA.slice(ini, TELA.indexOf(") : (", ini));
  assert.match(ramoItem, /<ItemAItemEquipe /);
  assert.doesNotMatch(ramoItem, /Nenhuma das partes respondeu/);
  assert.match(TELA, /conf\.itemAItem \? TEXTOS_ITEM_A_ITEM_EQUIPE\.regime : ROTULO_ESTADO_CONFERENCIA\[conf\.estado\]/);
});
