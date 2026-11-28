/*
  E1248 PR 2, peça B — o bloqueio do anúncio novo pela devolução da caução em atraso é do DONO (ESPEC-E1248 v13, secções
  5.3 e 9-B; ORDEM-DUET 1375). Antes, a leitura das pendências não filtrava ninguém: com o cliente de serviço, qualquer
  pendência de qualquer dono travava toda a gente; com a sessão, o morador via a linha do contrato dele e ficava travado.
  Agora o filtro é pelo dono, por TODOS os contratos dos imóveis dele — não pelos imóveis listados (B8).
  Corre a leitura REAL (fatosDosImoveis) sobre o banco falso, nos dois acessos: o cliente de serviço (vê todas as linhas) e a
  sessão (vê só as linhas das partes, como a RLS da 0310).
  Casos B1 a B8.
  Roda: node --test src/lib/anuncio/e1248-bloqueio-do-dono.test.ts
*/
process.env.NEXT_PUBLIC_CAUCAO_PRAZOS_ATIVA = "on";
import { register } from "node:module";
import { readFileSync } from "node:fs";
import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";

register("../data/e1248-harness/loader.mjs", import.meta.url);
const { criarBanco } = await import("../testes/banco-falso.ts");
const { fatosDosImoveis } = await import("./prontidao-servidor.ts");
const { prontidaoAnuncio } = await import("./prontidao.ts");
const { ROTULO_CAUCAO_PENDENTE } = await import("../caucao/prazos.ts");

type Linha = Record<string, unknown>;
const DONO = "d0d0d0d0-0000-4000-8000-000000000001";
const MORADOR = "a0a0a0a0-0000-4000-8000-000000000002";
const OUTRO = "d0d0d0d0-0000-4000-8000-000000000003";
const GESTOR = "e0e0e0e0-0000-4000-8000-000000000004";
const C1 = "c0c0c0c0-0000-4000-8000-0000000000c1";
const C2 = "c0c0c0c0-0000-4000-8000-0000000000c2";
const imovel = (id: string, owner: string, status: string): Linha => ({ id, owner_id: owner, status, title: id, city: "Cidade", manager_id: owner === DONO ? GESTOR : null });

let tudo: Record<string, Linha[]>;
beforeEach(() => {
  tudo = {
    properties: [imovel("X", DONO, "active"), imovel("Y", DONO, "draft"), imovel("Z", MORADOR, "draft"), imovel("W", OUTRO, "draft"), imovel("V", GESTOR, "draft"), imovel("U", OUTRO, "active")],
    // C1: o contrato do imóvel X do dono, com o morador; C2: um contrato do OUTRO dono, sem pendência.
    contratos: [
      { id: C1, property_id: "X", tenant_id: MORADOR, status: "concluido" },
      { id: C2, property_id: "U", tenant_id: MORADOR, status: "concluido" },
    ],
    caucao_prazos: [
      { contrato_id: C1, saida_em: "2026-10-15", pendencia_em: "2026-11-15T03:00:00.000Z", devolvida_em: null },
      { contrato_id: C2, saida_em: "2026-10-15", pendencia_em: null, devolvida_em: null },
    ],
  };
});
/** O cliente de serviço: lê tudo. */
const servico = () => criarBanco(structuredClone(tudo)).admin;
/** A sessão de `uid`: como a RLS da 0310, as linhas de prazos só das partes do contrato (dono do imóvel ou morador). */
const sessao = (uid: string) => {
  const t = structuredClone(tudo);
  const parte = (cid: unknown) => {
    const c = t.contratos.find((x) => x.id === cid);
    const p = c && t.properties.find((x) => x.id === c.property_id);
    return !!c && (c.tenant_id === uid || p?.owner_id === uid);
  };
  t.caucao_prazos = t.caucao_prazos.filter((l) => parte(l.contrato_id));
  t.contratos = t.contratos.filter((c) => parte(c.id));
  return criarBanco(t).admin;
};
/** A sessão da equipe: lê tudo, como o serviço. */
const equipe = servico;
const item = async (cliente: unknown, owner: string, id: string) => {
  const f = (await fatosDosImoveis(cliente, owner, [id])).get(id);
  assert.ok(f, `${id} lido`);
  return { marcado: f.caucaoDevolucaoPendente === true, ...prontidaoAnuncio(f) };
};

test("B1 e B8. o dono tem pendência num contrato do imóvel X e pede só a prontidão do imóvel Y: o Y mostra o item e não publica", async () => {
  for (const [nome, cliente] of [["serviço", servico()], ["sessão", sessao(DONO)]] as const) {
    const r = await item(cliente, DONO, "Y");
    assert.equal(r.marcado, true, nome);
    assert.ok(r.faltam.some((t) => t.startsWith(ROTULO_CAUCAO_PENDENTE)), nome);
    assert.equal(r.obrigatorios.find((o) => o.key === "caucao_pendente")?.ok, false, nome);
  }
});

test("B2. o morador desse contrato, com um rascunho seu: sem item (nos dois acessos)", async () => {
  for (const [nome, cliente] of [["serviço", servico()], ["sessão", sessao(MORADOR)]] as const) assert.equal((await item(cliente, MORADOR, "Z")).marcado, false, nome);
});

test("B3. outro dono, sem pendência: sem item, nos dois acessos", async () => {
  for (const [nome, cliente] of [["serviço", servico()], ["sessão", sessao(OUTRO)]] as const) assert.equal((await item(cliente, OUTRO, "W")).marcado, false, nome);
});

test("B4. o responsável local do imóvel, ou alguém da equipe, com um rascunho seu: sem item", async () => {
  for (const [nome, cliente] of [["serviço", servico()], ["sessão do responsável", sessao(GESTOR)], ["equipe", equipe()]] as const) assert.equal((await item(cliente, GESTOR, "V")).marcado, false, nome);
});

test("B5. a pendência do dono fica devolvida: o item sai", async () => {
  tudo.caucao_prazos[0].devolvida_em = "2026-11-20T10:00:00.000Z";
  for (const [nome, cliente] of [["serviço", servico()], ["sessão", sessao(DONO)]] as const) {
    const r = await item(cliente, DONO, "Y");
    assert.equal(r.marcado, false, nome);
    assert.ok(!r.faltam.some((t) => t.startsWith(ROTULO_CAUCAO_PENDENTE)), nome);
  }
});

test("B6. o anúncio já publicado do dono com pendência segue no ar, como hoje", async () => {
  assert.equal((await item(servico(), DONO, "X")).marcado, false);
});

test("B7. a chave desligada: nada é lido (a leitura fica atrás da chave)", () => {
  const s = readFileSync(new URL("./prontidao-servidor.ts", import.meta.url), "utf8");
  assert.match(s, /if \(CAUCAO_PRAZOS_ATIVA\) caucaoPendente = await donoComCaucaoPendente\(cliente, ownerId\);/);
  assert.equal((s.match(/from\("caucao_prazos"\)/g) ?? []).length, 1, "um leitor só, dentro da função do dono");
});
