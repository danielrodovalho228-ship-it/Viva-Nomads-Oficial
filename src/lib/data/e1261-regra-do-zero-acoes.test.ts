/*
  E1261 PR 4 — peça 3: a regra do zero, EXECUTADA (lote 36, 2; lote 38, C). Corre no arnês e1248-harness (o termo é o dublê que
  anota "encerramento:<contrato>" em __e1248Termos), com a chave e o dia do corte. Com o valor devido fixado em zero, a caução
  fecha logo, sem pendência, e sai o termo sem devolução, pelos três caminhos:
   (i) o envio das respostas com tudo aceito, quando a soma é igual à caução;
   (ii) o fim da janela de resposta, quando os itens sem resposta passam a valer;
   (iii) o acordo ou o resultado de R$ 0.
  E a rotina diária repara o fecho que falhou, como o reparo P11. Com a janela aberta, nada fecha.
  Roda: node --test src/lib/data/e1261-regra-do-zero-acoes.test.ts
*/
process.env.NEXT_PUBLIC_CAUCAO_PRAZOS_ATIVA = "on";
import { register } from "node:module";
import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";

register("./e1248-harness/loader.mjs", import.meta.url);
const { criarBanco } = await import("../testes/banco-falso.ts");
type Resp = { ok: boolean; error?: string; texto?: string };
const disputa = (await import("./disputa-caucao-actions.ts")) as unknown as {
  proporAcordoDaCaucao: (i: { contratoId: string; valor: number }) => Promise<Resp>;
  aceitarAcordoDaCaucao: (i: { contratoId: string; propostaId: string }) => Promise<Resp>;
  registrarResultadoDaCaucao: (fd: FormData) => Promise<Resp>;
};
const resposta = (await import("./resposta-caucao-actions.ts")) as unknown as { responderDescontosDaCaucao: (i: { contratoId: string; respostas: { id: string; resposta: string; motivo?: string | null }[] }) => Promise<Resp> };
const { devolucaoNosItensDosContratos } = (await import("./devolucao-itens-dados.ts")) as unknown as { devolucaoNosItensDosContratos: (ids: string[], papel: "dono" | "morador") => Promise<Record<string, { semDevolucao?: string | null }>> };
const { rodarCaucaoPrazos } = (await import("../caucao/prazos-servidor.ts")) as unknown as { rodarCaucaoPrazos: (admin: unknown, agora: Date) => Promise<unknown> };

type Linha = Record<string, unknown>;
const g = globalThis as unknown as Record<string, unknown> & { __e1248Termos?: string[] };
const DONO = "d0d0d0d0-0000-4000-8000-000000000001";
const MORADOR = "a0a0a0a0-0000-4000-8000-000000000002";
const C = "c0c0c0c0-0000-4000-8000-0000000000c1";
const H = 3_600_000;
const FOTO = `${DONO}/1764000000000-sala.jpg`;
const COMP = `${DONO}/7c9e6679-7425-40de-944b-e07fc1f90ae7.pdf`;
const PDF = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x34, 0x0a]);

let db: ReturnType<typeof criarBanco>;
const como = (uid: string) => {
  g.__e1248Sessao = { auth: { getUser: async () => ({ data: { user: { id: uid } } }) } };
  g.__e1248EhEquipe = false;
};
const item = (id: string, valor: number, status: string): Linha => ({
  id, contrato_id: C, categoria: "dano", comodo: "Sala", descricao: "x", valor, status, foto_entrada_path: FOTO, foto_saida_path: FOTO, comprovante_path: COMP,
  contestacao_texto: status === "contestado" ? "Já estava rasgado." : null, contestado_em: null, retirado_em: null, status_antes_retirada: null,
});
/** A caução de R$ 1.000, a saída em `saida`, o aviso do parecer há `horas` horas; os itens e a linha à escolha. */
function semear(o: { itens: Linha[]; horas?: number; saida?: string; linha?: Linha }) {
  const aviso = new Date(Date.now() - (o.horas ?? 24) * H).toISOString();
  const saida = o.saida ?? new Date(Date.now() - 3 * 86_400_000).toISOString().slice(0, 10);
  db = criarBanco({
    contratos: [{ id: C, status: "concluido", tenant_id: MORADOR, property_id: "im1", garantia: "caucao", encerrado_em: null, properties: { owner_id: DONO, title: "Apto Centro" }, contrato_blocos: [{ inicio: "2026-09-01", fim: saida, status: "encerrado" }] }],
    pagamentos_bloco: [{ contrato_id: C, tipo: "caucao", valor: 1000, confirmado_pelo_inquilino: true, anulado_em: null }],
    conferencias: [{ id: "ce", contrato_id: C, tipo: "entrada", aviso_foto_em: "2026-09-01T12:00:00.000Z", fechada_em: "2026-09-03T10:00:00.000Z", prazo_em: null }],
    conferencia_itens: [],
    contratos_checkin: [],
    caucao_prazos: [{ contrato_id: C, saida_em: saida, parecer_em: aviso, liberacao_integral_em: null, liberacao_motivo: null, avisou_liberacao_em: null, devolvida_em: null, pendencia_em: null, aviso_saida_em: aviso, lembrete_parecer_em: null, aviso_parecer_em: aviso, respostas_em: null, lembrete_resposta_em: null, aviso_fim_janela_em: null, disputa_fim_em: null, disputa_saida: null, disputa_valor: null, disputa_movimento_em: null, aviso_arquivamento_em: null, ...(o.linha ?? {}) }],
    caucao_desconto_itens: o.itens,
    caucao_acertos: [],
    caucao_propostas_acordo: [],
    caucao_disputa_arquivamentos: [],
    avisos: [],
    profiles: [
      { id: DONO, email: "dono@teste.invalid", full_name: "Dono", is_teste: false },
      { id: MORADOR, email: "morador@teste.invalid", full_name: "Morador", is_teste: false },
    ],
  });
  g.__e1248Admin = db.admin;
  g.__e1248Observador = null;
  g.__e1248Envios = [];
  g.__e1248Termos = [];
  g.__e1248FalhaNotify = false;
  g.__e1248SoSino = false;
  g.__e1248FalhaNotifyPara = [];
  como(DONO);
}
beforeEach(() => {
  process.env.CAUCAO_PRAZOS_CORTE = "2026-01-01";
});
const linha = () => db.banco.caucao_prazos.find((l) => l.contrato_id === C)!;
/** Lote 39: o cartão encerrado sem devolução, com a forma da origem, para os dois papéis. */
const cartao = async (origem: string) => {
  for (const [uid, papel] of [[DONO, "dono"], [MORADOR, "morador"]] as const) {
    como(uid);
    assert.equal((await devolucaoNosItensDosContratos([C], papel))[C]?.semDevolucao, origem, `lote 39: o cartão sem devolução (${papel})`);
  }
};
const fechou = async (origem: string) => {
  assert.ok(linha().devolvida_em, "a caução fecha");
  assert.equal(linha().pendencia_em, null, "sem pendência");
  assert.deepEqual(g.__e1248Termos, [`encerramento:${C}`], "o termo sem devolução, um só");
  await cartao(origem);
};

