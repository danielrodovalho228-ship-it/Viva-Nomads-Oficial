/*
  E1261 PR 4 — peças 8 a 11: a leitura das telas da devolução no regime dos itens, EXECUTADA (PRONTIDAO-E1261-PR4-v4, 3.2 a
  3.6; casos V4, D9, D15, D16, D21). Corre no arnês e1248-harness, sobre o banco falso.
  Roda: node --test src/lib/data/e1261-devolucao-itens-dados.test.ts
*/
process.env.NEXT_PUBLIC_CAUCAO_PRAZOS_ATIVA = "on";
import { register } from "node:module";
import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";

register("./e1248-harness/loader.mjs", import.meta.url);
const { criarBanco } = await import("../testes/banco-falso.ts");
const { devolucaoNosItensDosContratos } = (await import("./devolucao-itens-dados.ts")) as unknown as {
  devolucaoNosItensDosContratos: (ids: string[], papel: "dono" | "morador") => Promise<Record<string, Record<string, unknown>>>;
};

type Linha = Record<string, unknown>;
const g = globalThis as unknown as Record<string, unknown>;
const DONO = "d0d0d0d0-0000-4000-8000-000000000001";
const MORADOR = "a0a0a0a0-0000-4000-8000-000000000002";
const OUTRO = "e0e0e0e0-0000-4000-8000-000000000003";
const C = "c0c0c0c0-0000-4000-8000-0000000000c1";
const ENVIO = new Date(Date.now() - 10 * 86_400_000).toISOString();
let db: ReturnType<typeof criarBanco>;
const como = (uid: string) => {
  g.__e1248Sessao = { auth: { getUser: async () => ({ data: { user: { id: uid } } }) } };
  g.__e1248EhEquipe = false;
};
const item = (id: string, valor: number, status: string): Linha => ({ id, contrato_id: C, valor, status, categoria: "dano", comodo: "Sala" });
const acerto = (id: string, valor: number, status: string, data: string, meio = "pix"): Linha => ({ id, contrato_id: C, status, valor_devolvido: valor, data_devolucao: data, meio, confirmacao_via: status === "aguardando_confirmacao" ? null : "morador", created_at: `${data}T12:00:00.000Z` });
function semear(o: { itens?: Linha[]; acertos?: Linha[]; prazo?: Linha; regimeAntigo?: boolean } = {}) {
  db = criarBanco({
    contratos: [{ id: C, status: "concluido", tenant_id: MORADOR, property_id: "im1", garantia: "caucao", encerrado_em: null, properties: { owner_id: DONO, title: "Apto" }, contrato_blocos: [{ inicio: "2026-09-01", fim: "2026-11-15", status: "encerrado" }] }],
    pagamentos_bloco: [{ contrato_id: C, tipo: "caucao", valor: 1000, confirmado_pelo_inquilino: true, anulado_em: null }],
    conferencias: o.regimeAntigo ? [] : [{ id: "ce", contrato_id: C, tipo: "entrada", aviso_foto_em: "2026-09-01T12:00:00.000Z" }],
    caucao_prazos: [{ contrato_id: C, saida_em: "2026-11-15", parecer_em: ENVIO, liberacao_integral_em: null, respostas_em: ENVIO, devolvida_em: null, disputa_fim_em: null, disputa_saida: null, disputa_valor: null, disputa_registrado_papel: null, ...(o.prazo ?? {}) }],
    caucao_desconto_itens: o.itens ?? [item("d1", 300, "contestado"), item("d2", 200, "aceito")],
    caucao_acertos: o.acertos ?? [],
    caucao_disputa_arquivamentos: [],
    avisos: [],
    profiles: [],
  });
  g.__e1248Admin = db.admin;
  g.__e1248Observador = null;
  como(DONO);
}
beforeEach(() => {
  process.env.CAUCAO_PRAZOS_CORTE = "2026-01-01";
  semear();
});
const ler = async (papel: "dono" | "morador" = "dono") => (await devolucaoNosItensDosContratos([C], papel))[C];

test("D15: com a disputa aberta, o devido é a parte indiscutível menos o já devolvido; a conta é a da disputa", async () => {
  const v = await ler();
  assert.deepEqual({ conta: v.conta, falta: v.falta, indiscutivel: v.indiscutivel, valorDevido: v.valorDevido, descontos: v.descontos }, { conta: "disputa", falta: 500, indiscutivel: 500, valorDevido: null, descontos: 500 });
});

