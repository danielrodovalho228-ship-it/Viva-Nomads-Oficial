/*
  Mordida da Pista 3 no #4563 (ORDEM-2403, adendo: os valores fixam-se na aceitação, 0390). Travas para os mutantes que
  sobreviveram à suíte do PR, cada um com o caso que o derruba:
    V2/V7   a proposta pode combinar 5 a 8 limpezas por mês: a versão e o contrato guardam-nas; 9 não;
    V12/V13 o pacote do contrato com 3, 5–8 limpezas respeita o texto e o valor máximos da limpeza;
    S11     a proposta "em_contrato" ainda sem assinatura conta como aceite por assinar;
    S14     a leitura das cópias que falha lança (o aviso não some calado);
    S15     candidatura aceite ANTES da regra (sem cópia) não conta: o anúncio ainda vale para ela;
    L5/L6   sem conseguir ler a cópia, o contrato e o fecho param com MSG_VALORES_SEM_CONFERIR (nada de outra fonte);
    CA3     as colunas do contrato trazem lead_id e proposta_id (sem elas, o congelado vinha sempre do anúncio);
    CA4     as duas escritas do congelado gravam de onde vieram os valores (valoresDe);
    CA5     na tela (não estrito), a leitura que falha mostra zero, como antes — não derruba a página.
  Roda: node --test src/lib/contrato/valores-do-aceite-pista3.test.ts
*/
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { register } from "node:module";
import { pathToFileURL } from "node:url";
import { criarBanco } from "../testes/banco-falso.ts";
import { MAX_TEXTO_LIMPEZA, MAX_VALOR_LIMPEZA } from "../anuncio/limpeza-estadia.ts";
import { normalizarLimpezaDoContrato, valoresDaVersao } from "./valores-do-aceite.ts";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";

register(pathToFileURL("src/lib/contrato/e1283-harness/loader.mjs"));
const S = await import("./valores-do-aceite-servidor.ts");

const IMOVEL = "11111111-0000-4000-8000-000000000001";
const LEAD = "22222222-0000-4000-8000-000000000002";
const PROPOSTA = "33333333-0000-4000-8000-000000000003";

function banco(o: { statusProposta?: string; copia?: boolean } = {}) {
  return criarBanco({
    properties: [{ id: IMOVEL, monthly_price: 2400 }],
    propostas: [{ id: PROPOSTA, property_id: IMOVEL, lead_id: LEAD, status: o.statusProposta ?? "aceita", versao_atual: 1 }],
    proposta_versoes: [],
    valores_do_aceite: o.copia ? [{ lead_id: LEAD, aluguel_mensal: 2400, condominio: 0, contas_fixas: 0, limpeza_estadia: null }] : [],
    contratos: [],
    leads: [{ id: LEAD, property_id: IMOVEL, status: "accepted" }],
  });
}

test("V2/V7 a proposta com 5 a 8 limpezas por mês: a versão e o contrato guardam-nas; 9 não", () => {
  for (const n of [5, 6, 7, 8]) {
    assert.deepEqual(valoresDaVersao({ condominio: 0, consumo: 0, limpezas_mes: n, valor_limpeza: 50 }).limpezaEstadia, { porMes: n, inclui: "", valorMes: n * 50 }, `versão com ${n}`);
    assert.deepEqual(normalizarLimpezaDoContrato({ porMes: n, inclui: "", valorMes: n * 50 }), { porMes: n, inclui: "", valorMes: n * 50 }, `contrato com ${n}`);
  }
  assert.equal(valoresDaVersao({ condominio: 0, consumo: 0, limpezas_mes: 9, valor_limpeza: 50 }).limpezaEstadia, null);
  assert.equal(normalizarLimpezaDoContrato({ porMes: 9, inclui: "", valorMes: 450 }), null);
});

test("V12/V13 o pacote do contrato fora das quantidades do anúncio respeita o texto e o valor máximos", () => {
  const limite = "a".repeat(MAX_TEXTO_LIMPEZA);
  assert.deepEqual(normalizarLimpezaDoContrato({ porMes: 3, inclui: limite, valorMes: MAX_VALOR_LIMPEZA }), { porMes: 3, inclui: limite, valorMes: MAX_VALOR_LIMPEZA });
  assert.equal(normalizarLimpezaDoContrato({ porMes: 3, inclui: `${limite}a`, valorMes: 10 }), null, "texto acima do máximo");
  assert.equal(normalizarLimpezaDoContrato({ porMes: 5, inclui: "", valorMes: MAX_VALOR_LIMPEZA + 1 }), null, "valor acima do máximo");
  assert.equal(normalizarLimpezaDoContrato({ porMes: 5, inclui: "", valorMes: -1 }), null, "valor negativo");
});

