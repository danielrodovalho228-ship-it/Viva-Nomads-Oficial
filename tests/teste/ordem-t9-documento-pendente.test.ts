/*
  T-DOC (Gerente, 14/12): a perna dos portões do t9-documentos (o checklist habilita o Aprovar; o motivo habilita a
  Recusa) não corre porque a base de TESTE não tem nenhum documento pendente. scripts/teste/documento-pendente.mjs deixa
  UM documento pendente, exercível: do dono do elenco com CPF válido (paulo.essencial, senão o cartão nasce com
  aprovar-bloqueado), SEM imóvel (não mexe na faixa nem nas pendências de nenhum imóvel), sem ficheiro, marcado pela
  semente. Idempotente: com um pendente sem imóvel do mesmo dono, nada escreve; nunca actualiza nem apaga.
  O T-DOC não grava decisão, por isso o pendente fica para as corridas seguintes.
  Roda: node --test tests/teste/ordem-t9-documento-pendente.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { DONO_DO_PENDENTE, MARCA_DA_SEMENTE, garantirDocumentoPendente, planoDoPendente, travaDoPendente } from "../../scripts/teste/documento-pendente.mjs";

const ENV_OK = {
  TESTE_SUPABASE_URL: "https://sslopjrgkqbpekvniakl.supabase.co",
  PRODUCAO_SUPABASE_HOST: "esezeutgtycekfosxplk.supabase.co",
  TESTE_SUPABASE_SERVICE_ROLE_KEY: "chave-falsa",
  TESTE_SENHA: "uma-senha-de-teste-com-16+",
};
const AGORA = new Date("2026-12-14T03:00:00Z");
const CPF_VALIDO = "52998224725";
const dono = (o: Record<string, unknown> = {}) => ({ id: "dono-1", role: "owner", person_type: "pf", cpf: CPF_VALIDO, cnpj: null, company_name: null, cpf_representante: null, ...o });

test("o dono é o paulo.essencial do elenco, e a marca da semente vai no formulário", () => {
  assert.equal(DONO_DO_PENDENTE, "paulo.essencial@teste.vivanomads.test");
  assert.deepEqual(MARCA_DA_SEMENTE, { semente: "t9-portoes-documento" });
});

test("P1 sem pendente: insere UM, pendente, sem imóvel, sem ficheiro, sem conferência, com a marca", () => {
  const p = planoDoPendente({ dono: dono(), pendentes: [], agora: AGORA });
  assert.equal(p.acao, "inserir");
  assert.deepEqual(p.linha, {
    owner_id: "dono-1",
    property_id: null,
    document_status: "pending",
    document_path: null,
    document_uploaded_at: AGORA.toISOString(),
    conferencia: null,
    conferido_por: null,
    revisao_ate: null,
    formulario: MARCA_DA_SEMENTE,
  });
});

test("P2 idempotente: com um pendente sem imóvel do dono, nada", () => {
  assert.deepEqual(planoDoPendente({ dono: dono(), pendentes: [{ id: "q1" }], agora: AGORA }), { acao: "nada" });
});

test("P3 recusas: sem o dono, dono que não é proprietário, dono sem CPF válido (o cartão nasceria bloqueado)", () => {
  assert.equal(planoDoPendente({ dono: null, pendentes: [], agora: AGORA }).acao, "erro");
  assert.match(String(planoDoPendente({ dono: dono({ role: "admin" }), pendentes: [], agora: AGORA }).motivo), /proprietário/);
  const semCpf = planoDoPendente({ dono: dono({ cpf: null }), pendentes: [], agora: AGORA });
  assert.equal(semCpf.acao, "erro");
  assert.match(String(semCpf.motivo), /CPF/);
  assert.equal(planoDoPendente({ dono: dono({ cpf: "11111111111" }), pendentes: [], agora: AGORA }).acao, "erro", "CPF inválido também");
});

function portoFalso(o: { dono?: ReturnType<typeof dono> | null; pendentes?: { id: string }[]; inseridoId?: string | null } = {}) {
  const chamadas: string[] = [];
  const inseridas: Record<string, unknown>[] = [];
  return {
    chamadas,
    inseridas,
    porto: {
      async acharDono(email: string) {
        chamadas.push(`dono ${email}`);
        return o.dono === undefined ? dono() : o.dono;
      },
      async lerPendentesSemImovel(ownerId: string) {
        chamadas.push(`pendentes ${ownerId}`);
        return o.pendentes ?? [];
      },
      async inserir(linha: Record<string, unknown>) {
        chamadas.push("inserir");
        inseridas.push(linha);
        return o.inseridoId === undefined ? "q-novo" : o.inseridoId;
      },
    },
  };
}

test("G1 sem pendente: procura o dono pelo e-mail do elenco, lê os pendentes dele e insere um", async () => {
  const f = portoFalso();
  assert.equal(await garantirDocumentoPendente(f.porto, AGORA), "criado");
  assert.deepEqual(f.chamadas, [`dono ${DONO_DO_PENDENTE}`, "pendentes dono-1", "inserir"]);
  assert.equal(f.inseridas.length, 1);
  assert.equal(f.inseridas[0].document_status, "pending");
});

test("G2 já há pendente: não insere", async () => {
  const f = portoFalso({ pendentes: [{ id: "q1" }] });
  assert.equal(await garantirDocumentoPendente(f.porto, AGORA), "ja-existe");
  assert.ok(!f.chamadas.includes("inserir"));
});

test("G3 recusa lança com o motivo e não escreve; a inserção sem id lança", async () => {
  const f = portoFalso({ dono: dono({ cpf: null }) });
  await assert.rejects(garantirDocumentoPendente(f.porto, AGORA), /CPF/);
  assert.ok(!f.chamadas.includes("inserir"));
  await assert.rejects(garantirDocumentoPendente(portoFalso({ inseridoId: null }).porto, AGORA), /inserção/);
});

test("a trava: só a base de testes (nunca a de produção) e com a chave de serviço", () => {
  assert.deepEqual(travaDoPendente(ENV_OK), []);
  assert.ok(travaDoPendente({ ...ENV_OK, TESTE_SUPABASE_SERVICE_ROLE_KEY: "" }).some((e: string) => /SERVICE_ROLE/.test(e)));
  assert.ok(travaDoPendente({ ...ENV_OK, TESTE_SUPABASE_URL: "https://esezeutgtycekfosxplk.supabase.co" }).length > 0, "o banco de produção é recusado");
});

test("o porto real: lê só pendentes SEM imóvel do dono e só insere (nunca update nem delete)", () => {
  const src = readFileSync("scripts/teste/documento-pendente.mjs", "utf8");
  assert.match(src, /\.eq\("owner_id", ownerId\)\.is\("property_id", null\)\.eq\("document_status", "pending"\)/);
  assert.doesNotMatch(src, /\.update\(|\.delete\(|\.upsert\(/);
});

const yaml = createRequire(import.meta.url)("js-yaml") as { load: (s: string) => unknown };
type Passo = { name?: string; if?: string; run?: string; env?: Record<string, string> };
type Fluxo = { on: { workflow_dispatch: { inputs: Record<string, { type?: string; default?: unknown }> } }; jobs: Record<string, { steps: Passo[] }> };

test("o workflow: o input documento_pendente_t9 (falso por omissão) corre SÓ este passo e não semeia", () => {
  const wf = yaml.load(readFileSync(".github/workflows/semear-teste.yml", "utf8")) as Fluxo;
  const input = wf.on.workflow_dispatch.inputs.documento_pendente_t9;
  assert.equal(input.type, "boolean");
  assert.equal(input.default, false);
  const passos = wf.jobs.semear.steps.filter((s) => s.name);
  const passo = passos.find((s) => s.run === "node scripts/teste/documento-pendente.mjs")!;
  assert.equal(passo.if, "${{ inputs.documento_pendente_t9 }}");
  assert.deepEqual(Object.keys(passo.env ?? {}).sort(), ["PRODUCAO_SUPABASE_HOST", "TESTE_SENHA", "TESTE_SUPABASE_SERVICE_ROLE_KEY", "TESTE_SUPABASE_URL"]);
  // ASSERÇÃO ALTERADA (junção Pista 3 com a Z-066, 14/12): antes todos os outros passos eram "!inputs.documento_pendente_t9".
  // Agora a semente corre só sem nenhum dos dois modos, e o passo da Z-066 só com o seu input — nunca com este.
  const z066 = passos.find((s) => s.run === "node scripts/teste/aprovar-documento.mjs")!;
  assert.equal(z066.if, "${{ inputs.aprovar_documento_z066 }}");
  // ASSERÇÃO ALTERADA (repor o papel do proprietário, 15/12): mais um modo só-à-mão, repor_papel_proprietario; a semente fica de fora também com ele.
  const papel = passos.find((s) => s.run === "node scripts/teste/repor-papel-proprietario.mjs")!;
  assert.equal(papel.if, "${{ inputs.repor_papel_proprietario }}");
  // ASSERÇÃO ALTERADA (estadia curta da prova da saída, 17/12): mais dois modos só-à-mão, semente_estadia_curta e
  // limpar_estadia_curta, cada um com o seu passo; a semente geral fica de fora também com eles.
  const curta = passos.find((s) => s.run === "node scripts/teste/semente-estadia-curta.mjs")!;
  assert.equal(curta.if, "${{ inputs.semente_estadia_curta }}");
  const limpar = passos.find((s) => s.run === "node scripts/teste/limpar-estadia-curta.mjs")!;
  assert.equal(limpar.if, "${{ inputs.limpar_estadia_curta }}");
  // ASSERÇÃO ALTERADA (a tabela F0–F5 da saída, 17/12): mais um modo só-à-mão, exercicio_saida, com dois passos (o
  // Chromium e o exercício) e o artefacto das capturas; a semente geral fica de fora também com ele.
  const exercicio = passos.filter((s) => s.if === "${{ inputs.exercicio_saida }}" || s.if === "${{ always() && inputs.exercicio_saida }}");
  assert.equal(exercicio.length, 3);
  // ASSERÇÃO ALTERADA (a conta só de morador, §80, 18/12): mais um modo só-à-mão, semente_so_morador, com o seu passo; a
  // semente geral fica de fora também com ele.
  const soMorador = passos.find((s) => s.run === "node scripts/teste/semente-so-morador.mjs")!;
  assert.equal(soMorador.if, "${{ inputs.semente_so_morador }}");
  for (const s of passos.filter((x) => x !== passo && x !== z066 && x !== papel && x !== curta && x !== limpar && x !== soMorador && !exercicio.includes(x)))
    assert.equal(s.if, "${{ !inputs.aprovar_documento_z066 && !inputs.documento_pendente_t9 && !inputs.repor_papel_proprietario && !inputs.semente_estadia_curta && !inputs.limpar_estadia_curta && !inputs.exercicio_saida && !inputs.semente_so_morador }}", `${s.name} fica de fora`);
});
