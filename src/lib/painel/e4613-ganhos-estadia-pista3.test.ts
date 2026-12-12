/*
  Pista 3, mordida do #4613 (E1467, fatia 3). Os testes do PR deixavam vivos, entre outros: a extração do checklist
  (checklistDoContrato) a trocar o 1.º pagamento "confirmado" pelo "registrado" e a contar o bloco não aceite na caução
  — o PR diz "sem mudança de comportamento" e nada o provava; as linhas do estadiasDaHome que montam o cartão
  (pagamento anulado, bloco não aceite, conferência só a de entrada, ocupantes deste contrato, conferência não lida);
  as guardas do cartão puro (dia ilegível, entrada sem dia, valor 0); a taxa sem percentual; a taxa que se perde
  em itensDeGanhos; o mês do dia de hoje; e o cartão que ignora a conta confirmada no navegador (E680).
  checklistDoContrato corre REAL pelo harness ./e4613-harness/loader.mjs.
*/
import { register } from "node:module";
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";
import { cartaoAChegar, diaPorExtenso } from "./estadia-a-chegar.ts";
import { linhaDaTaxa } from "./ganhos.ts";
import { itensDeGanhos } from "../ganhos-dono.ts";

register("./e4613-harness/loader.mjs", import.meta.url);
const { checklistDoContrato } = await import("../data/estadia.ts");

type C = Parameters<typeof checklistDoContrato>[0];
const contrato = (o: Partial<Record<string, unknown>>) =>
  ({
    id: "k",
    garantia: "caucao",
    qtd_ocupantes: 1,
    assinado_proprietario_em: "2027-01-01T00:00:00Z",
    assinado_inquilino_em: "2027-01-01T00:00:00Z",
    contrato_blocos: [{ numero_bloco: 1, status: "aceito", meses: 2, caucao: 3000, caucao_status: "recebida" }],
    pagamentos_bloco: [],
    ...o,
  }) as unknown as C;
const OPC = { conferencia: null, prazoConferencia: null, ocupantesPreenchidos: 0, instrucoesPublicadas: false };
const item = (l: ReturnType<typeof checklistDoContrato>, k: string) => l.find((i) => i.chave === k)!;

test("P3-K1 o 1.º pagamento só conta CONFIRMADO; registrado é o estado do meio; anulado não conta", () => {
  const reg = checklistDoContrato(contrato({ pagamentos_bloco: [{ tipo: "aluguel", valor: 3000, confirmado_pelo_inquilino: false, anulado_em: null }] }), "inquilino", OPC);
  assert.equal(item(reg, "primeiro_pagamento").feito, false);
  assert.equal(item(reg, "primeiro_pagamento").detalhe, "Registrado pelo proprietário. Falta a sua confirmação.");
  const conf = checklistDoContrato(contrato({ pagamentos_bloco: [{ tipo: "aluguel", valor: 3000, confirmado_pelo_inquilino: true, anulado_em: null }] }), "inquilino", OPC);
  assert.equal(item(conf, "primeiro_pagamento").feito, true);
  const anul = checklistDoContrato(contrato({ pagamentos_bloco: [{ tipo: "aluguel", valor: 3000, confirmado_pelo_inquilino: true, anulado_em: "2027-01-02" }] }), "inquilino", OPC);
  assert.equal(item(anul, "primeiro_pagamento").detalhe, "Ainda não registrado e confirmado.");
});

test("P3-K2 a caução ignora o bloco não aceite", () => {
  const blocos = [
    { numero_bloco: 1, status: "aceito", meses: 2, caucao: 0, caucao_status: null },
    { numero_bloco: 2, status: "nao_aceito", meses: 2, caucao: 3000, caucao_status: null },
  ];
  const l = checklistDoContrato(contrato({ contrato_blocos: blocos }), "inquilino", OPC);
  assert.equal(item(l, "caucao").detalhe, "Não se aplica a este contrato.", "a caução do bloco não aceite não conta");
});

test("P3-K3 o cartão puro: dia ilegível ou sem dia de entrada não monta cartão; valor 0 não aparece", () => {
  const base = { dias: 3, inicio: "2027-02-10", numeroContrato: "X", assinadoPelasDuas: true, valorEntrada: 0, valorCaucao: 0, checklist: [{ chave: "primeiro_pagamento", rotulo: "1º pagamento", feito: false, detalhe: "d" }] as never };
  assert.equal(cartaoAChegar({ ...base, dias: Number.NaN }), null);
  assert.equal(cartaoAChegar({ ...base, inicio: "" }), null);
  assert.equal(cartaoAChegar(base)?.linhas[0].valor, null, "R$ 0,00 não se mostra");
  assert.equal(diaPorExtenso("2027-13-10"), "2027-13-10", "mês ilegível fica como veio");
});

test("P3-G1 a taxa sem percentual não tem linha; itensDeGanhos leva a taxa do contrato", () => {
  assert.equal(linhaDaTaxa({ valor: 1536, percentual: 0 }), null);
  const it = itensDeGanhos(
    [{ id: "p", titulo: "T", bairro: "B" }],
    [{ id: "c1234567-x", propertyId: "p", status: "ativo", etapa: "em_vigencia", valorMensal: 3000, blocos: [{ inicio: "2026-01-01", fim: "2027-12-31" }], morador: null, taxa: { valor: 1536, percentual: 0.12 } } as never],
    "2026-12-12",
  );
  assert.deepEqual(it[0]?.taxa, { valor: 1536, percentual: 0.12 });
});

const f = (p: string) => fonteSemComentarios(readFileSync(p, "utf8"));

test("P3-E1 estadiasDaHome monta o cartão com o 1.º pagamento não anulado, os blocos aceites, a conferência de entrada deste contrato", () => {
  const s = f("src/lib/data/estadia.ts");
  for (const l of [
    'const pagos = (c.pagamentos_bloco ?? []).filter((p) => p.tipo === "aluguel" && !p.anulado_em);',
    'valorCaucao: blocosOrdenados(c).filter((b) => b.status !== "nao_aceito").reduce((t, b) => t + (Number(b.caucao) || 0), 0),',
    "conferencia: conf ? (conf.conferencia_respostas ?? []) : null,",
    "ocupantesPreenchidos: ((ocup ?? []) as { contrato_id: string }[]).filter((o) => o.contrato_id === c.id).length,",
  ]) assert.ok(s.includes(l), l);
  assert.match(s, /from\("conferencias"\)[^;]*\.in\("contrato_id", ids\)\.eq\("tipo", "entrada"\)/);
});

test("P3-V1 o cartão só com a conta confirmada no navegador (E680); valor e detalhe separados; o mês de hoje", () => {
  const v = f("src/app/(dashboard)/dashboard/visao-geral-client.tsx");
  const t = v.slice(v.indexOf("function CartaoEstadiaAChegar("), v.indexOf("function CartaoEstadias("));
  assert.ok(t.includes("const e = soDaConta(doServidor, contaDoNavegador).find((x) => x.aChegar);"));
  assert.ok(t.includes('{l.valor && " · "}'));
  assert.ok(f("src/app/(dashboard)/dashboard/ganhos/page.tsx").includes("{mesDeGanhos(hojeBR())}"));
});
