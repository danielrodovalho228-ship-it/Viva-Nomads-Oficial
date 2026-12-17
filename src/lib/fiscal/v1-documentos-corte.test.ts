/*
  V1-documentos (decisão do coordenador, 16/12, fusão parcial do #4827): nos documentos emitidos, o nome da vistoria é
  escolhido pela data de emissão. Antes da data de corte, "Conferência" (o texto e o hash de antes não mudam); depois,
  "Vistoria". A data de corte é a data da fusão deste PR e fica registada em CORTE_V1_DOCUMENTOS.
  Vale para: o rótulo do CND (prefixos.ts), o rótulo do tipo na página pública de conferência (conferir.ts), a secção
  do pacote de provas (contrato-provas.ts) e o motivo gravado na ativação automática do avaliador (ativacao-automatica.ts).
  Retratos tirados da main 6e0058568. Roda: node --test --experimental-strip-types src/lib/fiscal/v1-documentos-corte.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { CORTE_V1_DOCUMENTOS, DIA_CORTE_V1, depoisDoCorteV1 } from "./corte-v1.ts";
import { camposExibidos, rotuloDoTipo } from "./conferir.ts";
import { PREFIXOS, rotuloDoPrefixo } from "./prefixos.ts";
import { conteudoPacoteProvas, montarDadosProvas, type LinhasProvas } from "../contrato-provas.ts";
import { registroDoSistema } from "../vistoria/ativacao-automatica.ts";

const sha = (t: string) => createHash("sha256").update(t).digest("hex");
const CORTE = Date.parse(CORTE_V1_DOCUMENTOS);
const ANTES = new Date(CORTE - 60_000).toISOString();
const DEPOIS = new Date(CORTE + 60_000).toISOString();

test("V1D-1: a data de corte é um instante válido, e só o que é emitido nela ou depois leva o nome novo", () => {
  assert.ok(Number.isFinite(CORTE), "CORTE_V1_DOCUMENTOS precisa de ser um instante ISO");
  assert.match(CORTE_V1_DOCUMENTOS, /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{3})?Z$/);
  // 00:00 de Brasília do dia do corte.
  assert.equal(new Intl.DateTimeFormat("sv-SE", { timeZone: "America/Sao_Paulo", dateStyle: "short", timeStyle: "short" }).format(new Date(CORTE)), `${DIA_CORTE_V1} 00:00`);
  assert.equal(depoisDoCorteV1(ANTES), false);
  assert.equal(depoisDoCorteV1(CORTE_V1_DOCUMENTOS), true);
  assert.equal(depoisDoCorteV1(DEPOIS), true);
  // Sem data (ou data ilegível), fica o texto de antes: nunca se renomeia um documento sem saber quando saiu.
  for (const x of [null, undefined, "", "lixo"]) assert.equal(depoisDoCorteV1(x), false, String(x));
});

const doc = (emitido_em: string) =>
  ({ prefixo: "CND", tipo: "conferencia_entrada", numero: "CND-2026-000001", versao: 1, status: "valido", anulado_motivo: null, status_em: null, emitido_em, hash_sha256: null, is_teste: false, registro_seq: 1, versao_vigente: null }) as const;

test("V1D-2: o rótulo do CND e o da página de conferência seguem a data de emissão", () => {
  // Antes do corte: o texto de antes, igual ao da main.
  assert.equal(rotuloDoTipo("CND", "conferencia_entrada", ANTES), "Conferência do imóvel");
  assert.equal(rotuloDoTipo("CND", "conferencia_saida", ANTES), "Conferência do imóvel");
  assert.equal(rotuloDoPrefixo("CND", ANTES), "Conferência");
  assert.deepEqual(camposExibidos(doc(ANTES) as never, () => "16/12/2026"), [["Documento", "Conferência do imóvel"], ["Número", "CND-2026-000001"], ["Versão", "1"], ["Emitido em", "16/12/2026"]]);
  // Sem data: o texto de antes.
  assert.equal(rotuloDoTipo("CND", "conferencia_entrada"), "Conferência do imóvel");
  assert.equal(rotuloDoPrefixo("CND"), "Conferência");
  // Depois do corte: "Vistoria".
  assert.equal(rotuloDoTipo("CND", "conferencia_entrada", DEPOIS), "Vistoria do imóvel");
  assert.equal(rotuloDoTipo("CND", "conferencia_saida", DEPOIS), "Vistoria do imóvel");
  assert.equal(rotuloDoPrefixo("CND", DEPOIS), "Vistoria");
  assert.equal(camposExibidos(doc(DEPOIS) as never, () => "x")[0][1], "Vistoria do imóvel");
  // O CND com outro tipo segue a mesma regra pelo rótulo do prefixo.
  assert.equal(rotuloDoTipo("CND", "outro", ANTES), "Conferência");
  assert.equal(rotuloDoTipo("CND", "outro", DEPOIS), "Vistoria");
  // Os outros prefixos não mudam com o corte.
  assert.equal(rotuloDoPrefixo("PRV", DEPOIS), PREFIXOS.PRV.rotulo);
  assert.equal(rotuloDoTipo("PRV", "pacote_provas", DEPOIS), PREFIXOS.PRV.rotulo);
});

const base = {
  contratoId: "11111111-2222-3333-4444-555555555555", imovel: "Studio da vistoria", situacao: "Em vigência", registradoEm: "2026-11-20T18:00:00Z",
  resumo: ["Valor mensal: R$ 3.000,00"], prazoEntradaEm: null, assinaturas: [], pagamentos: [], documentos: [],
  conferencias: [], itens: [], respostas: [], laudos: [],
} as unknown as LinhasProvas;
const registro = (emitidoEmIso?: string) => ({ cabecalho: { numero: "PRV-2026-000001", emitidoEm: "16/12/2026 10:00", conferir: "Confira em x" }, contrato: "VN-CT-11111111", emitidoEmIso });

test("V1D-3: o pacote de provas emitido antes do corte tem o texto e o hash de antes; depois, a secção VISTORIAS", () => {
  const antes = conteudoPacoteProvas(montarDadosProvas(base), registro(ANTES));
  assert.deepEqual(antes.corpo.filter((l) => /CONFER|VISTOR/.test(l)), ["CONFERÊNCIAS"]);
  assert.equal(sha(JSON.stringify(antes)), "9a25463eb419d0a1357b3f99260ed65241320e57246e1b37b55d5d0385498c20");
  // Sem data de emissão (o retrato da main): o mesmo texto e o mesmo hash.
  assert.equal(sha(JSON.stringify(conteudoPacoteProvas(montarDadosProvas(base), registro()))), "9a25463eb419d0a1357b3f99260ed65241320e57246e1b37b55d5d0385498c20");
  const depois = conteudoPacoteProvas(montarDadosProvas(base), registro(DEPOIS));
  assert.deepEqual(depois.corpo.filter((l) => /CONFER|VISTOR/.test(l)), ["VISTORIAS"]);
});

// V1D-5 (decisão do coordenador, 16/12, ponto 2): a versão pela data de emissão cobre também as provas do e1074 e da
// t2211 (o pacote de provas com os recibos e a caução). Os três pacotes do e1074, emitidos antes do corte, dão o texto e
// o hash da main 6e0058568; emitidos depois, só a linha da secção muda.
// Os três pacotes do e1074 (com recibos e caução; com um registro anulado; sem pagamento).
const E1074_BASE = {
  contratoId: "11111111-2222-3333-4444-555555555555", imovel: "Studio dos recibos", situacao: "Em vigência", registradoEm: "2026-11-20T18:00:00Z",
  resumo: ["Valor mensal: R$ 3.000,00"], prazoEntradaEm: null, assinaturas: [],
  pagamentos: [
    { id: "p-aluguel", tipo: "aluguel", valor: "6000.00", forma: "pix", data_pagamento: "2026-11-21", confirmado_pelo_inquilino: true, confirmado_em: "2026-11-21T13:05:00Z", anulado_em: null, anulado_motivo: null, created_at: "2026-11-21T13:00:00Z" },
    { id: "p-caucao", tipo: "caucao", valor: "1500.00", forma: "pix", data_pagamento: "2026-11-21", confirmado_pelo_inquilino: true, confirmado_em: "2026-11-21T13:06:00Z", anulado_em: null, anulado_motivo: null, created_at: "2026-11-21T13:01:00Z" },
  ],
  documentos: [
    { tipo: "recibo_aluguel", numero: "REC-2026-000001", pagamento_id: "p-aluguel", anulado_em: null },
    { tipo: "comprovante_caucao", numero: "CAU-2026-000001", pagamento_id: "p-caucao", anulado_em: null },
  ],
  conferencias: [], itens: [], respostas: [], laudos: [],
} as unknown as LinhasProvas;
const E1074_PACOTES = {
  "com recibos e caução": E1074_BASE,
  "com um registro anulado": {
    ...E1074_BASE,
    pagamentos: [{ ...E1074_BASE.pagamentos[1], confirmado_pelo_inquilino: false, confirmado_em: null, anulado_em: "2026-11-21T15:00:00Z", anulado_motivo: "registro em duplicidade" }, E1074_BASE.pagamentos[0]],
  },
  "sem pagamento": { ...E1074_BASE, pagamentos: [], documentos: [] },
} as unknown as Record<string, LinhasProvas>;
const HASH_MAIN: Record<string, string> = {
  "com recibos e caução": "1849ebb6ef655b613a5399dacd5901c9f98f31d96a957398924fa5227b34e8f9",
  "com um registro anulado": "ee38e46abb8d81f82f08fb8d260a821536d9ed21d096b4322e9b11dd591cbc17",
  "sem pagamento": "09ce60640769c2910f7a5eed007690619bb4239eff603c236b89f6d3d8872ad8",
};
const secaoAte = (corpo: string[], fim: string) => corpo.slice(corpo.indexOf("PAGAMENTOS") + 1, corpo.indexOf(fim));

test("V1D-5: os pacotes do e1074 emitidos antes do corte têm o texto e o hash da main; depois, só muda a linha da secção", () => {
  assert.equal(Object.keys(E1074_PACOTES).length, 3);
  for (const [nome, linhas] of Object.entries(E1074_PACOTES)) {
    const d = montarDadosProvas(linhas as LinhasProvas);
    const antes = conteudoPacoteProvas(d, registro(ANTES));
    assert.equal(sha(JSON.stringify(antes)), HASH_MAIN[nome], `${nome}: hash de antes`);
    assert.equal(sha(JSON.stringify(conteudoPacoteProvas(d, registro()))), HASH_MAIN[nome], `${nome}: sem data`);
    const depois = conteudoPacoteProvas(d, registro(DEPOIS));
    // Depois do corte, o pacote é o mesmo, linha a linha, menos o nome da secção.
    assert.deepEqual(depois.corpo, antes.corpo.map((l) => (l === "CONFERÊNCIAS" ? "VISTORIAS" : l)), nome);
    assert.equal(antes.corpo.filter((l) => l === "CONFERÊNCIAS").length, 1, nome);
    // A secção PAGAMENTOS que o e1074 e a t2211 leem é igual dos dois lados do corte.
    assert.deepEqual(secaoAte(depois.corpo, "VISTORIAS"), secaoAte(antes.corpo, "CONFERÊNCIAS"), nome);
  }
  assert.deepEqual(secaoAte(conteudoPacoteProvas(montarDadosProvas(E1074_BASE), registro(ANTES)).corpo, "CONFERÊNCIAS"), [
    "Confirmados pelo inquilino: R$ 7.500,00. Aguardando confirmação do inquilino: R$ 0,00.",
    "Aluguel de R$ 6.000,00 (Pix, em 21/11/2026): confirmado pelo inquilino em 21/11/2026 às 10:05. Recibo REC-2026-000001.",
    "Caução de R$ 1.500,00 (Pix, em 21/11/2026): confirmada pelo inquilino em 21/11/2026 às 10:06. Comprovante da caução CAU-2026-000001.",
  ]);
});

test("V1D-4: o motivo gravado na ativação automática do avaliador segue a mesma regra", () => {
  const criterios = { testeConcluido: true, conferenciaPassou: true, identidadeVerificada: true };
  const velho = registroDoSistema("ativo", criterios, { identidade: "real" }, new Date("2026-12-16T13:00:00Z"));
  assert.equal(velho.motivo, "Decidido pelo sistema em 2026-12-16 (ativação automática). Critérios: avaliação de teste concluída; aprovada na conferência; identidade verificada.");
  assert.equal(sha(velho.motivo), "d1171dbcb6071e93a78ab00b52e55aba87a12581ade76ddd1a3120c253811e02");
  assert.match(registroDoSistema("ativo", criterios, { identidade: "real" }, new Date(ANTES)).motivo, /aprovada na conferência/);
  const novo = registroDoSistema("ativo", criterios, { identidade: "real" }, new Date(DEPOIS)).motivo;
  assert.match(novo, /aprovada na revisão da equipe/);
  assert.doesNotMatch(novo, /confer[êe]ncia/i);
});

test("V1D-6: o dia do corte está fixado — 00:00 de Brasília do dia seguinte à publicação do #4830 — e não se mexe mais", () => {
  // Regra do coordenador (16/12): o corte é sempre 00:00 de Brasília do dia SEGUINTE à publicação em produção do #4830.
  // Corte depois da publicação é seguro; corte antes, nunca (o documento e a página divergiriam). Fusão em 16/12 →
  // corte em 2026-12-17. Depois da fusão esta constante não se mexe: mudar o valor é uma decisão nova, não um acerto.
  assert.equal(DIA_CORTE_V1, "2026-12-17");
  assert.equal(CORTE_V1_DOCUMENTOS, "2026-12-17T03:00:00.000Z", "00:00 de Brasília (UTC−3) de 17/12");
});
