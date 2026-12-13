/*
  Preparação nomeada pelo Gerente para duas provas do Zeus no ambiente de TESTES (nunca produção):
   - Z-064 (perna da contraproposta): um anúncio DEDICADO de preço NEGOCIÁVEL, publicado, do proprietario2 (a conta de
     proprietário das jornadas do Zeus), com o documento do imóvel aprovado;
   - Z-067: uma estadia LIVRE e ASSINADA para a conta do Zeus (zeus@vivanomads.com.br), num imóvel próprio — nunca o
     contrato-semente VN-CT-9CC98299 (o do Imóvel 4, Paulo Essencial ↔ Ana Souza), que fica intocado.
  A trava corre a semente REAL (semear) com o banco falso da semente e a rotina REAL de criarContrato (personas).
  Roda: node --test tests/teste/ordem-z064-z067-semente.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { IMOVEIS_DA_SEMENTE, PROPRIETARIO2, ZEUS_MORADOR } from "../../scripts/teste/elenco.mjs";
import { semear } from "../../scripts/teste/semear.mjs";
import { criarContrato } from "../../scripts/lab/personas.mjs";
import { normalizarNegociacao } from "../../src/lib/anuncio/negociacao.ts";

const Z064 = "[semente] Imóvel 6 — Proprietário 2 (negociável, Z-064)";
const Z067 = "[semente] Imóvel 7 — Proprietário 2 (estadia do Zeus, Z-067)";
const IMOVEL4 = "[semente] Imóvel 4 — Paulo Essencial (entrada futura)";
const EXCECOES = JSON.parse(readFileSync("scripts/teste/excecoes-de-dominio.json", "utf8"));

test("Z-064: o anúncio dedicado é do proprietario2, publicado, sem contrato, negociável só no valor mensal e sem valor mínimo", () => {
  const im = IMOVEIS_DA_SEMENTE.find((i) => i.titulo === Z064);
  assert.ok(im, Z064);
  assert.equal(im.dono, PROPRIETARIO2);
  assert.equal(im.contratoCom, undefined, "sem contrato: a conta do Zeus candidata-se e negoceia");
  const n = normalizarNegociacao(im.campos?.negociacao);
  assert.equal(n.aceita, true);
  // Resposta do Gerente: o único item negociável é o valor mensal (meses e data de entrada são termos da proposta, no
  // fluxo que já existe); sem valor mínimo de negociação (nenhum limite gravado).
  assert.deepEqual(n.itens, ["valor_mensal"]);
  assert.deepEqual(n.descontos, []);
  assert.equal("limites" in (im.campos ?? {}), false);
  assert.deepEqual(n, im.campos?.negociacao, "o valor gravado já é o normalizado pela regra do produto");
  assert.notEqual(im.campos?.status, "draft");
});

test("Z-067: a estadia é do Zeus com o proprietario2, num imóvel só dela, e nasce assinada", () => {
  const im = IMOVEIS_DA_SEMENTE.find((i) => i.titulo === Z067);
  assert.ok(im, Z067);
  assert.equal(im.dono, PROPRIETARIO2);
  assert.equal(im.contratoCom, ZEUS_MORADOR);
  assert.equal(im.assinado, true);
  const im4 = IMOVEIS_DA_SEMENTE.find((i) => i.titulo === IMOVEL4);
  assert.ok(im4 && im4.assinado === undefined, "o Imóvel 4 (o do VN-CT-9CC98299) não muda");
});

/** O banco falso mínimo da semente: regista as chamadas de contrato. */
function portoFalso() {
  const imoveis: { id: string; title: string }[] = [];
  const contratos: { id: string; property_id: string; opcoes: Record<string, unknown> }[] = [];
  const escritas: string[] = [];
  const perfis = new Map<string, Record<string, unknown>>();
  let n = 0;
  const porto = {
    listarContas: async () => [],
    criarConta: async (p: { email: string }) => `u-${p.email}`,
    atualizarConta: async () => undefined,
    gravarPerfil: async (id: string, m: Record<string, unknown>) => void perfis.set(id, { ...perfis.get(id), ...m }),
    lerPerfis: async (emails: string[]) => [...perfis.values()].filter((p) => emails.includes(String(p.email))),
    contarQaEntradas: async () => 0,
    temTotp: async () => true,
    inscreverTotp: async () => undefined,
    garantirCaixa: async () => undefined,
    acharImovel: async (t: string) => imoveis.find((i) => i.title === t)?.id ?? null,
    criarImovel: async (_dono: string, titulo: string) => {
      const id = `p${n++}`;
      imoveis.push({ id, title: titulo });
      return id;
    },
    garantirDocumentoAprovado: async (pid: string) => (escritas.push(`documento ${pid}`), true),
    acharContrato: async (pid: string) => contratos.find((c) => c.property_id === pid)?.id ?? null,
    criarContrato: async (pid: string, _t: string, opcoes: Record<string, unknown>) => {
      const id = `c${n++}`;
      contratos.push({ id, property_id: pid, opcoes });
      return id;
    },
    renovarContrato: async (id: string) => (escritas.push(`renovar ${id}`), true),
  };
  return { porto, imoveis, contratos, escritas };
}