test("D16 e D21: depois do acordo de R$ 900 com duas devoluções, o devido é o que falta, e a lista tem uma linha por devolução, pela ordem", async () => {
  semear({ prazo: { disputa_fim_em: ENVIO, disputa_saida: "acordo", disputa_valor: 900, disputa_registrado_papel: "morador" }, acertos: [acerto("a2", 200, "desconto_confirmado", "2026-12-05", "transferencia"), acerto("a1", 300, "desconto_confirmado", "2026-12-01")] });
  const v = await ler();
  assert.deepEqual({ conta: v.conta, falta: v.falta, devolvido: v.devolvido, valorDevido: v.valorDevido }, { conta: "acordo", falta: 400, devolvido: 500, valorDevido: 900 });
  assert.deepEqual(v.lista, [
    { k: 1, valor: 300, data: "2026-12-01", meio: "pix", estado: "devolução confirmada pelo morador" },
    { k: 2, valor: 200, data: "2026-12-05", meio: "transferencia", estado: "devolução confirmada pelo morador" },
  ]);
});

test("a devolução à espera do morador vai para o cartão (V8); os descontos valendo têm a sua conta", async () => {
  semear({ itens: [item("d1", 300, "aceito")], acertos: [acerto("a1", 700, "aguardando_confirmacao", "2026-12-01")] });
  como(MORADOR);
  const v = await ler("morador");
  assert.deepEqual({ conta: v.conta, aguardando: v.aguardando, papel: v.papel }, { conta: "descontos", aguardando: { valor: 700 }, papel: "morador" });
});

test("V4 e D9: com a chave desligada, nada; o regime antigo não passa por aqui; quem não é a parte não lê; antes do parecer, nada", async () => {
  delete process.env.CAUCAO_PRAZOS_CORTE;
  assert.deepEqual(await devolucaoNosItensDosContratos([C], "dono"), {}, "sem o dia do corte (a chave desligada)");
  process.env.CAUCAO_PRAZOS_CORTE = "2026-01-01";
  semear({ regimeAntigo: true });
  assert.deepEqual(await devolucaoNosItensDosContratos([C], "dono"), {}, "o regime antigo");
  semear();
  como(OUTRO);
  assert.deepEqual(await devolucaoNosItensDosContratos([C], "dono"), {}, "outra pessoa");
  como(MORADOR);
  assert.deepEqual(await devolucaoNosItensDosContratos([C], "dono"), {}, "o morador não lê como dono");
  semear({ prazo: { parecer_em: null } });
  assert.deepEqual(await devolucaoNosItensDosContratos([C], "dono"), {}, "antes do parecer");
});

test("a liberação integral (os descontos todos retirados): a conta é a da caução inteira, e o devido é ela", async () => {
  semear({ itens: [item("d1", 300, "retirado")] });
  const v = await ler();
  assert.deepEqual({ conta: v.conta, falta: v.falta, descontos: v.descontos }, { conta: "liberacao", falta: 1000, descontos: 0 });
});

test("lote 39: fechada com devolução, o cartão de hoje (nada daqui); fechada no zero, o cartão sem devolução com a origem, aos dois", async () => {
  semear({ itens: [item("d1", 300, "aceito")], acertos: [acerto("a1", 700, "desconto_confirmado", "2026-11-20")], prazo: { devolvida_em: "2026-11-21T12:00:00.000Z" } });
  assert.equal((await devolucaoNosItensDosContratos([C], "dono"))[C], undefined);
  semear({ itens: [item("d1", 1000, "contestado")], prazo: { devolvida_em: "2026-11-21T12:00:00.000Z", disputa_fim_em: "2026-11-21T12:00:00.000Z", disputa_saida: "vistoriador", disputa_valor: 0, disputa_registrado_papel: "dono" } });
  assert.equal((await devolucaoNosItensDosContratos([C], "dono"))[C]?.semDevolucao, "vistoriador");
  como(MORADOR);
  assert.equal((await devolucaoNosItensDosContratos([C], "morador"))[C]?.semDevolucao, "vistoriador");
});
