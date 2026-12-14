/*
  E1261 PR 1 — a ação do parecer do dono e o envio do comprovante do item, EXECUTADAS (ESPEC-E1261 v11, secções 3, 3.0 e
  4.1; PRONTIDAO-E1261-PR1-v4, secções 2.8 e 4-A). Corre no harness e1248-harness, com a chave dos prazos ligada e o dia do
  corte; o banco falso é fiel. A chave vive DENTRO da ação; a ação vive num ficheiro próprio (parecer-caucao-actions.ts).
  Casos R1, R2, R3, R4, R5, R6, R7, R8, R9, R16, R17, I1, I4, I5 e I12, mais o comprovante do item.
  Roda: node --test src/lib/data/e1261-parecer-acoes.test.ts
*/
process.env.NEXT_PUBLIC_CAUCAO_PRAZOS_ATIVA = "on";
import { register } from "node:module";
import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";

register("./e1248-harness/loader.mjs", import.meta.url);
const { criarBanco } = await import("../testes/banco-falso.ts");
const acoes = (await import("./parecer-caucao-actions.ts").catch(() => ({}))) as {
  darParecerDaCaucao?: (i: { contratoId: string; semDesconto: boolean; itens: { itemSaidaId: string; itemEntradaId: string | null; categoria: string; valor: number; comprovante: string | null }[] }) => Promise<{ ok: boolean; error?: string }>;
  enviarComprovanteDoDesconto?: (fd: FormData) => Promise<{ ok: boolean; error?: string; path?: string }>;
};
const P = (await import("../caucao/parecer.ts")) as unknown as Record<string, string & ((...a: never[]) => string)>;

type Linha = Record<string, unknown>;
const g = globalThis as unknown as Record<string, unknown> & { __e1248Fechadas?: { id: string }[] };
const DONO = "d0d0d0d0-0000-4000-8000-000000000001";
const MORADOR = "a0a0a0a0-0000-4000-8000-000000000002";
const C = "c0c0c0c0-0000-4000-8000-0000000000c1";
const OUTRO_C = "c0c0c0c0-0000-4000-8000-0000000000c2";
const ENTRADA = "e0e0e0e0-0000-4000-8000-0000000000e1";
const SAIDA = "e0e0e0e0-0000-4000-8000-0000000000e2";
const ENTRADA_OUTRO = "e0e0e0e0-0000-4000-8000-0000000000e3";
const FOTO_E = `${DONO}/1764000000000-sala.jpg`;
const FOTO_S = `${DONO}/1764999999999-sala.jpg`;
const COMP = `${DONO}/7c9e6679-7425-40de-944b-e07fc1f90ae7.pdf`;
const MARCA = "2026-09-20T12:00:00.000Z";
const H = 3_600_000;
const diaBRT = (n: number) => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date(Date.now() + n * 24 * H));