test("a semente cria o contrato do Imóvel 7 assinado, aprova o documento dos dois imóveis novos e nunca renova o assinado", async () => {
  const b = portoFalso();
  const ok = await semear({ porto: b.porto, senha: "uma-senha-de-teste-com-16+", excecoes: EXCECOES, log: () => undefined }).catch((e) => e);
  assert.ok(!(ok instanceof Error), String(ok));
  const pid = (t: string) => b.imoveis.find((i) => i.title === t)!.id;
  const c7 = b.contratos.find((c) => c.property_id === pid(Z067))!;
  assert.equal(c7.opcoes.assinado, true);
  assert.ok(!b.contratos.some((c) => c.property_id === pid(Z064)), "o anúncio negociável fica sem contrato");
  assert.ok(b.escritas.includes(`documento ${pid(Z064)}`) && b.escritas.includes(`documento ${pid(Z067)}`));
  const c4 = b.contratos.find((c) => c.property_id === pid(IMOVEL4))!;
  assert.notEqual(c4.opcoes.assinado, true, "o contrato do Imóvel 4 continua a nascer por assinar");
  // A segunda corrida: o assinado não é renovado (as datas de uma estadia assinada não mudam).
  b.escritas.length = 0;
  await semear({ porto: b.porto, senha: "uma-senha-de-teste-com-16+", excecoes: EXCECOES, log: () => undefined });
  assert.ok(!b.escritas.includes(`renovar ${c7.id}`));
  assert.ok(b.escritas.includes(`renovar ${c4.id}`), "o do Imóvel 4 segue a regra de sempre");
});

test("criarContrato (personas): com assinado, as duas assinaturas vão no próprio insert; sem ele, nenhuma", async () => {
  const linhas: Record<string, unknown>[] = [];
  const admin = {
    from: (t: string) => ({
      insert: (linha: Record<string, unknown>) => {
        if (t === "contrato_blocos") return Promise.resolve({ error: null });
        linhas.push(linha);
        return { select: () => ({ single: async () => ({ data: { id: "c1" }, error: null }) }) };
      },
    }),
  };
  await criarContrato(admin, "p1", "t1", { inicioEmDias: 10 });
  await criarContrato(admin, "p1", "t1", { inicioEmDias: 10, assinado: true });
  assert.equal(linhas[0].assinado_proprietario_em, undefined);
  assert.equal(linhas[0].assinado_inquilino_em, undefined);
  assert.equal(typeof linhas[1].assinado_proprietario_em, "string");
  assert.equal(linhas[1].assinado_proprietario_em, linhas[1].assinado_inquilino_em);
});