test("S11 a proposta já em contrato, ainda sem assinatura, conta como aceite por assinar", async () => {
  const db = banco({ statusProposta: "em_contrato" });
  db.banco.leads[0].status = "rejected";
  assert.equal(await S.contarAceitesPorAssinar(db.admin, IMOVEL), 1);
});

test("S14 a leitura das cópias que falha lança: o aviso do editor não some calado", async () => {
  const db = banco({ copia: true });
  db.falhas.add("valores_do_aceite:select");
  await assert.rejects(S.contarAceitesPorAssinar(db.admin, IMOVEL), S.ValoresDoAceiteIlegiveis);
});

test("S15 a candidatura aceite antes da regra (sem cópia) não conta: o anúncio ainda vale para ela", async () => {
  const db = banco({ statusProposta: "recusada", copia: false });
  assert.equal(await S.contarAceitesPorAssinar(db.admin, IMOVEL), 0);
  const comCopia = banco({ statusProposta: "recusada", copia: true });
  assert.equal(await S.contarAceitesPorAssinar(comCopia.admin, IMOVEL), 1);
});

const fonte = (f: string) => fonteSemComentarios(readFileSync(f, "utf8"));

test("L5/L6 sem conseguir ler a cópia do aceite, o contrato e o fecho param (MSG_VALORES_SEM_CONFERIR)", () => {
  const contrato = fonte("src/lib/data/actions.ts");
  assert.match(
    contrato,
    // ASSERÇÃO ALTERADA (#4563, ponto 8): o catch ganhou o ramo do aceite sem cópia (AceiteSemCopia); o resto da falha
    // de leitura continua a parar com MSG_VALORES_SEM_CONFERIR.
    /try \{\s*aluguel = acordada \? acordada\.valorMensal : await aluguelSemProposta\(admin, lead\.id as string, Number\(imovel\?\.monthly_price\)\);\s*\} catch \(e\) \{\s*if \(e instanceof AceiteSemCopia\) return \{ ok: false, error: await tratarAceiteSemCopia\(admin, lead\.id as string, e\) \};\s*return \{ ok: false, error: MSG_VALORES_SEM_CONFERIR \};\s*\}/,
  );
  const fecho = fonte("src/lib/data/fechamento-servidor.ts");
  assert.match(
    fecho,
    // ASSERÇÃO ALTERADA (#4563, ponto 8): idem no fecho (409 com a frase que pede o aceite outra vez).
    /try \{\s*aluguel = acordada \? acordada\.valorMensal : await aluguelSemProposta\(admin, lead\.id as string, Number\(imovel\.monthly_price\)\);\s*\} catch \(e\) \{\s*if \(e instanceof AceiteSemCopia\) return \{ status: 409, error: await tratarAceiteSemCopia\(admin, lead\.id as string, e\) \};\s*return \{ status: 503, error: MSG_VALORES_SEM_CONFERIR \};\s*\}/,
  );
});

test("CA3/CA4/CA5 a assinatura lê lead e proposta, grava de onde vieram os valores e, na tela, a falha mostra zero", () => {
  const assinar = fonte("src/lib/data/contrato-assinar-actions.ts");
  const colunas = /const COLUNAS =\s*"([^"]*)"/.exec(assinar)?.[1] ?? "";
  const topo = colunas.split(/,(?![^(]*\))/).map((c) => c.trim());
  assert.ok(topo.includes("lead_id") && topo.includes("proposta_id"), `COLUNAS: ${colunas}`);
  assert.equal((assinar.match(/valoresDe: extras\.fonte/g) ?? []).length, 2, "as duas escritas do congelado gravam valoresDe");
  assert.match(
    assinar,
    /async function extrasDoContrato[\s\S]*?\} catch \(e\) \{\s*if \(estrito\) throw [^;]*;\s*return \{ fonte: "anuncio", outrosCustosMes: 0, limpezaEstadia: null \};\s*\}/,
  );
});
