/*
  E1261 PR 3 — a segunda devolução e o fecho da caução, EXECUTADOS (ORDEM-1399, lote 28; lote 31; ESPEC-E1261 v21, 5.2 e 5.4;
  PRONTIDAO-E1261-PR3-v7, 3.9 e 3.10). Corre no arnês e1248-harness, com a chave e o dia do corte.
   - A escrita nos prazos (a função das quatro chamadas): no regime dos itens, só fecha quando a soma confirmada atinge o
     valor devido (D10, D11, D12); no regime antigo, como antes (D13).
   - O registo do dono: no regime dos itens, outra devolução enquanto falta, uma de cada vez, até ao que falta da caução.
   - O fim da disputa com o valor já devolvido (D22): os prazos ficam "devolvida" no mesmo momento, e sai o termo do
     encerramento, sem devolução nova.
  Roda: node --test src/lib/data/e1261-segunda-devolucao-acoes.test.ts
*/
process.env.NEXT_PUBLIC_CAUCAO_PRAZOS_ATIVA = "on";
import { register } from "node:module";
import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";

register("./e1248-harness/loader.mjs", import.meta.url);
const { criarBanco } = await import("../testes/banco-falso.ts");
const { gravarDevolucaoNosPrazos } = (await import("../caucao/devolucao-nos-prazos.ts")) as unknown as { gravarDevolucaoNosPrazos: (admin: unknown, i: { contratoId: string; devolvidaEm: string }) => Promise<string> };
const docs = (await import("./documentos-actions.ts")) as unknown as {
  registrarDevolucaoCaucao: (i: { contratoId: string; valorDevolvido: number; dataDevolucao: string; meio: string }) => Promise<{ ok: boolean; error?: string }>;
};
const disputa = (await import("./disputa-caucao-actions.ts")) as unknown as {
  proporAcordoDaCaucao: (i: { contratoId: string; valor: number }) => Promise<{ ok: boolean }>;
  aceitarAcordoDaCaucao: (i: { contratoId: string; propostaId: string }) => Promise<{ ok: boolean; error?: string }>;
  registrarResultadoDaCaucao: (fd: FormData) => Promise<{ ok: boolean; error?: string }>;
};

type Linha = Record<string, unknown>;
const g = globalThis as unknown as Record<string, unknown> & { __e1248Termos?: string[] };
const DONO = "d0d0d0d0-0000-4000-8000-000000000001";
const MORADOR = "a0a0a0a0-0000-4000-8000-000000000002";
const C = "c0c0c0c0-0000-4000-8000-0000000000c1";
const ENVIO = new Date(Date.now() - 10 * 86_400_000).toISOString();
const AGORA = new Date().toISOString();

