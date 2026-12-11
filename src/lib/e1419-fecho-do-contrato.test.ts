/*
  E1419 (ORDEM-DUET-2386) — a cura do fecho do contrato, a parte em TypeScript.
   - A data da entrega das chaves: opcional, validada (real, de 2020 até hoje), gravada na conferência de saída pela
     ação, lida na emissão e mostrada no termo ("Chaves entregues em"). Não é condição de concluir (só a 0389 conclui,
     e ela não a lê).
   - O termo com a devolução total diz "Sem descontos" (a lista vazia de encargos do DEV é desenho, não erro).
   - Vocabulário: o que o utilizador vê diz "taxa de serviço", não "comissão".
  A transição do contrato (0389) é provada executada em tests/e2e/fixtures/prova-0389.ts (spec t2391).
  Roda: node --test src/lib/e1419-fecho-do-contrato.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { validarDataDasChaves, ERRO_DATA_CHAVES, STATUS_DAS_CHAVES } from "./estadia/chaves.ts";
import { conteudoDocumento, textoDocumento, valorDosDescontos, SEM_DESCONTOS, type DadosDocumento } from "./fiscal/documento.ts";

const ler = (p: string) => readFileSync(new URL(p, import.meta.url), "utf8");
const HOJE = "2026-12-11";

test("chaves: vazio limpa (null); data real até hoje passa", () => {
  assert.deepEqual(validarDataDasChaves("", HOJE), { ok: true, data: null });
  assert.deepEqual(validarDataDasChaves("  ", HOJE), { ok: true, data: null });
  assert.deepEqual(validarDataDasChaves(null, HOJE), { ok: true, data: null });
  assert.deepEqual(validarDataDasChaves("2026-12-11", HOJE), { ok: true, data: "2026-12-11" });
  assert.deepEqual(validarDataDasChaves("2020-01-01", HOJE), { ok: true, data: "2020-01-01" });
  assert.deepEqual(validarDataDasChaves(" 2026-02-28 ", HOJE), { ok: true, data: "2026-02-28" });
});

test("chaves: recusa o futuro, antes de 2020, datas que não existem, formatos e tipos errados", () => {
  for (const e of ["2026-12-12", "2019-12-31", "2026-02-30", "2026-13-01", "11/12/2026", "2026-1-01", "amanhã", 20261211, {}]) {
    assert.deepEqual(validarDataDasChaves(e, HOJE), { ok: false, erro: ERRO_DATA_CHAVES }, String(e));
  }
});

test("chaves: registam-se na saída e no acerto, não noutros estados", () => {
  assert.deepEqual([...STATUS_DAS_CHAVES], ["ativo", "encerrado_em_acerto"]);
});

test("chaves: a ação valida, só a parte, só na saída aberta, e grava chaves_entregues_em", () => {
  const src = ler("./data/conferencia-actions.ts");
  const fn = src.slice(src.indexOf("export async function registrarEntregaDasChaves"), src.indexOf("/** Registra um item"));
  assert.match(fn, /parteDoContrato\(input\.contratoId\)/);
  assert.match(fn, /if \(!ctx\) return \{ ok: false, error: "Você não faz parte deste contrato\." \};/, "quem não é parte é recusado");
  assert.match(fn, /STATUS_DAS_CHAVES/);
  assert.match(fn, /validarDataDasChaves\(input\.data, hojeEmBrasilia\(\)\)/);
  assert.match(fn, /consumirLimite\(/);
  assert.match(fn, /estaFechada\(admin, input\.contratoId, "saida"\)/);
  assert.match(fn, /\.update\(\{ chaves_entregues_em: v\.data \}\)[\s\S]*\.eq\("tipo", "saida"\)[\s\S]*\.is\("fechada_em", null\)/);
  assert.doesNotMatch(fn, /abrirConferencia/, "não abre a conferência: só grava na saída já aberta");
  assert.match(fn, /if \(!\(data \?\? \[\]\)\.length\) return \{ ok: false, error: ERRO_SAIDA_NAO_ABERTA \}/);
});

test("chaves: a tela mostra o campo só na saída já aberta, pelo campo de data do site", () => {
  const tela = ler("../components/contrato/conferencia-contrato.tsx");
  assert.match(tela, /tipo === "saida" && parte && conf && \(\s*<DataDasChaves/);
  assert.match(tela, /<CampoData value=\{data\}[^\n]*data-testid="conferencia-chaves-input"/);
  assert.match(tela, /registrarEntregaDasChaves\(\{ contratoId, data: data \|\| null \}\)/);
});

test("chaves: a emissão lê a data da conferência de saída e passa-a aos dois termos", () => {
  const src = ler("./fiscal/emitir.ts");
  assert.match(src, /from\("conferencias"\)\.select\("chaves_entregues_em"\)\.eq\("contrato_id", contratoId\)\.eq\("tipo", "saida"\)/);
  assert.equal(src.match(/chavesEntreguesEm: await chavesDaSaida\(admin, /g)?.length, 2, "termo do encerramento e termo da devolução");
});

test("chaves: NÃO são condição de concluir (a 0389 não lê a coluna fora do add column)", () => {
  const sql = ler("../../supabase/migrations/0389_fecho_do_contrato_e1419.sql").replace(/--.*$/gm, "");
  assert.equal(sql.match(/chaves_entregues_em/g)?.length, 1);
});

const BASE: DadosDocumento = {
  tipo: "termo_devolucao_caucao",
  numero: "TDC-2026-000001",
  emitidoEm: "2026-12-06T15:00:00Z",
  locador: { nome: "Dono Um", doc: null },
  locatario: { nome: "Inquilina Dois", doc: null },
  imovelEndereco: "Rua das Flores 123",
  contratoRef: "VN-CT-ABC123",
  periodoInicio: null,
  periodoFim: null,
  valor: 3200,
  encargos: [],
  caucaoTotal: 3200,
  confirmadoEm: "2026-12-02T17:45:00.000Z",
  conferirUrl: "https://vivanomads.com.br/conferir",
};
const quadro = (d: Partial<DadosDocumento>) => conteudoDocumento({ ...BASE, ...d } as DadosDocumento).quadro;

test("descontos: devolução total diz \"Sem descontos\"; com desconto, o valor", () => {
  assert.equal(SEM_DESCONTOS, "Sem descontos");
  assert.equal(valorDosDescontos(0), "Sem descontos");
  assert.equal(valorDosDescontos(0.004), "Sem descontos");
  assert.equal(valorDosDescontos(0.01), "R$ 0,01");
  assert.equal(valorDosDescontos(300), "R$ 300,00");
  assert.ok(quadro({}).some(([a, b]) => a === "Descontos" && b === "Sem descontos"));
  assert.ok(quadro({ valor: 2900 }).some(([a, b]) => a === "Descontos" && b === "R$ 300,00"));
  assert.match(textoDocumento(conteudoDocumento(BASE)), /sem descontos\./);
});

test("chaves no termo: com a data, a linha \"Chaves entregues em\"; sem ela, nenhuma linha", () => {
  assert.ok(quadro({ chavesEntreguesEm: "2026-11-30" }).some(([a, b]) => a === "Chaves entregues em" && b === "30/11/2026"));
  assert.ok(!quadro({}).some(([a]) => a === "Chaves entregues em"));
  assert.ok(!quadro({ chavesEntreguesEm: null }).some(([a]) => a === "Chaves entregues em"));
  const itens = (d: Partial<DadosDocumento>) => quadro({ valor: 1000, caucaoTotal: 1000, termoDosItens: { devolvidoAntes: 0, valorDevido: 1000, origem: null }, ...d } as Partial<DadosDocumento>);
  assert.ok(itens({ chavesEntreguesEm: "2026-11-30" }).some(([a, b]) => a === "Chaves entregues em" && b === "30/11/2026"), "o termo final dos itens");
  assert.ok(itens({}).some(([a, b]) => a === "Descontos" && b === "Sem descontos"));
});

test("vocabulário: o que o utilizador vê diz \"taxa de serviço\", não \"comissão\"", () => {
  const visiveis: [string, RegExp][] = [
    ["../app/api/comissao/route.ts", /Registre o contrato antes de gerar a cobrança da taxa de serviço\./],
    ["./payments/asaas.ts", /Viva Nomads — taxa de serviço \(/],
    ["./admin/financeiro.ts", /"Recebido: taxas de serviço"/],
  ];
  for (const [f, re] of visiveis) {
    const s = ler(f);
    assert.match(s, re, f);
  }
  assert.doesNotMatch(ler("../app/api/comissao/route.ts"), /error: "[^"]*comiss/i);
  assert.doesNotMatch(ler("./payments/asaas.ts"), /description: `[^`]*comiss/i);
  assert.doesNotMatch(ler("./admin/financeiro.ts"), /\["Recebido: comiss/i);
});
