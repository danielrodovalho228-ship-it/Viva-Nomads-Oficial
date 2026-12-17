/*
  A corrida da tabela F0–F5 (ordem do coordenador, 17/12): o exercício da saída na estadia curta semeada, no site de
  TESTE, pelas portas do produto (as telas, com as contas de teste), com capturas a 390 e 1280 de cada tela.
  scripts/teste/exercicio-saida.mjs corre as fases pela ordem e PARA na primeira que não fecha, dizendo onde e porquê;
  só a fase da limpeza (F3) não trava as seguintes (não depende delas nem elas dela).
  Roda: node --test tests/teste/ordem-exercicio-saida.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { FASES, alvoDoExercicio, correrFases, nomeDaCaptura, senhaDoMorador, tabelaDasFases, travaDoExercicio } from "../../scripts/teste/exercicio-saida.mjs";
import { DONO, MARCA, MORADOR } from "../../scripts/teste/semente-estadia-curta.mjs";

const ENV_OK = {
  TESTE_SUPABASE_URL: "https://sslopjrgkqbpekvniakl.supabase.co",
  PRODUCAO_SUPABASE_HOST: "esezeutgtycekfosxplk.supabase.co",
  TESTE_SUPABASE_SERVICE_ROLE_KEY: "chave-falsa",
  TESTE_SENHA: "uma-senha-de-teste-com-16+",
};

test("X1 as fases da tabela, pela ordem do coordenador", () => {
  assert.deepEqual(FASES.map((f) => f.id), ["F0", "F1", "F2", "F3", "F4", "F5"]);
  assert.match(FASES[1].nome, /vistoria de saída/i);
  assert.match(FASES[2].nome, /confere ou contesta/i);
  assert.match(FASES[3].nome, /limpeza/i);
  assert.match(FASES[4].nome, /acerto/i);
  assert.match(FASES[5].nome, /fecho/i);
  // Só a limpeza não trava as seguintes.
  assert.deepEqual(FASES.filter((f) => f.naoTrava).map((f) => f.id), ["F3"]);
});

test("X2 a trava: a da semente (só o banco de testes, nunca produção) e a chave de serviço", () => {
  assert.deepEqual(travaDoExercicio(ENV_OK), []);
  assert.ok(travaDoExercicio({ ...ENV_OK, TESTE_SUPABASE_URL: "https://esezeutgtycekfosxplk.supabase.co" }).some((e) => /produção/.test(e)));
  assert.ok(travaDoExercicio({ ...ENV_OK, TESTE_SUPABASE_SERVICE_ROLE_KEY: "" }).some((e) => /SERVICE_ROLE/.test(e)));
});

test("X3 a senha do morador: a do segredo das prévias só se o e-mail for o da inquilino1; senão a do elenco", () => {
  assert.equal(senhaDoMorador({ ...ENV_OK, TESTES_INQUILINO_EMAIL: " Inquilino1@VivaNomads.com.br ", TESTES_INQUILINO_SENHA: "s-previa" }), "s-previa");
  assert.equal(senhaDoMorador({ ...ENV_OK, TESTES_INQUILINO_EMAIL: "outra@exemplo.com", TESTES_INQUILINO_SENHA: "s-previa" }), ENV_OK.TESTE_SENHA);
  assert.equal(senhaDoMorador({ ...ENV_OK, TESTES_INQUILINO_EMAIL: MORADOR, TESTES_INQUILINO_SENHA: "" }), ENV_OK.TESTE_SENHA);
});

test("X4 o alvo: só a estadia marcada do proprietario2, com um contrato só da inquilino1", () => {
  const dono = { id: "d-1", email: DONO };
  const morador = { id: "m-1", email: MORADOR };
  const imovel = { id: "p-1", owner_id: "d-1", title: MARCA };
  assert.deepEqual(alvoDoExercicio({ dono, morador, imoveis: [imovel], contratos: [{ id: "c-1", tenant_id: "m-1", status: "ativo" }] }), { imovelId: "p-1", contratoId: "c-1", status: "ativo" });
  assert.throws(() => alvoDoExercicio({ dono, morador, imoveis: [], contratos: [] }), /semente/);
  assert.throws(() => alvoDoExercicio({ dono, morador, imoveis: [imovel, { ...imovel, id: "p-2" }], contratos: [] }), /mais de um/);
  assert.throws(() => alvoDoExercicio({ dono, morador, imoveis: [{ ...imovel, owner_id: "x" }], contratos: [] }), /proprietario2/);
  assert.throws(() => alvoDoExercicio({ dono, morador, imoveis: [{ ...imovel, title: "outro" }], contratos: [] }), /marca exacta/);
  assert.throws(() => alvoDoExercicio({ dono, morador, imoveis: [imovel], contratos: [{ id: "c-1", tenant_id: "z", status: "ativo" }] }), /inquilino1/);
  // Pista 3 (V3): o imóvel marcado com um contrato da inquilino1 E outro de outra pessoa — recusa, não escolhe.
  assert.throws(() => alvoDoExercicio({ dono, morador, imoveis: [imovel], contratos: [{ id: "c-1", tenant_id: "m-1", status: "ativo" }, { id: "c-2", tenant_id: "z", status: "ativo" }] }), /inquilino1/);
  assert.throws(() => alvoDoExercicio({ dono, morador, imoveis: [imovel], contratos: [{ id: "c-1", tenant_id: "m-1", status: "ativo" }, { id: "c-2", tenant_id: "m-1", status: "ativo" }] }), /um contrato/);
});

test("X5 correr: pela ordem; para na primeira que não fecha (a F3 não trava); uma exceção é 'falhou' com a mensagem", async () => {
  const feitas: string[] = [];
  const passo = (id: string, r: { estado: string; nota: string }) => async () => {
    feitas.push(id);
    return r;
  };
  const ok = { estado: "ok", nota: "fechou" };
  const tudo = await correrFases(FASES, { F0: passo("F0", ok), F1: passo("F1", ok), F2: passo("F2", ok), F3: passo("F3", { estado: "bloqueado", nota: "sem parceiro" }), F4: passo("F4", { estado: "bloqueado", nota: "sem TOTP" }), F5: passo("F5", ok) });
  assert.deepEqual(feitas, ["F0", "F1", "F2", "F3", "F4"]);
  assert.deepEqual(tudo.map((r) => r.estado), ["ok", "ok", "ok", "bloqueado", "bloqueado", "nao_corrida"]);
  assert.match(tudo[5].nota, /F4/);

  feitas.length = 0;
  const comErro = await correrFases(FASES, {
    F0: passo("F0", ok),
    F1: async () => {
      feitas.push("F1");
      throw new Error("o botão não apareceu\nlinha 2");
    },
  });
  assert.deepEqual(feitas, ["F0", "F1"]);
  assert.deepEqual(comErro.map((r) => r.estado), ["ok", "falhou", "nao_corrida", "nao_corrida", "nao_corrida", "nao_corrida"]);
  assert.equal(comErro[1].nota, "o botão não apareceu");
  // Uma fase bloqueada que diz "segue" (o que bloqueou é só dela; o caminho seguinte foi feito pelas portas) não trava.
  const segue = await correrFases(FASES, { F0: passo("F0", ok), F1: passo("F1", ok), F2: passo("F2", ok), F3: passo("F3", ok), F4: async () => ({ estado: "bloqueado", nota: "tela 6", segue: true }), F5: passo("F5", ok) });
  assert.deepEqual(segue.map((r) => r.estado), ["ok", "ok", "ok", "ok", "bloqueado", "ok"]);
  // Uma fase sem passo é 'nao_corrida' e trava (nunca é dada por boa).
  const semPasso = await correrFases(FASES, { F0: passo("F0", ok) });
  assert.equal(semPasso[1].estado, "nao_corrida");
});

test("X6 a tabela e o nome das capturas", () => {
  const t = tabelaDasFases([{ id: "F0", nome: "A estadia de pé", estado: "ok", nota: "ativo", capturas: ["F0-dono-estadia-390.png"] }]);
  assert.match(t, /\| Fase \| O que prova \| Resultado \| Nota \| Capturas \|/);
  assert.match(t, /\| F0 \| A estadia de pé \| ✅ ok \| ativo \| 1 \|/);
  assert.equal(nomeDaCaptura("F1", "dono", "Roteiro da saída", 390), "F1-dono-roteiro-da-saida-390.png");
});

test("X7 o workflow: o modo só à mão, com o seu passo, e a semente geral de fora", () => {
  const wf = readFileSync(new URL("../../.github/workflows/semear-teste.yml", import.meta.url), "utf8");
  assert.match(wf, /exercicio_saida:\s*\n\s*description:[^\n]*\n\s*type: boolean\s*\n\s*default: false/);
  assert.match(wf, /if: \$\{\{ inputs\.exercicio_saida \}\}\n(.*\n){0,14}\s+run: node scripts\/teste\/exercicio-saida\.mjs/);
  for (const l of wf.split("\n").filter((x) => /if: \$\{\{ !inputs\.aprovar_documento_z066/.test(x))) assert.match(l, /!inputs\.exercicio_saida/);
  // As capturas sobem num artefacto (14 dias), mesmo quando a corrida para numa fase.
  assert.match(wf, /if: \$\{\{ always\(\) && inputs\.exercicio_saida \}\}\n(.*\n){0,3}\s+uses: actions\/upload-artifact@v4\n\s+with:\n\s+name: exercicio-saida-capturas/);
});