let db: ReturnType<typeof criarBanco>;
const como = (uid: string | null) => {
  g.__e1248Sessao = { auth: { getUser: async () => ({ data: { user: uid ? { id: uid } : null } }) } };
  g.__e1248EhEquipe = false;
};
/** O contrato que saiu há `dias` dias (o fim do último bloco), com a conferência de entrada marcada e a de saída fechada. */
function semear(o: { dias?: number; marca?: string | null; saidaFechada?: boolean; garantia?: string; linhaDosPrazos?: boolean; saidaExiste?: boolean } = {}) {
  const fim = diaBRT(-(o.dias ?? 3));
  db = criarBanco({
    contratos: [{ id: C, status: "concluido", tenant_id: MORADOR, property_id: "im1", garantia: o.garantia ?? "caucao", encerrado_em: null, properties: { owner_id: DONO, title: "Apto Centro" }, contrato_blocos: [{ inicio: diaBRT(-63), fim, status: "encerrado" }] }],
    pagamentos_bloco: [{ contrato_id: C, tipo: "caucao", valor: 3200, confirmado_pelo_inquilino: true, anulado_em: null }],
    caucao_prazos: o.linhaDosPrazos === false ? [] : [{ contrato_id: C, saida_em: fim, parecer_em: null, liberacao_integral_em: null, liberacao_motivo: null, avisou_liberacao_em: null, devolvida_em: null, pendencia_em: null }],
    caucao_desconto_itens: [],
    caucao_acertos: [],
    contratos_checkin: [],
    conferencias: [
      { id: ENTRADA, contrato_id: C, tipo: "entrada", aviso_foto_em: o.marca === undefined ? MARCA : o.marca, fechada_em: "2026-08-10T10:00:00.000Z", prazo_em: null },
      ...(o.saidaExiste === false ? [] : [{ id: SAIDA, contrato_id: C, tipo: "saida", aviso_foto_em: null, fechada_em: o.saidaFechada === false ? null : new Date(Date.now() - H).toISOString(), prazo_em: null }]),
      { id: ENTRADA_OUTRO, contrato_id: OUTRO_C, tipo: "entrada", aviso_foto_em: MARCA, fechada_em: null, prazo_em: null },
    ],
    conferencia_itens: [
      { id: "ie1", conferencia_id: ENTRADA, parte: "proprietario", comodo: "Sala", descricao: "Sofá inteiro", foto_path: FOTO_E },
      { id: "ie2", conferencia_id: ENTRADA, parte: "inquilino", comodo: "Cozinha", descricao: "Fogão", foto_path: FOTO_E },
      { id: "is1", conferencia_id: SAIDA, parte: "proprietario", comodo: "Sala", descricao: "Sofá rasgado", foto_path: FOTO_S },
      { id: "is2", conferencia_id: SAIDA, parte: "proprietario", comodo: "Quarto", descricao: "Parede riscada", foto_path: FOTO_S },
      { id: "is-morador", conferencia_id: SAIDA, parte: "inquilino", comodo: "Sala", descricao: "Tudo certo", foto_path: FOTO_S },
      { id: "io1", conferencia_id: ENTRADA_OUTRO, parte: "proprietario", comodo: "Sala", descricao: "Outro contrato", foto_path: FOTO_E },
    ],
    avisos: [],
    profiles: [
      { id: DONO, email: "dono@teste.invalid", full_name: "Dono", is_teste: false },
      { id: MORADOR, email: "morador@teste.invalid", full_name: "Morador", is_teste: false },
    ],
  });
  g.__e1248Admin = db.admin;
  g.__e1248Observador = null;
  g.__e1248Envios = [];
  g.__e1248FalhaNotify = false;
  g.__e1248SoSino = false;
  g.__e1248Fechadas = [];
  como(DONO);
}
beforeEach(() => {
  process.env.CAUCAO_PRAZOS_CORTE = "2026-01-01";
  semear();
});
const dar = (i: Partial<{ semDesconto: boolean; itens: { itemSaidaId: string; itemEntradaId: string | null; categoria: string; valor: number; comprovante: string | null }[] }> = {}) => {
  assert.equal(typeof acoes.darParecerDaCaucao, "function", "darParecerDaCaucao existe");
  return acoes.darParecerDaCaucao!({ contratoId: C, semDesconto: false, itens: [], ...i });
};
const ITEM = { itemSaidaId: "is1", itemEntradaId: "ie1", categoria: "dano", valor: 300, comprovante: COMP };
const linha = () => db.banco.caucao_prazos.find((l) => l.contrato_id === C);
const itens = () => db.banco.caucao_desconto_itens as Linha[];
const nadaGravado = (nome: string) => {
  assert.equal(linha()?.parecer_em ?? null, null, `${nome}: sem a hora do parecer`);
  assert.equal(itens().length, 0, `${nome}: sem itens`);
};

test("R1. parecer sem desconto no dia 3, com a conferência fechada: a hora gravada; liberação integral, \"parecer sem desconto\"", async () => {
  const r = await dar({ semDesconto: true });
  assert.equal(r.ok, true, r.error);
  const l = linha()!;
  assert.ok(l.parecer_em);
  assert.equal(l.liberacao_motivo, "parecer_sem_desconto");
  assert.equal(l.liberacao_integral_em, l.parecer_em);
  assert.equal(itens().length, 0);
});

