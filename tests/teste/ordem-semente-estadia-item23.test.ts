/*
  Item 23 da lista-master (17/12): a estadia de teste nova, para provar o que a prova do check-out deixou por provar:
  (a) o gatilho da limpeza (§35: o aviso ao dono 5 dias antes da saída, às 10:00 de Brasília), (b) a tela 6 do acerto
  (§39(3)), (c) as avaliações dos dois lados (§36/§37) e (d) as mensagens e os e-mails lidos por dentro.
  A semente é a da estadia curta, com o PERFIL "item23": marca própria e a saída em hoje+6, para que a rotina das
  automações do dia seguinte (13:19 UTC no ambiente de teste) ache a saída a exatamente 5 dias. O perfil "curta" fica
  como estava (o padrão). As mesmas cercas: só o banco de teste, só as contas de teste, só o nascimento, a limpeza só da marca.
  Roda: node --test tests/teste/ordem-semente-estadia-item23.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { MARCA, PERFIS, datasDaEstadia, garantirEstadiaCurta, linhasDaEstadia, perfilDaSemente, portoSupabase } from "../../scripts/teste/semente-estadia-curta.mjs";
import { alvoDaLimpeza, limparEstadiaCurta, portoSupabase as portoLimpeza } from "../../scripts/teste/limpar-estadia-curta.mjs";
import { DIAS_ANTES_LIMPEZA } from "../../src/lib/automacao/pedidos-do-evento.ts";

const ITEM23 = PERFIS.item23;
const dono = { id: "d-1", email: "proprietario2@vivanomads.com.br", role: "owner", is_teste: true };
const morador = { id: "m-1", email: "inquilino1@vivanomads.com.br", role: "tenant", is_teste: true };
const somar = (iso: string, n: number) => new Date(Date.parse(`${iso}T12:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);

test("I1 os perfis: a curta fica como estava; a do item 23 tem marca própria e a saída em hoje+6", () => {
  assert.deepEqual({ marca: PERFIS.curta.marca, saidaEmDias: PERFIS.curta.saidaEmDias }, { marca: MARCA, saidaEmDias: 1 });
  assert.equal(ITEM23.marca, "[semente] estadia item 23");
  assert.equal(ITEM23.saidaEmDias, 6);
  assert.notEqual(ITEM23.marca, MARCA, "as duas estadias nunca se confundem na limpeza");
  // A escolha vem do workflow: vazio é a curta; um nome desconhecido recusa (nunca semeia por engano).
  assert.equal(perfilDaSemente(undefined), PERFIS.curta);
  assert.equal(perfilDaSemente(""), PERFIS.curta);
  assert.equal(perfilDaSemente("item23"), ITEM23);
  assert.throws(() => perfilDaSemente("outra"), /perfil/);
});

test("I2 as datas do item 23: semeada a 19/12, a saída é 25/12; a rotina de 20/12 acha a saída a 5 dias", () => {
  const hoje = new Date("2026-12-19T13:30:00Z"); // 10:30 de Brasília, depois da rotina das 13:19 UTC
  const d = datasDaEstadia(hoje, ITEM23);
  assert.deepEqual(d, { inicio: "2026-11-24", fim: "2026-12-24", saida: "2026-12-25", dias: 31 });
  assert.ok(d.dias >= 30, "o mínimo da casa");
  // A régua do cron: saída em (hoje, hoje + DIAS_ANTES_LIMPEZA]. No dia da semente, fora; no dia seguinte, dentro.
  const naJanela = (dia: string) => d.saida > dia && d.saida <= somar(dia, DIAS_ANTES_LIMPEZA);
  assert.equal(naJanela("2026-12-19"), false, "no dia da semente não dispara (a saída está a 6 dias)");
  assert.equal(naJanela("2026-12-20"), true, "no dia seguinte, às 10:00 de Brasília, dispara (a 5 dias)");
  // A última noite não fica no passado: o avancar_ciclo_blocos das 06:00 não a encerra antes da saída.
  assert.ok(d.fim >= "2026-12-19");
  // A curta continua igual.
  assert.deepEqual(datasDaEstadia(new Date("2026-12-17T15:00:00Z")), { inicio: "2026-11-17", fim: "2026-12-17", saida: "2026-12-18", dias: 31 });
});

test("I3 as linhas do item 23 levam a marca do item 23 em tudo o que se marca, e nada do fim", () => {
  const l = linhasDaEstadia({ donoId: "d-1", moradorId: "m-1", hoje: new Date("2026-12-19T13:30:00Z"), perfil: ITEM23 });
  assert.equal(l.imovel.title, ITEM23.marca);
  assert.ok(l.imovel.description.startsWith(ITEM23.marca));
  assert.ok(l.checkin.instrucoes.startsWith(ITEM23.marca));
  assert.equal(l.pagamentoAluguel.observacao, ITEM23.marca);
  assert.equal(l.pagamentoCaucao.observacao, ITEM23.marca);
  for (const i of l.itensEntrada) assert.ok(i.descricao.startsWith(ITEM23.marca));
  assert.doesNotMatch(JSON.stringify(l), /estadia curta 17\/12/, "nada da marca antiga");
  assert.deepEqual([l.bloco.inicio, l.bloco.fim], ["2026-11-24", "2026-12-24"]);
  for (const k of ["encerrado_em_acerto", "concluido_em", "chaves_entregues_em", "lead_id"]) assert.ok(!(k in l.contrato), k);
});

test("I4 a semente do item 23 procura e cria pela marca do item 23 (idempotente), sem tocar na curta", async () => {
  const vistos: string[] = [];
  let criados = 0;
  const porto = {
    async acharConta(email: string) {
      return email === dono.email ? dono : morador;
    },
    async imoveisMarcados() {
      vistos.push("marcados");
      return criados ? [{ id: "p-23", owner_id: "d-1", title: ITEM23.marca }] : [];
    },
    async criarEstadia(l: { imovel: { title: string } }) {
      assert.equal(l.imovel.title, ITEM23.marca);
      criados += 1;
      return { imovelId: "p-23", contratoId: "c-23" };
    },
  };
  const hoje = new Date("2026-12-19T13:30:00Z");
  assert.deepEqual(await garantirEstadiaCurta(porto, hoje, ITEM23), { resultado: "criada", imovelId: "p-23", contratoId: "c-23" });
  assert.deepEqual(await garantirEstadiaCurta(porto, hoje, ITEM23), { resultado: "ja-existe", imovelId: "p-23" });
  assert.equal(criados, 1);
  // O porto real filtra pelo título da marca do perfil.
  const filtros: string[] = [];
  const admin = {
    from: () => ({
      select: () => ({
        eq: async (col: string, v: string) => {
          filtros.push(`${col}=${v}`);
          return { data: [], error: null };
        },
      }),
    }),
  };
  await portoSupabase(admin as never, ITEM23).imoveisMarcados();
  await portoSupabase(admin as never).imoveisMarcados();
  assert.deepEqual(filtros, [`title=${ITEM23.marca}`, `title=${MARCA}`]);
});

test("I5 a limpeza do item 23 só mira a marca do item 23", async () => {
  assert.deepEqual(alvoDaLimpeza({ donoId: "d-1", imoveis: [{ id: "p-23", owner_id: "d-1", title: ITEM23.marca }], marca: ITEM23.marca }), { imoveis: ["p-23"] });
  assert.throws(() => alvoDaLimpeza({ donoId: "d-1", imoveis: [{ id: "p-1", owner_id: "d-1", title: MARCA }], marca: ITEM23.marca }), /marca/);
  assert.throws(() => alvoDaLimpeza({ donoId: "d-1", imoveis: [{ id: "p-23", owner_id: "d-1", title: ITEM23.marca }] }), /marca/, "sem perfil, só a curta");
  let imoveis = [{ id: "p-23", owner_id: "d-1", title: ITEM23.marca }];
  const apagados: string[] = [];
  const porto = {
    async acharConta() {
      return dono;
    },
    async imoveisMarcados() {
      return imoveis;
    },
    async contratosDosImoveis() {
      return [];
    },
    async documentosFiscais() {
      return [];
    },
    async apagarPor() {},
    async apagarFotos() {},
    async apagarImoveis(ids: string[]) {
      apagados.push(...ids);
      imoveis = [];
    },
  };
  assert.equal((await limparEstadiaCurta(porto, ITEM23)).imoveis, 1);
  assert.deepEqual(apagados, ["p-23"]);
  // O delete real leva a segunda trava: além dos ids, o título exacto da marca do perfil.
  const chamadas: string[] = [];
  const consulta = {
    delete() {
      chamadas.push("delete");
      return consulta;
    },
    in(col: string, ids: string[]) {
      chamadas.push(`in:${col}:${ids}`);
      return consulta;
    },
    eq(col: string, v: string) {
      chamadas.push(`eq:${col}:${v}`);
      return Promise.resolve({ error: null });
    },
  };
  await portoLimpeza({ from: () => consulta, storage: {} } as never, ITEM23).apagarImoveis(["p-23"]);
  assert.deepEqual(chamadas, ["delete", "in:id:p-23", `eq:title:${ITEM23.marca}`]);
});

test("I6 o workflow: a escolha do perfil vai às duas etapas da estadia (semear e limpar); o padrão é a curta", () => {
  const wf = readFileSync(new URL("../../.github/workflows/semear-teste.yml", import.meta.url), "utf8");
  assert.match(wf, /perfil_estadia:\s*\n\s*description:[^\n]*\n\s*type: choice\s*\n\s*options:\s*\n\s*- curta\s*\n\s*- item23\s*\n\s*default: curta/);
  for (const script of ["semente-estadia-curta", "limpar-estadia-curta"]) {
    const passo = wf.match(new RegExp(`- name: [^\\n]*\\n(?:\\s+[^\\n]*\\n){0,8}?\\s+run: node scripts/teste/${script}\\.mjs`))?.[0] ?? "";
    assert.match(passo, /SEMENTE_PERFIL: \$\{\{ inputs\.perfil_estadia \}\}/, script);
  }
});
