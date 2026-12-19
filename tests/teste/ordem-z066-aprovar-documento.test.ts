/*
  Z-066 (Gerente): aprovar NA BASE DE TESTE um só documento — o registo 018f02bc-7670-40a5-a719-b511ea07283f, do imóvel
  739c8f39-e4f2-4776-9c88-f0a935e5f34c —, pela conta equipe.decide@teste.vivanomads.test. Aprovar, nunca recusar; nada em
  produção. scripts/teste/aprovar-documento.mjs grava o mesmo que moderarDocumento grava (montarDecisaoDocumento, com o
  revisor = a equipe, e a linha no moderacao_log), com as mesmas travas: o ficheiro presente, o CPF/CNPJ válido do dono,
  ninguém aprova o próprio documento. Idempotente: o já aprovado não se toca; o recusado também não.
  Roda: node --test tests/teste/ordem-z066-aprovar-documento.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { ALVO_DOCUMENTO, APROVADOR, aprovarDocumentoDeTeste, planoDaAprovacao, travaDaAprovacao } from "../../scripts/teste/aprovar-documento.mjs";

const ENV_OK = {
  TESTE_SUPABASE_URL: "https://sslopjrgkqbpekvniakl.supabase.co",
  PRODUCAO_SUPABASE_HOST: "esezeutgtycekfosxplk.supabase.co",
  TESTE_SUPABASE_SERVICE_ROLE_KEY: "chave-falsa",
  TESTE_SENHA: "uma-senha-de-teste-com-16+",
};
const QUAL = "018f02bc-7670-40a5-a719-b511ea07283f";
const IMOVEL = "739c8f39-e4f2-4776-9c88-f0a935e5f34c";
const DONO = "dono-1";
const EQUIPE = "equipe-1";
const AGORA = new Date("2026-12-13T22:00:00Z");
const CPF_VALIDO = "52998224725";
const linha = (o: Record<string, unknown> = {}) => ({ id: QUAL, property_id: IMOVEL, owner_id: DONO, document_status: "pending", document_path: "dono-1/doc.pdf", ...o });
const perfil = (cpf: string | null = CPF_VALIDO) => ({ person_type: "pf", cpf, cnpj: null, company_name: null, cpf_representante: null });

test("o alvo é só aquele registo, daquele imóvel, e o aprovador é a equipe.decide", () => {
  assert.deepEqual(ALVO_DOCUMENTO, { qualId: QUAL, propertyId: IMOVEL });
  assert.equal(APROVADOR, "equipe.decide@teste.vivanomads.test");
});

test("a trava: só a base de teste, nunca a de produção, e com a chave de serviço", () => {
  assert.deepEqual(travaDaAprovacao(ENV_OK), []);
  assert.ok(travaDaAprovacao({ ...ENV_OK, TESTE_SUPABASE_URL: "https://esezeutgtycekfosxplk.supabase.co" }).some((e) => /produção/.test(e)));
  assert.ok(travaDaAprovacao({ ...ENV_OK, PRODUCAO_SUPABASE_HOST: "" }).length > 0);
  assert.ok(travaDaAprovacao({ ...ENV_OK, TESTE_SUPABASE_SERVICE_ROLE_KEY: "" }).some((e) => /SERVICE_ROLE/.test(e)));
});

test("pendente, com ficheiro e CPF válido: aprova com a decisão de moderarDocumento (revisor = a equipe)", () => {
  assert.deepEqual(planoDaAprovacao({ linha: linha(), aprovadorId: EQUIPE, perfilDono: perfil(), agora: AGORA }), {
    acao: "aprovar",
    decisao: { document_status: "approved", document_review_reason: null, document_reviewed_at: AGORA.toISOString(), document_reviewed_by: EQUIPE },
  });
});

test("já aprovado: nada a fazer (idempotente)", () => {
  assert.deepEqual(planoDaAprovacao({ linha: linha({ document_status: "approved" }), aprovadorId: EQUIPE, perfilDono: perfil(), agora: AGORA }), { acao: "nada" });
});

test("as recusas: outro registo, outro imóvel, sem a linha, recusado, sem ficheiro, sem aprovador, o próprio documento, sem CPF válido", () => {
  type Entrada = { linha: Record<string, unknown> | null; aprovadorId: string | null; perfilDono: ReturnType<typeof perfil>; agora: Date };
  const erro = (o: Entrada) => {
    const p = planoDaAprovacao(o as never) as { acao: string };
    assert.equal(p.acao, "erro", JSON.stringify(o));
    return p;
  };
  const base = { linha: linha(), aprovadorId: EQUIPE, perfilDono: perfil(), agora: AGORA };
  erro({ ...base, linha: linha({ id: "outro" }) });
  erro({ ...base, linha: linha({ property_id: "outro" }) });
  erro({ ...base, linha: null });
  erro({ ...base, linha: linha({ document_status: "rejected" }) });
  erro({ ...base, linha: linha({ document_path: null }) });
  erro({ ...base, aprovadorId: null });
  erro({ ...base, aprovadorId: DONO });
  erro({ ...base, perfilDono: perfil(null) });
  erro({ ...base, perfilDono: perfil("11111111111") });
});

function portoFalso(o: { linha?: ReturnType<typeof linha> | null; aprovador?: { id: string; role: string } | null; cpf?: string | null } = {}) {
  const feitos: { atualizar: unknown[]; log: unknown[] } = { atualizar: [], log: [] };
  const porto = {
    async lerLinha(id: string) {
      assert.equal(id, QUAL);
      return o.linha === undefined ? linha() : o.linha;
    },
    async acharAprovador(email: string) {
      assert.equal(email, APROVADOR);
      return o.aprovador === undefined ? { id: EQUIPE, role: "admin" } : o.aprovador;
    },
    async lerPerfilDono(id: string) {
      assert.equal(id, DONO);
      return perfil(o.cpf === undefined ? CPF_VALIDO : o.cpf);
    },
    async aprovar(id: string, decisao: unknown) {
      feitos.atualizar.push({ id, decisao });
      return 1;
    },
    async registarModeracao(r: unknown) {
      feitos.log.push(r);
    },
  };
  return { porto, feitos };
}

test("aprovarDocumentoDeTeste: aprova só o registo alvo (pendente → aprovado) e regista a moderação em nome da equipe", async () => {
  const { porto, feitos } = portoFalso();
  const r = await aprovarDocumentoDeTeste(porto, AGORA);
  assert.equal(r, "aprovado");
  assert.equal(feitos.atualizar.length, 1);
  assert.deepEqual(feitos.atualizar[0], {
    id: QUAL,
    decisao: { document_status: "approved", document_review_reason: null, document_reviewed_at: AGORA.toISOString(), document_reviewed_by: EQUIPE },
  });
  assert.deepEqual(feitos.log, [{ admin_id: EQUIPE, acao: "aprovar_documento", alvo_tipo: "qualificacao", alvo_id: QUAL, motivo: null }]);
});

test("aprovarDocumentoDeTeste: já aprovado não escreve nada; a equipe sem papel de admin é recusada; o CPF inválido também", async () => {
  {
    const { porto, feitos } = portoFalso({ linha: linha({ document_status: "approved" }) });
    assert.equal(await aprovarDocumentoDeTeste(porto, AGORA), "ja-aprovado");
    assert.deepEqual(feitos, { atualizar: [], log: [] });
  }
  {
    const { porto, feitos } = portoFalso({ aprovador: { id: EQUIPE, role: "owner" } });
    await assert.rejects(aprovarDocumentoDeTeste(porto, AGORA), /admin/);
    assert.deepEqual(feitos, { atualizar: [], log: [] });
  }
  {
    const { porto, feitos } = portoFalso({ cpf: null });
    await assert.rejects(aprovarDocumentoDeTeste(porto, AGORA), /CPF/);
    assert.deepEqual(feitos, { atualizar: [], log: [] });
  }
});

test("o script nunca recusa: não há 'rejected' que se escreva, e o update é só pelo id do alvo e com o estado pendente", () => {
  const fonte = readFileSync(new URL("../../scripts/teste/aprovar-documento.mjs", import.meta.url), "utf8");
  assert.match(fonte, /montarDecisaoDocumento\(true,/);
  assert.doesNotMatch(fonte, /montarDecisaoDocumento\(false/);
  assert.match(fonte, /\.eq\("id", id\)\s*\.eq\("document_status", "pending"\)/);
});

test("o workflow: o passo corre só quando pedido (aprovar_documento_z066) e, então, só ele com a semente de fora", () => {
  const wf = readFileSync(new URL("../../.github/workflows/semear-teste.yml", import.meta.url), "utf8");
  assert.match(wf, /aprovar_documento_z066:\s*\n\s*description:[^\n]*\n\s*type: boolean\s*\n\s*default: false/);
  const passo = wf.slice(wf.indexOf("- name: Aprovar o documento de teste da Z-066"));
  assert.match(passo, /if: \$\{\{ inputs\.aprovar_documento_z066 \}\}/);
  assert.match(passo, /run: node scripts\/teste\/aprovar-documento\.mjs/);
  assert.match(passo, /PRODUCAO_SUPABASE_HOST: \$\{\{ vars\.PRODUCAO_SUPABASE_HOST \}\}/);
  for (const nome of ["O Auth do projeto de testes", "A semente", "O segredo do TOTP da equipe", "Instalar o Chromium do Playwright", "Assinar a estadia da Z-067"]) {
    const i = wf.indexOf(`- name: ${nome}`);
    assert.ok(i >= 0, nome);
    // ASSERÇÃO ALTERADA (junção Pista 3 com o T-DOC, 14/12): antes "!inputs.aprovar_documento_z066"; a semente fica de
    // fora também com documento_pendente_t9.
    // ASSERÇÃO ALTERADA (repor o papel do proprietário, 15/12): mais um modo só-à-mão, repor_papel_proprietario; a semente fica de fora também com ele.
    // A janela passa de 200 para 260 caracteres: o nome do passo do Auth mais o if mais longo não cabiam nos 200.
    // ASSERÇÃO ALTERADA (estadia curta da prova da saída, 17/12): mais dois modos só-à-mão (semente_estadia_curta e
    // limpar_estadia_curta); o if cresce e a janela passa de 260 para 320 caracteres.
    // ASSERÇÃO ALTERADA (a tabela F0–F5 da saída, 17/12): mais um modo só-à-mão (exercicio_saida); a janela passa a 350.
    // ASSERÇÃO ALTERADA (a conta só de morador, §80, 18/12): mais um modo só-à-mão (semente_so_morador); a janela passa a 380.
    assert.match(wf.slice(i, i + 380), /if: \$\{\{ !inputs\.aprovar_documento_z066 && !inputs\.documento_pendente_t9 && !inputs\.repor_papel_proprietario && !inputs\.semente_estadia_curta && !inputs\.limpar_estadia_curta && !inputs\.exercicio_saida && !inputs\.semente_so_morador \}\}/, nome);
  }
});