test("R2 e I1. parecer com dois itens válidos no dia 5: a hora e os dois itens gravados, \"propostos\", com as provas das conferências", async () => {
  semear({ dias: 5 });
  const r = await dar({ itens: [ITEM, { ...ITEM, itemSaidaId: "is2", itemEntradaId: "ie2", categoria: "sujeira_excessiva", valor: 150 }] });
  assert.equal(r.ok, true, r.error);
  assert.ok(linha()?.parecer_em);
  assert.equal(linha()?.liberacao_integral_em ?? null, null, "com desconto, sem liberação");
  assert.equal(itens().length, 2);
  const [a, b] = itens();
  assert.deepEqual(
    { contrato_id: a.contrato_id, status: a.status, categoria: a.categoria, comodo: a.comodo, descricao: a.descricao, valor: a.valor, foto_entrada_path: a.foto_entrada_path, foto_saida_path: a.foto_saida_path, comprovante_path: a.comprovante_path, item_saida_id: a.item_saida_id, item_entrada_id: a.item_entrada_id },
    { contrato_id: C, status: "proposto", categoria: "dano", comodo: "Sala", descricao: "Sofá rasgado", valor: 300, foto_entrada_path: FOTO_E, foto_saida_path: FOTO_S, comprovante_path: COMP, item_saida_id: "is1", item_entrada_id: "ie1" },
  );
  assert.equal(b.item_saida_id, "is2");
});

test("R3. a conferência de saída ainda aberta (a janela não acabou): recusado, nada gravado", async () => {
  semear({ dias: 0, saidaFechada: false });
  const r = await dar({ semDesconto: true });
  assert.equal(r.ok, false);
  // ASSERÇÃO ALTERADA (vistoria em tudo, decisão do Daniel de 13/12): o texto diz vistoria da saída.
  assert.match(r.error ?? "", /^O parecer abre quando a vistoria da saída fechar, no máximo em \d\d\/\d\d \d\d:\d\d\.$/, "a recusa 3 do lote 27, com a hora do fim da janela");
  nadaGravado("R3");
  assert.deepEqual(g.__e1248Fechadas, [], "não fecha a conferência antes da hora");
});

test("R16. a janela da conferência de saída encerrou e a rotina ainda não a fechou: a ação fecha-a primeiro, pela mesma função, e o parecer entra", async () => {
  semear({ dias: 4, saidaFechada: false });
  const r = await dar({ semDesconto: true });
  assert.equal(r.ok, true, r.error);
  assert.deepEqual(g.__e1248Fechadas?.map((f) => f.id), [SAIDA]);
  assert.ok(db.banco.conferencias.find((c) => c.id === SAIDA)?.fechada_em);
  assert.ok(linha()?.parecer_em);
});

test("R4. no dia 9 da saída (Brasília): recusado; a liberação por silêncio vale", async () => {
  semear({ dias: 9 });
  const r = await dar({ semDesconto: true });
  assert.equal(r.ok, false);
  assert.match(String(r.error), /^O prazo do parecer terminou no dia \d\d\/\d\d\/\d{4}: a caução ficou liberada por inteiro\.$/, "a recusa 2 do lote 27");
  nadaGravado("R4");
});

test("R5 e I12. o segundo parecer, ou acrescentar um item depois do parecer: recusado", async () => {
  assert.equal((await dar({ itens: [ITEM] })).ok, true);
  const antes = JSON.stringify([linha(), itens()]);
  for (const i of [{ semDesconto: true }, { itens: [{ ...ITEM, itemSaidaId: "is2" }] }]) {
    const r = await dar(i);
    assert.deepEqual(r, { ok: false, error: P.MSG_PARECER_JA_DADO }, JSON.stringify(i));
  }
  assert.equal(JSON.stringify([linha(), itens()]), antes, "nada muda");
});