test("(iii) o acordo de R$ 0: o aceite fecha a caução e emite o termo sem devolução", async () => {
  semear({ itens: [item("d1", 1000, "contestado")], linha: { respostas_em: new Date().toISOString() } });
  assert.equal((await disputa.proporAcordoDaCaucao({ contratoId: C, valor: 0 })).ok, true);
  como(MORADOR);
  assert.equal((await disputa.aceitarAcordoDaCaucao({ contratoId: C, propostaId: String(db.banco.caucao_propostas_acordo[0].id) })).ok, true);
  await fechou("acordo");
});

test("(iii) o resultado de R$ 0: o registo fecha a caução e emite o termo sem devolução", async () => {
  semear({ itens: [item("d1", 1000, "contestado")], linha: { respostas_em: new Date().toISOString() } });
  como(MORADOR);
  const fd = new FormData();
  fd.set("contratoId", C);
  fd.set("saida", "juizado");
  fd.set("valor", "0");
  fd.set("arquivo", new File([PDF as BlobPart], "laudo.pdf", { type: "application/pdf" }));
  assert.equal((await disputa.registrarResultadoDaCaucao(fd)).ok, true);
  await fechou("juizado");
});

test("(i) o envio com tudo aceito, quando a soma é igual à caução: fecha e emite o termo; com valor a devolver, não fecha", async () => {
  semear({ itens: [item("d1", 600, "proposto"), item("d2", 400, "proposto")] });
  como(MORADOR);
  assert.equal((await resposta.responderDescontosDaCaucao({ contratoId: C, respostas: [{ id: "d1", resposta: "aceito" }, { id: "d2", resposta: "aceito" }] })).ok, true);
  await fechou("descontos");
  semear({ itens: [item("d1", 600, "proposto"), item("d2", 300, "proposto")] });
  como(MORADOR);
  assert.equal((await resposta.responderDescontosDaCaucao({ contratoId: C, respostas: [{ id: "d1", resposta: "aceito" }, { id: "d2", resposta: "aceito" }] })).ok, true);
  assert.equal(linha().devolvida_em, null, "R$ 100 a devolver: não fecha");
  assert.deepEqual(g.__e1248Termos, []);
});

test("(ii) o fim da janela, com os itens sem resposta a valer e a cobrir a caução: a rotina fecha e emite o termo", async () => {
  semear({ itens: [item("d1", 600, "proposto"), item("d2", 400, "proposto")], horas: 6 * 24 });
  await rodarCaucaoPrazos(db.admin, new Date());
  await fechou("descontos");
});

test("com a janela aberta, nada fecha — o morador ainda pode contestar", async () => {
  semear({ itens: [item("d1", 600, "proposto"), item("d2", 400, "proposto")], horas: 48 });
  await rodarCaucaoPrazos(db.admin, new Date());
  assert.equal(linha().devolvida_em, null);
  assert.deepEqual(g.__e1248Termos, []);
});

test("o reparo: o acordo de R$ 0 ficou registado mas o fecho falhou — a rotina fecha no dia seguinte, com o termo, uma vez só", async () => {
  semear({ itens: [item("d1", 1000, "contestado")], linha: { respostas_em: new Date(Date.now() - 2 * 86_400_000).toISOString(), disputa_fim_em: new Date(Date.now() - 86_400_000).toISOString(), disputa_saida: "acordo", disputa_valor: 0, disputa_registrado_papel: "morador" } });
  await rodarCaucaoPrazos(db.admin, new Date());
  await fechou("acordo");
  await rodarCaucaoPrazos(db.admin, new Date(Date.now() + 86_400_000));
  assert.deepEqual(g.__e1248Termos, [`encerramento:${C}`], "não sai segundo termo");
});

test("o dia 30 passa sem pendência num caso de valor devido zero (os descontos valendo cobrem a caução)", async () => {
  const saida = new Date(Date.now() - 40 * 86_400_000).toISOString().slice(0, 10);
  semear({ itens: [item("d1", 600, "aceito"), item("d2", 400, "aceito")], saida, horas: 35 * 24, linha: { respostas_em: new Date(Date.now() - 34 * 86_400_000).toISOString() } });
  await rodarCaucaoPrazos(db.admin, new Date());
  await fechou("descontos");
});