let db: ReturnType<typeof criarBanco>;
const como = (uid: string) => {
  g.__e1248Sessao = { auth: { getUser: async () => ({ data: { user: { id: uid } } }) } };
  g.__e1248EhEquipe = false;
};
const acerto = (id: string, valor: number, status = "desconto_confirmado"): Linha => ({ id, contrato_id: C, tipo: "desconto", caucao_total: 1000, valor_devolvido: valor, status, created_at: ENVIO, confirmado_em: status === "aguardando_confirmacao" ? null : ENVIO, contestado_em: null, central_decisao: null });
/** A caução de R$ 1.000; d1 (R$ 300) contestado e d2 (R$ 200) aceito. O regime dos itens tem a marca da conferência de entrada. */
function semear(o: { regimeDosItens?: boolean; acertos?: Linha[]; linha?: Linha; itens?: Linha[]; avisos?: Linha[] } = {}) {
  db = criarBanco({
    contratos: [{ id: C, status: "concluido", tenant_id: MORADOR, property_id: "im1", garantia: "caucao", encerrado_em: null, properties: { owner_id: DONO, title: "Apto Centro" }, contrato_blocos: [{ inicio: "2026-09-01", fim: "2026-11-15", status: "encerrado" }] }],
    pagamentos_bloco: [{ contrato_id: C, tipo: "caucao", valor: 1000, confirmado_pelo_inquilino: true, anulado_em: null }],
    conferencias: o.regimeDosItens === false ? [] : [{ id: "ce", contrato_id: C, tipo: "entrada", aviso_foto_em: "2026-09-01T12:00:00.000Z" }],
    caucao_prazos: [{ contrato_id: C, saida_em: "2026-11-15", parecer_em: ENVIO, aviso_parecer_em: ENVIO, respostas_em: ENVIO, devolvida_em: null, pendencia_em: null, disputa_fim_em: null, disputa_saida: null, disputa_valor: null, ...(o.linha ?? {}) }],
    caucao_desconto_itens: o.itens ?? [
      { id: "d1", contrato_id: C, valor: 300, status: "contestado", categoria: "dano", comodo: "Sala" },
      { id: "d2", contrato_id: C, valor: 200, status: "aceito", categoria: "dano", comodo: "Sala" },
    ],
    caucao_propostas_acordo: [],
    caucao_disputa_arquivamentos: [],
    caucao_acertos: o.acertos ?? [],
    chamados: [],
    avisos: o.avisos ?? [],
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
  semear();
});
const linha = () => db.banco.caucao_prazos.find((l) => l.contrato_id === C)!;
const fimAcordo = (valor: number): Linha => ({ disputa_fim_em: AGORA, disputa_saida: "acordo", disputa_valor: valor, disputa_registrado_papel: "morador" });

test("D12, a primeira: R$ 700 confirmados com a disputa aberta — os prazos NÃO ficam devolvida", async () => {
  semear({ acertos: [acerto("a1", 700)] });
  assert.equal(await gravarDevolucaoNosPrazos(db.admin, { contratoId: C, devolvidaEm: AGORA }), "parcial");
  assert.equal(linha().devolvida_em, null);
});

test("D10 e D11: depois do acordo de R$ 900, a segunda devolução que leva a soma a 900 fecha os prazos; uma que não chega lá, não", async () => {
  semear({ acertos: [acerto("a1", 700), acerto("a2", 100)], linha: fimAcordo(900) });
  assert.equal(await gravarDevolucaoNosPrazos(db.admin, { contratoId: C, devolvidaEm: AGORA }), "parcial", "D10: 800 de 900");
  assert.equal(linha().devolvida_em, null);
  semear({ acertos: [acerto("a1", 700), acerto("a2", 200)], linha: fimAcordo(900) });
  assert.equal(await gravarDevolucaoNosPrazos(db.admin, { contratoId: C, devolvidaEm: AGORA }), "gravada", "D11: 900 de 900");
  assert.equal(linha().devolvida_em, AGORA);
});

test("D13: no regime antigo, uma devolução confirmada fecha os prazos, como antes", async () => {
  semear({ regimeDosItens: false, acertos: [acerto("a1", 700)] });
  assert.equal(await gravarDevolucaoNosPrazos(db.admin, { contratoId: C, devolvidaEm: AGORA }), "gravada");
  assert.equal(linha().devolvida_em, AGORA);
});

test("o registo do dono, no regime dos itens (PR 4, peça 2): com a disputa aberta e a parte indiscutível já devolvida, não há valor a devolver agora", async () => {
  semear({ acertos: [acerto("a1", 700)] });
  assert.deepEqual(await docs.registrarDevolucaoCaucao({ contratoId: C, valorDevolvido: 200, dataDevolucao: "2026-12-10", meio: "pix" }), { ok: false, error: "Não há valor a devolver agora: o que já foi devolvido cobre a parte que ninguém discute, e o resto depende da disputa." });
  assert.equal(db.banco.caucao_acertos.length, 1, "nada se grava");
});

test("o registo do dono, no regime dos itens (PR 4, peça 2): depois do acordo de R$ 900, o valor é o que falta (R$ 200), seja qual for o número da tela; uma de cada vez", async () => {
  semear({ acertos: [acerto("a1", 700)], linha: fimAcordo(900) });
  assert.equal((await docs.registrarDevolucaoCaucao({ contratoId: C, valorDevolvido: 50, dataDevolucao: "2026-12-10", meio: "pix" })).ok, true);
  const nova = db.banco.caucao_acertos.find((a) => a.id !== "a1")!;
  assert.equal(Number(nova.valor_devolvido), 200, "o servidor calcula: 900 − 700");
  // Asserção alterada (coordenador, 15/12: o verificador de português proíbe "à espera"; o texto diz "aguardando").
  assert.deepEqual(await docs.registrarDevolucaoCaucao({ contratoId: C, valorDevolvido: 100, dataDevolucao: "2026-12-11", meio: "pix" }), { ok: false, error: "Já há uma devolução aguardando a confirmação do morador. Registre a próxima depois da resposta dele." }, "D7: uma de cada vez");
});

test("o registo do dono, no regime dos itens (PR 4, peça 2): a primeira devolução com os descontos valendo é a caução menos eles", async () => {
  semear({ itens: [{ id: "d1", contrato_id: C, valor: 300, status: "aceito", categoria: "dano", comodo: "Sala" }, { id: "d2", contrato_id: C, valor: 200, status: "aceito", categoria: "dano", comodo: "Sala" }] });
  assert.equal((await docs.registrarDevolucaoCaucao({ contratoId: C, valorDevolvido: 1000, dataDevolucao: "2026-12-10", meio: "pix" })).ok, true);
  assert.equal(Number(db.banco.caucao_acertos[0].valor_devolvido), 500);
});

test("o registo do dono, no regime antigo: a segunda é recusada, como antes (D13)", async () => {
  semear({ regimeDosItens: false, acertos: [acerto("a1", 700)] });
  assert.deepEqual(await docs.registrarDevolucaoCaucao({ contratoId: C, valorDevolvido: 200, dataDevolucao: "2026-12-10", meio: "pix" }), { ok: false, error: "A devolução deste contrato já foi registrada." });
});

test("D22: R$ 700 confirmados; o acordo de R$ 700 deixa os prazos devolvida no mesmo momento e emite o termo do encerramento", async () => {
  semear({ acertos: [acerto("a1", 700)] });
  assert.equal((await disputa.proporAcordoDaCaucao({ contratoId: C, valor: 700 })).ok, true);
  const id = String(db.banco.caucao_propostas_acordo[0].id);
  como(MORADOR);
  assert.equal((await disputa.aceitarAcordoDaCaucao({ contratoId: C, propostaId: id })).ok, true);
  assert.ok(linha().devolvida_em, "os prazos ficam devolvida");
  assert.deepEqual(g.__e1248Termos, [`encerramento:${C}`], "o termo final sem devolução nova, um só");
});

test("D22, o contrário: o acordo acima do já devolvido não fecha nada, e não há termo — falta a devolução que completa", async () => {
  semear({ acertos: [acerto("a1", 700)] });
  await disputa.proporAcordoDaCaucao({ contratoId: C, valor: 900 });
  como(MORADOR);
  await disputa.aceitarAcordoDaCaucao({ contratoId: C, propostaId: String(db.banco.caucao_propostas_acordo[0].id) });
  assert.equal(linha().devolvida_em, null);
  assert.deepEqual(g.__e1248Termos, []);
});

/** Os avisos dos prazos (caução devida e em atraso), das duas partes, ainda no sino. */
const avisosDosPrazos = (): Linha[] => [
  { id: "s1", usuario_id: DONO, evento: "caucao_devolucao_devida", ref_id: C, prioridade: "normal", titulo: "x", lido_em: null, resolvido_em: null, criado_em: ENVIO },
  { id: "s2", usuario_id: DONO, evento: "caucao_devolucao_atrasada", ref_id: C, prioridade: "critico", titulo: "x", lido_em: null, resolvido_em: null, criado_em: ENVIO },
  { id: "s3", usuario_id: MORADOR, evento: "caucao_devolucao_devida", ref_id: C, prioridade: "normal", titulo: "x", lido_em: null, resolvido_em: null, criado_em: ENVIO },
];

test("N10 (ORDEM-DUET 1436): o fecho D22 tira do sino os avisos dos prazos, das duas partes", async () => {
  semear({ acertos: [acerto("a1", 700)], avisos: avisosDosPrazos() });
  assert.equal((await disputa.proporAcordoDaCaucao({ contratoId: C, valor: 700 })).ok, true);
  como(MORADOR);
  assert.equal((await disputa.aceitarAcordoDaCaucao({ contratoId: C, propostaId: String(db.banco.caucao_propostas_acordo[0].id) })).ok, true);
  assert.ok(linha().devolvida_em, "fechou");
  for (const id of ["s1", "s2", "s3"]) assert.ok(db.banco.avisos.find((a) => a.id === id)?.resolvido_em, `${id} saiu do sino`);
});

test("A18 (ORDEM-DUET 1436): D22 pelo resultado — R$ 700 confirmados e o resultado de R$ 700: os prazos devolvida, e o termo do encerramento", async () => {
  semear({ acertos: [acerto("a1", 700)] });
  como(MORADOR);
  const fd = new FormData();
  fd.set("contratoId", C);
  fd.set("saida", "juizado");
  fd.set("valor", "700");
  fd.set("arquivo", new File([new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x34, 0x0a]) as BlobPart], "laudo.pdf", { type: "application/pdf" }));
  assert.equal((await disputa.registrarResultadoDaCaucao(fd)).ok, true);
  assert.ok(linha().devolvida_em, "os prazos ficam devolvida");
  assert.deepEqual(g.__e1248Termos, [`encerramento:${C}`], "o termo final sem devolução nova");
});
