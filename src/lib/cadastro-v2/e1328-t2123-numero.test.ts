/*
  E1328 (etapa C), segunda mordida da Pista 3 (05/12) sobre a t2123: a 390, antes de confirmar, o assistente dizia 29% e o
  cartão de Meus imóveis 64% "para o mesmo rascunho". Aqui se MOSTRA onde os dois números medem coisas diferentes — a
  função é a mesma (prontidaoAnuncio ← fatosDoRascunho), as ENTRADAS não:
  • o cartão (prontidao-servidor, E556) sobrepõe o draft_data às COLUNAS gravadas; chave ausente no draft_data = fica o
    valor da coluna ("rascunho antigo sem ela"), e as três respostas do E1322 (quem opera, disponibilidade, consumo)
    ausentes ficam fora da conta;
  • o assistente, com draft_data, carrega o formulário SÓ do draft_data (aplicarDraft; as colunas só entram no rascunho
    sem draft_data, E1035) e passa sempre TODAS as chaves do formulário.
  O rascunho da t2123 era um híbrido do laboratório (a linha "pronta" de criarImovelPronto, com descrição, tipo de entrada,
  300 Mbps e a declaração das câmeras nas colunas, e um draft_data sem essas chaves). Com o draft_data que o próprio
  assistente grava (as mesmas chaves), os dois números coincidem.
  Roda: node --test src/lib/cadastro-v2/e1328-t2123-numero.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fatosDaLinha, prontidaoAnuncio, type FatosAnuncio, type LinhaAnuncio } from "../anuncio/prontidao.ts";
import { fatosDoRascunho } from "../anuncio/fatos-do-rascunho.ts";
import { pendenciasParaPublicar } from "../anuncio/pendencias-para-publicar.ts";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";
import { aceiteRestaurado } from "../anuncio/aceite-ia-rascunho.ts";

const DESCRICAO = "Imóvel de teste do laboratório: mobiliado, com home office, internet e cozinha completa. Pronto para morar.";
const FOTOS = Array.from({ length: 8 }, (_, i) => ({ id: `lab-${i}`, url: `https://lab.vivanomads.test/${i}.png`, name: "", path: `dono/${i}.png`, demo: false }));
const GARANTIAS = { caucao_avista: true, caucao_parcelada: false, seguro_fianca: false };
/** A linha de criarImovelPronto (tests/e2e/fixtures/laboratorio.ts), lida como o servidor a lê. */
const LINHA = {
  title: "Rascunho T2123", address: "Centro", city: "Uberlândia", bathrooms: 1, area_m2: 40, min_period_days: 30, monthly_price: 3200, garantias_aceitas: ["caucao"],
  ownership_type: null, sublease_authorized: null, description: DESCRICAO, ready_to_live_badge: false, video_url: null, video_arquivo: null, autorizacao_anexada: null, sem_cameras_interior: true,
} as unknown as LinhaAnuncio;
/** O draft_data da t2123 até esta mordida: só o que o passo 8 precisa (prepararRascunho + DADOS). */
const DRAFT_HIBRIDO = {
  title: "Rascunho T2123", propertyType: "apartamento", city: "Uberlândia", photos: FOTOS, bedrooms: "2", bathrooms: "1", areaM2: "58", neighborhood: "Santa Mônica",
  minPeriod: "30", monthlyPrice: "3200", garantias: GARANTIAS, confirmados: [],
};
/** As chaves que o assistente grava e que o híbrido não tinha (com os valores da linha e as respostas ainda por dar). */
const CHAVES_DO_ASSISTENTE = {
  description: DESCRICAO, tipoEntrada: "porteiro", internetMbps: "300", privacidade: { semCamerasInterior: true },
  ownershipType: null, availableFrom: "", utilitiesMode: null, utilitiesEstimate: 0, manualProximities: [],
};

/** ORDEM-2166: a base do aceite que o servidor dá ao rascunho antes do draft_data (lida da fonte no teste abaixo). */
const BASE_DO_ACEITE_NO_CARTAO: Partial<FatosAnuncio> =
  /f\.qualificacaoOk = declaracoesDoRascunhoOk\(draftData, f\);\s*f\.aceiteIaOk = false;\s*mapa\.set\(p\.id, fatosDoRascunho\(draftData, f\)\);/.test(
    fonteSemComentarios(readFileSync(new URL("../anuncio/prontidao-servidor.ts", import.meta.url), "utf8")),
  )
    ? { aceiteIaOk: false }
    : {};