test("R6. quem não é o dono: recusado", async () => {
  for (const uid of [MORADOR, "f0f0f0f0-0000-4000-8000-000000000009", null]) {
    como(uid);
    const r = await dar({ semDesconto: true });
    assert.equal(r.ok, false, String(uid));
  }
  nadaGravado("R6");
});

test("R7. sem parecer para o seguro-fiança, sem caução recebida, antes do corte e sem a marca da conferência de entrada", async () => {
  const casos: [string, () => void][] = [
    ["seguro-fiança", () => semear({ garantia: "seguro_fianca" })],
    ["sem a marca", () => semear({ marca: null })],
    ["sem caução recebida", () => (semear(), (db.banco.pagamentos_bloco = []))],
    ["antes do corte", () => (semear(), (process.env.CAUCAO_PRAZOS_CORTE = diaBRT(-2)))],
  ];
  for (const [nome, preparar] of casos) {
    preparar();
    const r = await dar({ semDesconto: true });
    assert.equal(r.ok, false, nome);
    assert.equal(r.error, "Este contrato não tem parecer da caução: registre a devolução em Contratos, como de costume.", `${nome}: a recusa 10 do lote 27`);
    nadaGravado(nome);
    process.env.CAUCAO_PRAZOS_CORTE = "2026-01-01";
  }
});

test("R8. a chave vive na ação: sem o dia do corte, nada é gravado", async () => {
  delete process.env.CAUCAO_PRAZOS_CORTE;
  const r = await dar({ semDesconto: true });
  assert.equal(r.ok, false);
  nadaGravado("R8");
});

test("R9. um item que falha a prova: nada é gravado — o parecer entra inteiro, ou não entra", async () => {
  const r = await dar({ itens: [ITEM, { ...ITEM, itemSaidaId: "is2", comprovante: null }] });
  assert.equal(r.ok, false);
  nadaGravado("R9 (a prova)");
});

test("R9. a gravação dos itens falha no banco: a hora do parecer desfaz-se", async () => {
  db.falhas.add("caucao_desconto_itens:insert");
  const r = await dar({ itens: [ITEM] });
  assert.equal(r.ok, false);
  nadaGravado("R9 (o banco)");
});

