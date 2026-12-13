/*
  Cura da Pista 3 no #4719 — a prova de RECUSA, por comportamento: as ações reais de dinheiro (documento, nota fiscal,
  chave Pix) correm com a sessão, o banco e o conferir do código trocados por dublês (codigo-guarda-harness). Com o
  código vazio nada se grava e o Auth nem é chamado; com o código errado nada se grava; só o código certo grava.
  Mata as regressões B1r/B2r da Pista 3 (o código tornado "opcional" numa chamada direta à ação).
  Roda: node --test --experimental-strip-types src/lib/seguranca/codigo-guarda-acoes.test.ts
*/
import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { register } from "node:module";
import { pathToFileURL } from "node:url";

register(pathToFileURL("src/lib/seguranca/codigo-guarda-harness/loader.mjs"));

type Res = { ok: boolean; error?: string };
type Perfil = { salvarMeuDocumento(i: unknown, c: string): Promise<Res>; salvarMinhaNotaLocacao(r: boolean, c: string): Promise<Res> };
type Receb = { salvarChavePix(t: string, k: string, c: string): Promise<Res>; removerChavePix(c: string): Promise<Res> };
const perfil = async () => (await import("../data/perfil-actions.ts")) as unknown as Perfil;
const receb = async () => (await import("../data/recebimento-actions.ts")) as unknown as Receb;
const { MSG_CODIGO_DINHEIRO } = await import("./confirmacao-dinheiro.ts");

const g = globalThis as unknown as Record<string, unknown>;
const escritas = () => (g.__cgEscritas as unknown[] | undefined) ?? [];
const conferidos = () => (g.__cgConferidos as unknown[] | undefined) ?? [];
const PJ = { person_type: "pj", cpf: null, cnpj: "11222333000181", company_name: "Casa Ltda", cpf_representante: "52998224725" };
const PF_VAZIO = { person_type: "pf", cpf: null, cnpj: null, company_name: null, cpf_representante: null };

beforeEach(() => {
  g.__cgUser = { id: "u1", email: "ana@exemplo.com" };
  g.__cgEscritas = [];
  g.__cgConferidos = [];
  g.__cgCodigoValido = false;
  g.__cgPerfil = PJ;
});

const casos: [string, (c: string) => Promise<Res>, () => void][] = [
  ["nota fiscal", async (c) => (await perfil()).salvarMinhaNotaLocacao(true, c), () => (g.__cgPerfil = PJ)],
  ["documento", async (c) => (await perfil()).salvarMeuDocumento({ cpf: "529.982.247-25" }, c), () => (g.__cgPerfil = PF_VAZIO)],
  ["salvar chave Pix", async (c) => (await receb()).salvarChavePix("email", "ana@exemplo.com", c), () => {}],
  ["remover chave Pix", async (c) => (await receb()).removerChavePix(c), () => {}],
];

for (const [nome, chamar, preparar] of casos) {
  test(`CA ${nome}: código vazio → recusa, nada gravado, o Auth nem é chamado`, async () => {
    preparar();
    g.__cgCodigoValido = true; // mesmo que o conferir dissesse sim, o vazio não chega lá
    const r = await chamar("");
    assert.deepEqual(r, { ok: false, error: MSG_CODIGO_DINHEIRO });
    assert.equal(escritas().length, 0);
    assert.equal(conferidos().length, 0);
  });

  test(`CA ${nome}: código errado → recusa, nada gravado`, async () => {
    preparar();
    g.__cgCodigoValido = false;
    const r = await chamar("000000");
    assert.deepEqual(r, { ok: false, error: MSG_CODIGO_DINHEIRO });
    assert.equal(escritas().length, 0);
    assert.equal(conferidos().length, 1);
  });

  test(`CA ${nome}: código certo → grava`, async () => {
    preparar();
    g.__cgCodigoValido = true;
    const r = await chamar("123456");
    assert.equal(r.ok, true, JSON.stringify(r));
    assert.equal(escritas().length, 1);
  });
}

test("CA a nota fiscal: a resposta trocada não se grava com o código errado (emite_nota_locacao fica igual)", async () => {
  g.__cgCodigoValido = false;
  await (await perfil()).salvarMinhaNotaLocacao(false, "999999");
  assert.equal(escritas().length, 0);
});