/** O cartão: fatosDosImoveis (colunas + tabelas) e, por cima, fatosDoRascunho(draft_data, f). */
function numeroDoCartao(draft: Record<string, unknown>) {
  const f: FatosAnuncio = { ...fatosDaLinha(LINHA, 8, "approved"), confortoFaltam: 0, tipoEntradaOk: true, internetOk: true, qualificacaoOk: false, ...BASE_DO_ACEITE_NO_CARTAO };
  return pendenciasParaPublicar(prontidaoAnuncio(fatosDoRascunho(draft, f)));
}
/** O assistente: o formulário carregado do draft_data (aplicarDraft) e a chamada de novo/page.tsx (todas as chaves). */
function numeroDoAssistente(draft: Record<string, unknown>) {
  const s = (k: string) => (typeof draft[k] === "string" ? (draft[k] as string) : "");
  const tipoEntrada = typeof draft.tipoEntrada === "string" ? draft.tipoEntrada : null;
  const formulario = {
    title: s("title"), street: s("street"), neighborhood: s("neighborhood"), city: s("city"), bathrooms: s("bathrooms"), areaM2: s("areaM2"), minPeriod: s("minPeriod"),
    monthlyPrice: s("monthlyPrice"), garantias: draft.garantias, privacidade: { semCamerasInterior: null, ...(draft.privacidade as object) }, description: s("description"), qual: {},
    videoUrl: "", videoArquivo: null, internetMbps: s("internetMbps"), photos: draft.photos, manualProximities: [], sugeridos: [], ownershipType: null, operacaoRespondida: false,
    availableFrom: s("availableFrom"), utilitiesMode: null, modoConsumoRespondido: false, utilitiesEstimate: 0, confirmados: draft.confirmados, ...(tipoEntrada ? { tipoEntrada } : {}),
  };
  const base: FatosAnuncio = {
    enderecoOk: false, detalhesOk: false, periodoOk: false, fotos: 0, titulo: "", preco: 0, garantiaOk: false, sublocacaoOk: true, privacidadeOk: false, operacao: null,
    documento: "approved", descricao: "", selo: false, video: false, qualificacaoOk: false, tipoEntradaOk: false, internetOk: false, confortoFaltam: 0,
    // E1328 (06/12): o assistente passa SEMPRE o aceite no anúncio novo (aceiteIaOk: editingId ? undefined : aceiteValido).
    aceiteIaOk: aceiteRestaurado(draft.aceiteIa, s("title"), s("description")).marcado,
  };
  return pendenciasParaPublicar(prontidaoAnuncio(fatosDoRascunho(formulario, base)));
}

// ASSERÇÃO ALTERADA (E1356, ORDEM-DUET-2168) — ORDEM-2166: com o aceite do termo da IA na lista dos dois lados (E1328, 06/12), os 64 × 29 de 05/12 são hoje 60 × 28.
test("t2123: o rascunho híbrido do laboratório dá 60 no cartão e 28 no assistente — os números da Pista 3 (05/12: 64 × 29)", () => {
  assert.equal(numeroDoCartao(DRAFT_HIBRIDO).pct, 60);
  assert.equal(numeroDoAssistente(DRAFT_HIBRIDO).pct, 28);
});

test("t2123: onde medem coisas diferentes — as chaves que faltam no draft_data (o cartão lê a coluna; o assistente, o formulário vazio)", () => {
  const cartao = numeroDoCartao(DRAFT_HIBRIDO).prontidao;
  const assistente = numeroDoAssistente(DRAFT_HIBRIDO).prontidao;
  const okDe = (p: typeof cartao) => Object.fromEntries(p.obrigatorios.map((i) => [i.key, i.ok]));
  const oc = okDe(cartao);
  const oa = okDe(assistente);
  const diferentes = [...new Set([...Object.keys(oc), ...Object.keys(oa)])].filter((k) => oc[k] !== oa[k]).sort();
  // Sete itens, todos de chaves que o draft_data híbrido não tinha: a descrição, o tipo de entrada, a internet e a
  // declaração das câmeras (cheios nas colunas, que o cartão lê; vazios no formulário) e as três respostas do E1322
  // (ausentes = fora da conta do cartão; no assistente, por dar).
  assert.deepEqual(diferentes, ["consumo", "descricao", "disponibilidade", "internet", "operacao", "privacidade", "tipo_entrada"]);
  for (const k of ["description", "tipoEntrada", "internetMbps", "privacidade", "ownershipType", "availableFrom", "utilitiesMode"]) {
    assert.ok(!(k in DRAFT_HIBRIDO), `o híbrido não tem ${k}`);
    assert.ok(k in CHAVES_DO_ASSISTENTE, `o assistente grava ${k}`);
  }
});