test("lote 29, ponto 1. o parecer grava-se por UMA chamada à função transacional da 0372, com a hora e os itens compostos — a ação não escreve a hora nem os itens à parte", async () => {
  const chamadas: { nome: string; args: Record<string, unknown> }[] = [];
  const rpc = db.admin.rpc;
  db.admin.rpc = (async (nome: string, args: Record<string, unknown>) => (chamadas.push({ nome, args }), rpc(nome, args))) as typeof rpc;
  const r = await dar({ itens: [ITEM] });
  assert.equal(r.ok, true, r.error);
  assert.deepEqual(chamadas.map((c) => c.nome), ["gravar_parecer_caucao"]);
  const a = chamadas[0].args;
  assert.equal(a.p_contrato, C);
  assert.equal(a.p_sem_desconto, false);
  assert.equal(typeof a.p_agora, "string");
  assert.deepEqual(a.p_itens, [{ categoria: "dano", comodo: "Sala", descricao: "Sofá rasgado", valor: 300, foto_entrada_path: FOTO_E, foto_saida_path: FOTO_S, comprovante_path: COMP, item_saida_id: "is1", item_entrada_id: "ie1" }]);
  assert.equal(linha()?.parecer_em, a.p_agora);
  const { readFileSync } = await import("node:fs");
  const fonte = readFileSync(new URL("./parecer-caucao-actions.ts", import.meta.url), "utf8");
  assert.doesNotMatch(fonte, /from\("caucao_desconto_itens"\)\.insert/, "os itens não se inserem à parte");
  assert.doesNotMatch(fonte, /update\(\{[^}]*parecer_em: agoraISO/, "a hora não se grava à parte");
});

test("lote 29, ponto 1. a chamada à função cai (o processo morre, a rede falha): nada gravado, e a recusa 12", async () => {
  db.falhas.add("rpc:gravar_parecer_caucao");
  const r = await dar({ itens: [ITEM] });
  assert.deepEqual(r, { ok: false, error: "Não foi possível registrar o parecer agora. Tente de novo." });
  nadaGravado("a chamada caiu");
});

test("lote 29, ponto 1. outro parecer entrou entre a leitura e a gravação: a função responde \"já dado\" — a recusa 1, sem item nem aviso", async () => {
  db.antesDe("caucao_prazos", "update", (banco) => {
    banco.caucao_prazos[0].parecer_em = "2026-11-27T10:00:00.000Z";
  });
  const r = await dar({ semDesconto: true });
  assert.deepEqual(r, { ok: false, error: P.MSG_PARECER_JA_DADO });
  assert.equal(itens().length, 0);
  assert.equal(linha()?.liberacao_integral_em ?? null, null, "sem liberação pelo segundo");
});

test("R17. o dono dá o parecer antes de a rotina criar a linha dos prazos: a linha nasce na ação, pela mesma conta da rotina", async () => {
  semear({ linhaDosPrazos: false });
  const r = await dar({ semDesconto: true });
  assert.equal(r.ok, true, r.error);
  assert.equal(db.banco.caucao_prazos.length, 1);
  assert.equal(linha()?.saida_em, diaBRT(-3));
  assert.ok(linha()?.parecer_em);
});

test("I4. o item que não parte de um item do DONO na conferência de saída (o do morador, ou de fora): recusado", async () => {
  for (const itemSaidaId of ["is-morador", "ie1", "nao-existe"]) {
    const r = await dar({ itens: [{ ...ITEM, itemSaidaId }] });
    assert.deepEqual(r, { ok: false, error: P.MSG_ITEM_FORA_DA_SAIDA }, itemSaidaId);
  }
  nadaGravado("I4");
});

test("I5. a foto de entrada de outro contrato, ou nenhuma: recusado", async () => {
  for (const itemEntradaId of ["io1", null, "is1"]) {
    const r = await dar({ itens: [{ ...ITEM, itemEntradaId }] });
    assert.deepEqual(r, { ok: false, error: P.MSG_SEM_FOTO_DE_ENTRADA }, String(itemEntradaId));
  }
  nadaGravado("I5");
});

test("o comprovante de cada item é do próprio dono (a pasta dele); o de outra pessoa é recusado", async () => {
  const r = await dar({ itens: [{ ...ITEM, comprovante: `${MORADOR}/7c9e6679-7425-40de-944b-e07fc1f90ae7.pdf` }] });
  assert.equal(r.ok, false);
  nadaGravado("comprovante de outra pasta");
});

test("o envio do comprovante do item: o dono envia um PDF que abre, e ele fica na pasta dele no bucket da conferência; quem não é o dono, não", async () => {
  assert.equal(typeof acoes.enviarComprovanteDoDesconto, "function", "enviarComprovanteDoDesconto existe");
  const { PDFDocument } = await import("pdf-lib");
  const d = await PDFDocument.create();
  d.addPage([200, 200]);
  const fd = () => {
    const f = new FormData();
    f.set("contratoId", C);
    return f;
  };
  const comArquivo = async () => {
    const f = fd();
    f.set("arquivo", new File([(await d.save()) as BlobPart], "orcamento.pdf"));
    return f;
  };
  const r = await acoes.enviarComprovanteDoDesconto!(await comArquivo());
  assert.equal(r.ok, true, r.error);
  assert.match(String(r.path), new RegExp(`^${DONO}/[0-9a-f-]{36}\\.pdf$`));
  assert.ok(db.arquivos.has(`conferencia/${r.path}`));
  como(MORADOR);
  assert.equal((await acoes.enviarComprovanteDoDesconto!(await comArquivo())).ok, false, "o morador não envia");
  como(DONO);
  const ruim = fd();
  ruim.set("arquivo", new File([new Uint8Array([1, 2, 3, 4])], "x.pdf"));
  assert.equal((await acoes.enviarComprovanteDoDesconto!(ruim)).ok, false, "o arquivo que não é PDF nem imagem");
});