test("t2123: com o draft_data que o assistente grava, o cartão e o assistente leem o MESMO número (e a mesma lista)", () => {
  const draft = { ...DRAFT_HIBRIDO, ...CHAVES_DO_ASSISTENTE };
  const c = numeroDoCartao(draft);
  const a = numeroDoAssistente(draft);
  assert.equal(c.pct, a.pct);
  assert.equal(c.total, a.total);
  assert.deepEqual(c.etapas.map((e) => e.faltam), a.etapas.map((e) => e.faltam));
  // Confirmar o preço e a garantia (o Continuar do Passo 8) faz o número subir nos dois.
  const confirmado = { ...draft, confirmados: ["preco", "garantia"] };
  assert.ok(numeroDoCartao(confirmado).pct > c.pct);
  assert.equal(numeroDoCartao(confirmado).pct, numeroDoAssistente(confirmado).pct);
});

test("t2123: o assistente passa sempre essas chaves à função (a chamada de novo/page.tsx) e o draft da spec as traz", () => {
  const pagina = fonteSemComentarios(readFileSync(new URL("../../app/(dashboard)/dashboard/imoveis/novo/page.tsx", import.meta.url), "utf8"));
  assert.match(pagina, /title, street, neighborhood, city, bathrooms, areaM2, minPeriod, monthlyPrice, garantias, privacidade, description, qual,/);
  assert.match(pagina, /sugeridos, ownershipType, operacaoRespondida: ownershipType !== null, availableFrom, utilitiesMode, modoConsumoRespondido: utilitiesMode !== null, utilitiesEstimate,/);
  const spec = readFileSync(new URL("../../../tests/e2e/specs/t2123-e614-pronto-anda-ao-confirmar.spec.ts", import.meta.url), "utf8");
  for (const k of Object.keys(CHAVES_DO_ASSISTENTE)) assert.match(spec, new RegExp(`\\b${k}:`), `a spec grava ${k} no draft_data`);
  assert.ok(spec.includes(`const DESCRICAO_DA_LINHA = "${DESCRICAO}";`), "a spec grava a descrição da linha");
  // A linha daqui é a de criarImovelPronto.
  const lab = readFileSync(new URL("../../../tests/e2e/fixtures/laboratorio.ts", import.meta.url), "utf8");
  assert.ok(lab.includes(`description: "${DESCRICAO}",`));
  assert.match(lab, /tipo_entrada: opts\.semTipoEntrada \? null : "porteiro",/);
  assert.match(lab, /internet_mbps: opts\.semInternet \? null : 300,/);
  assert.match(lab, /sem_cameras_interior: !opts\.semDeclaracaoCameras,/);
});

/*
  ORDEM-DUET-2166 (Pista 3, 07/12): a ronda da noite (vigia 47772624522, 390 px) caiu com o cartão em 53 e o assistente
  em 50 — o draft_data da spec (o rascunho de antes de 06/12) não tem a chave aceiteIa. O assistente conta SEMPRE o
  aceite do termo da IA no anúncio novo (14 itens, 8 feitos = 50); o cartão só o contava com a chave no draft_data
  (13 itens = 53). Rascunho que ainda vai publicar não publica sem o aceite: sem a chave, o item conta como por fazer.
*/
test("t2123 (ORDEM-2166): rascunho sem a chave aceiteIa — o cartão conta o aceite por fazer, como o assistente (era 53 × 50)", () => {
  const draft = { ...DRAFT_HIBRIDO, ...CHAVES_DO_ASSISTENTE };
  assert.ok(!("aceiteIa" in draft), "o rascunho da noite não tem a chave");
  const c = numeroDoCartao(draft);
  const a = numeroDoAssistente(draft);
  assert.equal(a.pct, 50, "o assistente da noite: 50");
  assert.equal(c.pct, a.pct, "o cartão lê o mesmo número (era 53)");
  assert.equal(c.total, a.total);
  assert.deepEqual(c.etapas.map((e) => e.faltam), a.etapas.map((e) => e.faltam));
  assert.ok(c.prontidao.obrigatorios.some((i) => i.key === "aceite_ia" && !i.ok), "o aceite por fazer está na lista do cartão");
  const confirmado = { ...draft, confirmados: ["preco", "garantia"] };
  assert.equal(numeroDoCartao(confirmado).pct, numeroDoAssistente(confirmado).pct, "depois de confirmar (era 65 × 61)");
});
