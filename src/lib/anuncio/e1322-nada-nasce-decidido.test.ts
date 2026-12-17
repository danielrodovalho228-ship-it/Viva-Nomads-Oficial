/* Roda: node --test src/lib/anuncio/e1322-nada-nasce-decidido.test.ts
  E1322 (W-3) — nada nasce decidido em dinheiro, disponibilidade e declarações (especificação do coordenador de 04/12;
  ORDEM-DUET-1863 e ORDEM-DUET-1865). Os cinco campos: preço, caução, disponibilidade, quem opera, consumo estimado.
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";
import { REGRA_CAUCAO, REGRA_CAUCAO_POR_BLOCO } from "../caucao-regra.ts";
import {
  OPCAO_JA_LIVRE,
  PERGUNTA_DISPONIBILIDADE,
  DETALHE_FALTA_DISPONIBILIDADE,
  FALTA_RESPOSTA_OPERACAO,
  ROTULO_FALTA_CONSUMO,
  ROTULO_FALTA_DISPONIBILIDADE,
  ROTULO_FALTA_OPERACAO,
  ROTULO_USAR_SUGESTAO,
  TEXTO_CAUCAO_CADASTRO,
  aceitaSeguroParaGravar,
  colunasDasRespostasDoRascunho,
  julgarRespostas,
  type RespostaJulgada,
  escolhasDeGarantiaNoCadastro,
  garantiasAceitasParaGravar,
  garantiasDoFiltroPublico,
  jaFoiPublicado,
  modoDisponibilidade,
  recusaDasRespostas,
  respostasAoAbrirRascunho,
  seloSeguroVisivel,
  textoSugestaoConsumo,
  textoSugestaoPreco,
} from "./nada-nasce-decidido.ts";
import * as N from "./nada-nasce-decidido.ts";
import { fatosDasRespostas } from "./pendencias-para-publicar.ts";
import { lerRascunhoDoDonoComRepeticao } from "./rascunho-do-dono.ts";
import { DISPONIBILIDADE, PERGUNTA } from "../prototipos/cadastro/textos.ts";
import { fatosDoRascunho } from "./fatos-do-rascunho.ts";
import { prontidaoAnuncio, type FatosAnuncio } from "./prontidao.ts";
import { aceitaGarantia } from "../busca/painel-filtros.ts";
import { sinaisDeConfianca, statusDisponibilidade, dataDisponivelPublica } from "../imovel-pagina.ts";

const ler = (p: string) => fonteSemComentarios(readFileSync(join(process.cwd(), p), "utf8"));
const NOVO = "src/app/(dashboard)/dashboard/imoveis/novo";
const HOJE = "2026-12-04";

/** Fatos de um rascunho com tudo o resto pronto (só os cinco campos em jogo). */
const BASE: FatosAnuncio = {
  enderecoOk: true, detalhesOk: true, periodoOk: true, fotos: 8, titulo: "Studio no Centro", preco: 0, garantiaOk: false,
  sublocacaoOk: true, privacidadeOk: true, operacao: "own", documento: "approved", descricao: "x".repeat(200), selo: false, video: false,
};

// ── Os textos dados ──
test("textos: caução como informação, sugestão do preço, pergunta da disponibilidade, botão da sugestão", () => {
  // Asserção alterada (revisão: caução lida da constante, com a cláusula por bloco, 11/12)
  assert.equal(TEXTO_CAUCAO_CADASTRO, `Caução: ${REGRA_CAUCAO}; ${REGRA_CAUCAO_POR_BLOCO}.`);
  assert.equal(textoSugestaoPreco("R$ 3.200"), "Sugestão para imóveis parecidos: R$ 3.200");
  assert.equal(PERGUNTA_DISPONIBILIDADE, "A partir de quando o imóvel está livre?");
  assert.equal(OPCAO_JA_LIVRE, "Já está livre");
  assert.equal(ROTULO_USAR_SUGESTAO, "Usar a sugestão");
});

test("textos julgados pelo coordenador (ORDEM-DUET-1868): consumo, faltas, aviso do Passo 10, recusa do servidor", () => {
  assert.equal(textoSugestaoConsumo(2, "R$ 220"), "Sugestão para imóveis com 2 quartos: R$ 220 por mês.");
  assert.equal(textoSugestaoConsumo(1, "R$ 150"), "Sugestão para imóveis com 1 quarto: R$ 150 por mês.");
  assert.equal(ROTULO_FALTA_DISPONIBILIDADE, "Quando o imóvel fica livre");
  assert.equal(DETALHE_FALTA_DISPONIBILIDADE, "Escolha uma data ou “Já está livre”.");
  assert.equal(ROTULO_FALTA_CONSUMO, "Estimativa de consumo");
  assert.equal(ROTULO_FALTA_OPERACAO, "Quem opera o imóvel");
  assert.equal(FALTA_RESPOSTA_OPERACAO, "Para publicar, diga quem opera este imóvel.");
  const item = prontidaoAnuncio({ ...BASE, preco: 2900, disponibilidadeOk: false }).obrigatorios.find((i) => i.key === "disponibilidade");
  assert.equal(item?.detalhe, DETALHE_FALTA_DISPONIBILIDADE);
  assert.match(String(recusaDasRespostas({ jaPublicado: false, ownershipType: null, availableFrom: HOJE, utilitiesMode: "real" })), /^Ainda falta para publicar: Quem opera o imóvel\.$/);
  assert.match(ler(`${NOVO}/etapa-preco.tsx`), /textoSugestaoConsumo\(Number\(p\.bedrooms\) \|\| 1, formatBRL\(p\.sugestaoConsumo\)\)/);
});

// ── Caução: a regra, não uma escolha ──
test("C1 ao gravar sem tocar em nada, garantias_aceitas fica com caucao_avista (com a flag desligada e ligada)", () => {
  for (const flag of [false, true]) {
    assert.deepEqual(garantiasAceitasParaGravar([], flag), ["caucao_avista"]);
    assert.deepEqual(garantiasAceitasParaGravar(undefined, flag), ["caucao_avista"]);
  }
});

test("C2 a interface não escreve a caução: nem pedir, nem tirar, muda o que se grava", () => {
  assert.deepEqual(garantiasAceitasParaGravar(["caucao_avista"], false), ["caucao_avista"]);
  assert.deepEqual(garantiasAceitasParaGravar(["caucao_parcelada"], false), ["caucao_avista"], "a parcelada sai");
  assert.deepEqual(garantiasAceitasParaGravar(["caucao_parcelada", "titulo"], true), ["caucao_avista"]);
});

test("C3 seguro-fiança: só escolhido e com a flag ligada; com a flag desligada não se grava nem o selo sai", () => {
  assert.deepEqual(garantiasAceitasParaGravar(["seguro_fianca"], false), ["caucao_avista"]);
  assert.deepEqual(garantiasAceitasParaGravar(["seguro_fianca"], true), ["caucao_avista", "seguro_fianca"]);
  assert.equal(aceitaSeguroParaGravar(true, false), false);
  assert.equal(aceitaSeguroParaGravar(true, true), true);
  assert.equal(aceitaSeguroParaGravar(undefined, true), false);
  assert.equal(seloSeguroVisivel(true, false), false, "flag desligada: o selo não sai, mesmo com a coluna antiga");
  assert.equal(seloSeguroVisivel(true, true), true);
  assert.equal(seloSeguroVisivel(false, true), false);
});

test("C4 o Passo 8 oferece só o seguro-fiança, e só com a flag ligada; nunca a caução nem a parcelada", () => {
  assert.deepEqual(escolhasDeGarantiaNoCadastro(false), []);
  assert.deepEqual(escolhasDeGarantiaNoCadastro(true).map((g) => g.key), ["seguro_fianca"]);
});

test("C5 a caução parcelada não existe no fechamento: o filtro não a casa (nem num anúncio antigo que a tenha)", () => {
  assert.equal(aceitaGarantia({ garantiasAceitas: ["caucao_parcelada"] }, "caucao_parcelada"), false);
  assert.equal(aceitaGarantia({ garantiasAceitas: ["caucao_avista"] }, "caucao"), true);
});

test("C6 a prontidão deixa de exigir uma garantia marcada: o item 'garantia' fica cumprido pela regra", () => {
  const p = prontidaoAnuncio({ ...BASE, preco: 3200, garantiaOk: false });
  assert.equal(p.obrigatorios.find((i) => i.key === "garantia")?.ok, true);
  assert.equal(p.podePublicar, true);
});

// ── Disponibilidade ──
test("D1 a disponibilidade nasce vazia; 'Já está livre' é a data do dia; hoje ou antes lê-se como livre", () => {
  assert.equal(modoDisponibilidade("", HOJE), "");
  assert.equal(modoDisponibilidade(null, HOJE), "");
  assert.equal(modoDisponibilidade(HOJE, HOJE), "livre");
  assert.equal(modoDisponibilidade("2026-11-01", HOJE), "livre");
  assert.equal(modoDisponibilidade("2027-01-10", HOJE), "data");
});

test("D2 o anúncio público sem disponibilidade declarada não mostra disponibilidade nenhuma", () => {
  assert.equal(statusDisponibilidade(undefined, HOJE), null);
  assert.equal(statusDisponibilidade("", HOJE), null);
  assert.equal(statusDisponibilidade(HOJE, HOJE), "Disponível agora");
  assert.equal(statusDisponibilidade("2027-01-10", HOJE), "Disponível a partir de 10/01/2027");
  assert.ok(!sinaisDeConfianca({ id: "11111111-1111-1111-1111-111111111111" }, HOJE).some((s) => s.tipo === "disponibilidade"));
  // A data calculada pela ocupação (E673) só vale sobre uma data declarada.
  assert.equal(dataDisponivelPublica("2026-12-20", undefined), null);
  assert.equal(dataDisponivelPublica("2026-12-20", "2026-12-01"), "2026-12-20");
  assert.equal(dataDisponivelPublica(null, "2026-12-01"), "2026-12-01");
});

// ── Rascunho que abre (regra 3) ──
test("R1 rascunho com preço e consumo 'sugeridos': voltam vazios, com o valor como sugestão", () => {
  const r = respostasAoAbrirRascunho({ monthlyPrice: "2900", utilitiesEstimate: 250, sugeridos: ["preco", "consumo", "tipo"] });
  assert.equal(r.limparPreco, true);
  assert.equal(r.sugestaoPreco, 2900);
  assert.equal(r.limparConsumo, true);
  assert.equal(r.sugestaoConsumo, 250);
  // ASSERÇÃO ALTERADA (E1435): a marca "tipo" também sai — o tipo só sugerido pela análise volta vazio (limparTipo).
  assert.deepEqual(r.sugeridos, []);
  assert.equal(r.limparTipo, true);
});

test("R2 rascunho com a posse 'own' que nunca foi perguntada: por responder; com a resposta marcada: respondida", () => {
  assert.equal(respostasAoAbrirRascunho({ ownershipType: "own" }).operacao, null);
  assert.equal(respostasAoAbrirRascunho({ ownershipType: "own", operacaoRespondida: true }).operacao, "own");
  assert.equal(respostasAoAbrirRascunho({ ownershipType: "managed", operacaoRespondida: true }).operacao, "managed");
});

test("R3 o mesmo rascunho semeado (posse own por defeito, preço sugerido, sem data) pede as respostas antes de publicar", () => {
  const draft = { monthlyPrice: "2900", sugeridos: ["preco"], ownershipType: "own", availableFrom: "", utilitiesMode: "fixed", utilitiesEstimate: 250 };
  const f = fatosDoRascunho(draft, { ...BASE, preco: 2900 });
  const p = prontidaoAnuncio(f);
  const chaves = p.obrigatorios.filter((i) => !i.ok).map((i) => i.key);
  assert.ok(chaves.includes("preco"), "o preço sugerido conta como não respondido");
  assert.ok(chaves.includes("operacao"), "quem opera");
  assert.ok(chaves.includes("disponibilidade"), "a data por declarar");
  assert.equal(p.podePublicar, false);
});

test("R4 o mesmo anúncio, já publicado, não as pede (a coluna conta como resposta)", () => {
  const draft = { monthlyPrice: "2900", sugeridos: ["preco"], ownershipType: "own", availableFrom: "", utilitiesMode: "fixed", utilitiesEstimate: 250 };
  const p = prontidaoAnuncio(fatosDoRascunho(draft, { ...BASE, preco: 2900 }, { publicado: true }));
  assert.equal(p.podePublicar, true);
  assert.equal(recusaDasRespostas({ jaPublicado: true, ownershipType: "own", availableFrom: null, utilitiesMode: "fixed", utilitiesEstimate: 0 }), null);
});

test("R5 respondido de forma explícita (preço digitado, data, quem opera, consumo): nada falta", () => {
  const draft = { monthlyPrice: "2900", sugeridos: [], ownershipType: "own", operacaoRespondida: true, availableFrom: HOJE, utilitiesMode: "fixed", utilitiesEstimate: 250 };
  const p = prontidaoAnuncio(fatosDoRascunho(draft, { ...BASE, preco: 2900 }));
  assert.deepEqual(p.obrigatorios.filter((i) => !i.ok).map((i) => i.key), []);
});

test("R6 consumo: sugerido sem confirmação falta; 'consumo real' não pede estimativa", () => {
  const falta = (d: Record<string, unknown>) =>
    prontidaoAnuncio(fatosDoRascunho({ monthlyPrice: "2900", ownershipType: "own", operacaoRespondida: true, availableFrom: HOJE, ...d }, { ...BASE, preco: 2900 }))
      .obrigatorios.filter((i) => !i.ok).map((i) => i.key);
  assert.deepEqual(falta({ utilitiesMode: "fixed", utilitiesEstimate: 250, sugeridos: ["consumo"] }), ["consumo"]);
  assert.deepEqual(falta({ utilitiesMode: "fixed", utilitiesEstimate: 0 }), ["consumo"]);
  assert.deepEqual(falta({ utilitiesMode: "real", utilitiesEstimate: 0 }), []);
});

// ── O portão do servidor ──
test("P1 o servidor recusa publicar um anúncio novo sem quem opera, sem data e sem consumo", () => {
  const msg = recusaDasRespostas({ jaPublicado: false, ownershipType: null, availableFrom: "", utilitiesMode: "fixed", utilitiesEstimate: 0 });
  assert.ok(msg && /Quem opera/.test(msg) && /fica livre/.test(msg) && /consumo/.test(msg), String(msg));
  assert.equal(recusaDasRespostas({ jaPublicado: false, ownershipType: "own", availableFrom: HOJE, utilitiesMode: "fixed", utilitiesEstimate: 200 }), null);
  assert.equal(recusaDasRespostas({ jaPublicado: false, ownershipType: "subleased", availableFrom: "2027-01-10", utilitiesMode: "real", utilitiesEstimate: 0 }), null);
});

// ── Estático: o assistente, o servidor e o público ──
test("E1 o assistente: preço e consumo nascem vazios; a sugestão só se grava pelo botão; quem opera nasce sem resposta", () => {
  const pagina = ler(`${NOVO}/page.tsx`);
  assert.doesNotMatch(pagina, /setMonthlyPrice\(String\(r\.valor\)\)/, "a sugestão da região não escreve o preço");
  assert.doesNotMatch(pagina, /setUtilitiesEstimate\(consumoSugerido\(/, "a sugestão do consumo não escreve o valor");
  assert.match(pagina, /useState<Operacao \| null>\(null\)/);
  assert.doesNotMatch(pagina, /caucao_avista: true/, "nenhuma garantia nasce marcada");
  assert.match(pagina, /respostasAoAbrirRascunho\(/);
  assert.match(pagina, /operacaoRespondida: ownershipType !== null/);
  // Regra 3: ao reabrir o rascunho, o preço e o consumo "sugeridos" voltam vazios (o valor antigo passa a sugestão).
  assert.match(pagina, /if \(respostas\.limparPreco\) setMonthlyPrice\(""\);/);
  assert.match(pagina, /if \(respostas\.limparConsumo\) setUtilitiesEstimate\(0\);/);
  assert.match(pagina, /setOwnershipType\(respostas\.operacao\);/);
  const preco = ler(`${NOVO}/etapa-preco.tsx`);
  assert.match(preco, /ROTULO_USAR_SUGESTAO/);
  assert.match(preco, /textoSugestaoPreco\(/);
  // MUDANÇA DECLARADA (E1328, etapa D — Passo 9): a pergunta é o h1 (PERGUNTA[9]) e "Já está livre" a escolha da
  // DisponibilidadeVista (DISPONIBILIDADE.livre) — os mesmos textos; nada escolhido de início.
  assert.equal(PERGUNTA[9], PERGUNTA_DISPONIBILIDADE);
  assert.equal(DISPONIBILIDADE.livre, OPCAO_JA_LIVRE);
  assert.match(preco, /<DisponibilidadeVista/);
  assert.match(preco, /useState<"livre" \| "data" \| null>\(null\)/);
  // Asserção alterada (E1436 fatia 1, 11/12): o cabeçalho de cada etapa é o do mockup e1436.
  // O título do passo é o do mockup e1436 ("Disponibilidade"); a pergunta vira o porquê, e nada vem escolhido.
  assert.match(readFileSync(new URL("./cadastro-e1436.ts", import.meta.url), "utf8"), /titulo: "Disponibilidade",\s*porque: "Diga a partir de quando o imóvel recebe/);
  assert.match(pagina, /pergunta=\{ETAPAS_E1436\[pos\]\.titulo\}/);
});

test("E2 o Passo 8 não tem botão de caução: a caução é TEXTO_CAUCAO_CADASTRO e as escolhas vêm de escolhasDeGarantiaNoCadastro", () => {
  const preco = ler(`${NOVO}/etapa-preco.tsx`);
  assert.match(preco, /TEXTO_CAUCAO_CADASTRO/);
  assert.match(preco, /escolhasDeGarantiaNoCadastro\(\)/);
  assert.doesNotMatch(preco, /GARANTIAS_CADASTRO/);
  assert.doesNotMatch(preco, /caucao_avista/);
});

test("E3 o servidor escreve garantias_aceitas e accepts_insurance pela regra, e recusa publicar sem as respostas", () => {
  const acoes = ler("src/lib/data/actions.ts");
  assert.equal((acoes.match(/garantias_aceitas: garantiasAceitasParaGravar\(input\.garantiasAceitas\)/g) ?? []).length, 2);
  assert.equal((acoes.match(/accepts_insurance: aceitaSeguroParaGravar\(input\.acceptsInsurance\)/g) ?? []).length, 2);
  assert.equal((acoes.match(/recusaDasRespostas\(\{/g) ?? []).length, 2, "createProperty e updateProperty");
  assert.equal((acoes.match(/if \(semRespostas\) return \{ ok: false,/g) ?? []).length, 2, "a recusa devolve o erro nos dois");
});

test("E4 o selo do seguro, a busca e os alertas: o selo pede a flag; a parcelada sai do filtro e dos alertas", () => {
  assert.match(ler("src/app/(public)/imoveis/[id]/property-detail.tsx"), /seloSeguroVisivel\(property\.acceptsInsurance\) && <InsuranceBadge \/>/);
  // Asserção alterada (E1454 fatia 1, 12/12): o "Aceita Seguro-Fiança." mudou-se, com a caução, para o 1º tema do Bom saber
  // ("Caução e pagamento"); continua a pedir a mesma flag.
  assert.match(ler("src/lib/anuncio/resumos-imovel.ts"), /seloSeguroVisivel\(p\.acceptsInsurance\)/);
  const busca = ler("src/app/(public)/buscar/search-client.tsx");
  assert.doesNotMatch(busca, /CAUCAO_PARCELADA_UI/);
  assert.doesNotMatch(busca, /GARANTIAS_FAIXA/);
  const alerta = ler("src/lib/busca/alerta-busca.ts");
  assert.doesNotMatch(alerta, /function aceitaGarantia/, "os alertas usam o aceitaGarantia da busca (uma regra)");
  assert.doesNotMatch(ler("src/lib/faixas.ts"), /CAUCAO_PARCELADA_UI \?/);
});

test("E5 a página pública só mostra a data calculada sobre uma data declarada", () => {
  assert.match(ler("src/components/property/price-card.tsx"), /dataDisponivelPublica\(disponivelDesde, property\.availableFrom\)/);
  // MUDANÇA DECLARADA (Superfície 4, H16 — decisão do Gerente de 07/12): a barra fixa perdeu a linha da data; a única
  // data da página é a do cartão do preço (acima), e a página já não passa data nenhuma à barra.
  assert.doesNotMatch(ler("src/app/(public)/imoveis/[id]/property-detail.tsx"), /availableFrom: dataDisponivelPublica\(/);
});

// ── Deltas da ORDEM-DUET-1866 ──
test("F1 com a flag desligada, o filtro público não oferece o seguro-fiança (nem pela URL nem pelo atalho antigo)", () => {
  assert.deepEqual(garantiasDoFiltroPublico(false).map((g) => g.key), ["caucao"]);
  assert.deepEqual(garantiasDoFiltroPublico(true).map((g) => g.key), ["caucao", "seguro_fianca"]);
  const busca = ler("src/app/(public)/buscar/search-client.tsx");
  assert.match(busca, /const GARANTIAS_FILTRO = garantiasDoFiltroPublico\(\);/);
  assert.doesNotMatch(busca, /= GARANTIAS_PUBLICAS/);
  assert.match(busca, /if \(!gar && GARANTIAS_FILTRO\.some\(\(g\) => g\.key === "seguro_fianca"\) && seguroDaUrlLegada\(/);
});

test("M1 o modo do consumo nasce sem escolha: sem modo, falta o consumo (mesmo com uma estimativa)", () => {
  const falta = (d: Record<string, unknown>) =>
    prontidaoAnuncio(fatosDoRascunho({ monthlyPrice: "2900", ownershipType: "own", operacaoRespondida: true, availableFrom: HOJE, ...d }, { ...BASE, preco: 2900 }))
      .obrigatorios.filter((i) => !i.ok).map((i) => i.key);
  assert.deepEqual(falta({ utilitiesMode: null, utilitiesEstimate: 0, modoConsumoRespondido: false }), ["consumo"]);
  assert.deepEqual(falta({ utilitiesMode: null, utilitiesEstimate: 250, modoConsumoRespondido: false }), ["consumo"]);
  assert.deepEqual(falta({ utilitiesMode: "fixed", utilitiesEstimate: 250, modoConsumoRespondido: true }), []);
  // O modo escolhido não confirma a estimativa sugerida: sem o botão "Usar a sugestão" (nem digitar), continua a faltar.
  assert.deepEqual(falta({ utilitiesMode: "fixed", utilitiesEstimate: 250, modoConsumoRespondido: true, sugeridos: ["consumo"] }), ["consumo"]);
  assert.deepEqual(falta({ utilitiesMode: "real", utilitiesEstimate: 0, modoConsumoRespondido: true }), []);
});

test("M2 ao reabrir: o modo respondido volta; o 'fixo' antigo só conta com a estimativa digitada", () => {
  assert.equal(respostasAoAbrirRascunho({ utilitiesMode: "fixed", utilitiesEstimate: 0, modoConsumoRespondido: true }).modoConsumo, "fixed");
  assert.equal(respostasAoAbrirRascunho({ utilitiesMode: null, modoConsumoRespondido: false }).modoConsumo, null);
  // Rascunhos de antes do delta (sem a marca): o "fixo" era o valor por defeito.
  assert.equal(respostasAoAbrirRascunho({ utilitiesMode: "fixed", utilitiesEstimate: 250, sugeridos: ["consumo"] }).modoConsumo, null);
  assert.equal(respostasAoAbrirRascunho({ utilitiesMode: "fixed", utilitiesEstimate: 0 }).modoConsumo, null);
  assert.equal(respostasAoAbrirRascunho({ utilitiesMode: "fixed", utilitiesEstimate: 250 }).modoConsumo, "fixed");
  assert.equal(respostasAoAbrirRascunho({ utilitiesMode: "real" }).modoConsumo, "real");
});

test("M3 o servidor recusa publicar sem o modo do consumo", () => {
  for (const modo of [null, undefined, ""]) {
    const msg = recusaDasRespostas({ jaPublicado: false, ownershipType: "own", availableFrom: HOJE, utilitiesMode: modo, utilitiesEstimate: 200 });
    assert.ok(msg && /consumo/.test(msg), `modo ${String(modo)}: ${String(msg)}`);
  }
  assert.equal(recusaDasRespostas({ jaPublicado: true, ownershipType: "own", availableFrom: null, utilitiesMode: null, utilitiesEstimate: 0 }), null);
});

test("M4 o assistente: o modo nasce null, grava a marca da resposta e volta pela resposta", () => {
  const pagina = ler(`${NOVO}/page.tsx`);
  assert.match(pagina, /useState<"fixed" \| "real" \| null>\(null\)/);
  assert.doesNotMatch(pagina, /useState<"fixed" \| "real">\("fixed"\)/);
  assert.equal((pagina.match(/modoConsumoRespondido: utilitiesMode !== null/g) ?? []).length, 2, "na prontidão e no rascunho gravado");
  assert.match(pagina, /setUtilitiesMode\(respostas\.modoConsumo\);/);
  assert.ok((pagina.match(/setUtilitiesMode\(null\);/g) ?? []).length >= 1, "Começar outro limpa o modo");
  assert.match(pagina, /utilitiesMode: utilitiesMode \?\? undefined,/, "sem modo, nada vai ao servidor como 'fixo'");
  const preco = ler(`${NOVO}/etapa-preco.tsx`);
  assert.match(preco, /utilitiesMode: "fixed" \| "real" \| null;/);
  assert.match(preco, /\) : p\.utilitiesMode === "real" \? \(/, "o texto do consumo real só com o modo real");
});

// ── ORDEM-DUET-1872: as duas fugas da Pista 3 na 5d590085d ──
/** O elemento JSX `<Nome ... />` (primeiro), para prender o sítio da chamada. */
function elementoJsx(fonte: string, nome: string): string {
  const i = fonte.indexOf(`<${nome}`);
  assert.ok(i >= 0, `<${nome} não encontrado`);
  const fim = fonte.indexOf("/>", i);
  return fonte.slice(i, fim + 2);
}

test("G1 (M14) o anúncio já publicado republica sem as respostas novas — a marca vem de jaFoiPublicado(antes), no sítio da chamada", () => {
  // A regra da marca.
  assert.equal(jaFoiPublicado(null), false, "sem linha anterior: é anúncio novo");
  assert.equal(jaFoiPublicado({ status: "draft" }), false, "rascunho nunca publicado");
  assert.equal(jaFoiPublicado({ status: "active" }), true);
  assert.equal(jaFoiPublicado({ status: "paused" }), true);
  // O caso real: um anúncio ativo antigo, sem data e sem modo do consumo, republica; o rascunho igual fica preso.
  const antigo = { ownershipType: "own", availableFrom: null, utilitiesMode: null, utilitiesEstimate: 0 };
  assert.equal(recusaDasRespostas({ jaPublicado: jaFoiPublicado({ status: "active" }), ...antigo }), null);
  assert.match(String(recusaDasRespostas({ jaPublicado: jaFoiPublicado({ status: "draft" }), ...antigo })), /^Ainda falta para publicar: /);
  // O sítio das chamadas: o updateProperty passa jaFoiPublicado(antes), lido com o status; o createProperty passa false.
  const acoes = ler("src/lib/data/actions.ts");
  const chamadas = [...acoes.matchAll(/recusaDasRespostas\(\{\s*jaPublicado: ([^,]+),/g)].map((m) => m[1]);
  assert.deepEqual(chamadas, ["false", "jaFoiPublicado(antes)"], "createProperty e updateProperty, nesta ordem");
  assert.match(acoes, /const \{ data: antes, error: erroAntes \} = await supabase\.from\("properties"\)\.select\("status, /);
});

test("G2 (X4) a sugestão do consumo no Passo 8 diz os quartos REAIS do imóvel — o sítio da chamada da página", () => {
  // O texto com os quartos reais.
  assert.equal(textoSugestaoConsumo(2, "R$ 220"), "Sugestão para imóveis com 2 quartos: R$ 220 por mês.");
  assert.equal(textoSugestaoConsumo(1, "R$ 150"), "Sugestão para imóveis com 1 quarto: R$ 150 por mês.");
  const pagina = ler(`${NOVO}/page.tsx`);
  // Os quartos são o estado do Passo 2 (o mesmo campo "cadastro-quartos").
  assert.match(pagina, /const \[bedrooms, setBedrooms\] = useState\(""\);/);
  assert.match(elementoJsx(pagina, "EtapaEncontramos"), /\{\.\.\.camposImovel\}/);
  const campos = /const camposImovel = \{([\s\S]*?)\n {2}\};/.exec(pagina)?.[1] ?? "";
  assert.match(campos, /^\s*bedrooms,$/m);
  assert.match(campos, /^\s*setBedrooms,$/m);
  // A chamada do Passo 8 passa esses quartos, e a sugestão em R$ sai dos mesmos quartos.
  assert.equal((pagina.match(/<EtapaPreco\b/g) ?? []).length, 1);
  const preco = elementoJsx(pagina, "EtapaPreco");
  assert.deepEqual(preco.match(/\bbedrooms=\{[^}]*\}/g), ["bedrooms={bedrooms}"]);
  assert.deepEqual(
    preco.match(/\bsugestaoConsumo=\{.*\}$/gm),
    ["sugestaoConsumo={consumoSugestaoAntiga ?? consumoSugerido(Number(bedrooms) || 1)}"],
  );
  // E o Passo 8 escreve o texto com esses quartos.
  assert.match(ler(`${NOVO}/etapa-preco.tsx`), /textoSugestaoConsumo\(Number\(p\.bedrooms\) \|\| 1, formatBRL\(p\.sugestaoConsumo\)\)/);
});

// ── ORDEM-DUET-1881: a barreira do servidor julga o rascunho pelos mesmos dados que o ecrã ──
// O rascunho feito no passo a passo guarda as respostas só no draft_data (as colunas ficam vazias). O editor e a
// prontidão leem-nas de lá (fatosDoRascunho → respostasDoRascunho); a barreira tem de ler o mesmo sítio.
const RASCUNHO_T410 = {
  ownershipType: "own",
  operacaoRespondida: true,
  utilitiesMode: "fixed",
  utilitiesEstimate: 150,
  modoConsumoRespondido: true,
  availableFrom: HOJE,
};
// O que o editor envia de um rascunho do passo a passo: as colunas (vazias nas respostas novas).
const COLUNAS_VAZIAS = { ownershipType: "own", availableFrom: null, utilitiesMode: null, utilitiesEstimate: 0 };

test("R7 rascunho: as respostas do draft_data contam na barreira — o que o ecrã diz respondido, o servidor aceita", () => {
  // O caso da t410 (caso 1): colunas vazias, respostas só no rascunho → publica.
  assert.equal(recusaDasRespostas({ jaPublicado: false, ...COLUNAS_VAZIAS, rascunho: RASCUNHO_T410 }), null);
  // Também quem opera: com a coluna vazia, a resposta do rascunho conta.
  assert.equal(recusaDasRespostas({ jaPublicado: false, ...COLUNAS_VAZIAS, ownershipType: null, rascunho: RASCUNHO_T410 }), null);
  // A mesma leitura que o ecrã: a prontidão do mesmo rascunho não lista nenhuma das três faltas.
  const fatos = fatosDoRascunho(RASCUNHO_T410, { ...BASE, disponibilidadeOk: false, consumoOk: false, operacaoRespondida: false });
  const faltas = prontidaoAnuncio(fatos).faltam;
  for (const r of ["Quando o imóvel fica livre", "Quem opera", "consumo"]) assert.ok(!faltas.some((f) => f.includes(r)), `${r} em ${faltas.join(" · ")}`);
});

test("R8 rascunho a quem falta mesmo a disponibilidade: a barreira recusa, com a lista certa (só o que falta)", () => {
  const { availableFrom: _sem, ...semData } = RASCUNHO_T410;
  void _sem;
  const msg = recusaDasRespostas({ jaPublicado: false, ...COLUNAS_VAZIAS, rascunho: semData });
  assert.equal(msg, "Ainda falta para publicar: Quando o imóvel fica livre.");
  // Sem o modo do consumo no rascunho nem no pedido: falta o consumo, e só ele.
  const { modoConsumoRespondido: _m, utilitiesMode: _u, ...semConsumo } = RASCUNHO_T410;
  void _m; void _u;
  assert.match(String(recusaDasRespostas({ jaPublicado: false, ...COLUNAS_VAZIAS, rascunho: semConsumo })), /^Ainda falta para publicar: [^;]*consumo[^;]*\.$/);
  // Quem opera por responder no rascunho e vazio no pedido: falta só quem opera.
  assert.equal(
    recusaDasRespostas({ jaPublicado: false, ...COLUNAS_VAZIAS, ownershipType: null, rascunho: { ...RASCUNHO_T410, operacaoRespondida: false } }),
    "Ainda falta para publicar: Quem opera o imóvel.",
  );
  // Sem rascunho (anúncio novo pelo createProperty) e sem respostas no pedido: as três faltas, como antes.
  assert.match(String(recusaDasRespostas({ jaPublicado: false, ...COLUNAS_VAZIAS, ownershipType: null, rascunho: null })), /Quem opera.*fica livre.*consumo/);
});

test("R9 o pedido do assistente continua a valer: resposta acabada de dar (rascunho ainda por gravar) publica", () => {
  // O autosave do assistente tem 2 s de espera: o Publicar pode chegar antes de o draft_data ter a data.
  const { availableFrom: _sem, ...semData } = RASCUNHO_T410;
  void _sem;
  assert.equal(recusaDasRespostas({ jaPublicado: false, ownershipType: "own", availableFrom: HOJE, utilitiesMode: "fixed", utilitiesEstimate: 150, rascunho: semData }), null);
  // O anúncio já publicado continua sem pedir nada, com ou sem rascunho.
  assert.equal(recusaDasRespostas({ jaPublicado: true, ...COLUNAS_VAZIAS, rascunho: {} }), null);
});

test("G3 (ORDEM-1881) o updateProperty passa à barreira o draft_data da linha quando ela é rascunho; o createProperty não", () => {
  const acoes = ler("src/lib/data/actions.ts");
  const chamadas = [...acoes.matchAll(/recusaDasRespostas\(\{([\s\S]*?)\}\);/g)].map((m) => m[1]);
  assert.equal(chamadas.length, 2, "createProperty e updateProperty");
  assert.doesNotMatch(chamadas[0], /rascunho:/, "o anúncio novo não tem rascunho gravado");
  assert.match(chamadas[1], /^\s*jaPublicado: jaFoiPublicado\(antes\),/);
  // ORDEM-DUET-1894: o rascunho lido uma vez antes da barreira (G5 prende o leitor único e a escrita na publicação).
  assert.match(chamadas[1], /\n\s*rascunho,\n/);
  // A regra lê o rascunho pela fonte única da prontidão (respostasDoRascunho), dentro de julgarRespostas (o passo interno de pendenciasParaPublicar, ORDEM-DUET-1933).
  const regra = ler("src/lib/anuncio/nada-nasce-decidido.ts");
  assert.match(regra, /function respostasDoRascunhoJulgadas\(d: Record<string, unknown>\): Record<RespostaJulgada, boolean> \{\n  const r = respostasDoRascunho\(d\);/);
  assert.match(regra, /const doRascunho = i\.rascunho \? respostasDoRascunhoJulgadas\(i\.rascunho\) : null;/);
});

// ── ORDEM-DUET-1894: a fonte única da barreira — o editor julga pela mesma função e pelo mesmo leitor; a publicação
// escreve nas colunas as respostas que aceitou do rascunho; a união (pedido OU rascunho) presa resposta a resposta ──

/** Para cada resposta que a barreira julga: o pedido que a dá, e o rascunho que a dá (o resto vazio). */
const SO_PEDIDO: Record<RespostaJulgada, Record<string, unknown>> = {
  operacao: { ownershipType: "own" },
  disponibilidade: { availableFrom: HOJE },
  consumo: { utilitiesMode: "fixed", utilitiesEstimate: 150 },
};
const SO_RASCUNHO: Record<RespostaJulgada, Record<string, unknown>> = {
  operacao: { ownershipType: "own", operacaoRespondida: true },
  disponibilidade: { availableFrom: HOJE },
  consumo: { utilitiesMode: "fixed", utilitiesEstimate: 150, modoConsumoRespondido: true },
};
const PEDIDO_VAZIO = { ownershipType: null, availableFrom: null, utilitiesMode: null, utilitiesEstimate: 0 };
const JULGADAS: RespostaJulgada[] = ["operacao", "disponibilidade", "consumo"];
const ROTULO: Record<RespostaJulgada, string> = { operacao: ROTULO_FALTA_OPERACAO, disponibilidade: ROTULO_FALTA_DISPONIBILIDADE, consumo: ROTULO_FALTA_CONSUMO };

test("U1 (R2, R2c) a união resposta a resposta, dos dois lados: o pedido conta COM rascunho, o rascunho conta sem o pedido", () => {
  for (const r of JULGADAS) {
    const outras = JULGADAS.filter((x) => x !== r);
    // Lado do pedido: há rascunho (com as outras respostas, sem esta) e o pedido dá esta → não falta.
    const rascunhoSemEsta = Object.assign({}, ...outras.map((x) => SO_RASCUNHO[x]));
    const pedidoComEsta = { ...PEDIDO_VAZIO, ...SO_PEDIDO[r] };
    assert.deepEqual(julgarRespostas({ jaPublicado: false, pedido: pedidoComEsta, rascunho: rascunhoSemEsta }), [], `${r}: o pedido conta com rascunho presente`);
    assert.equal(recusaDasRespostas({ jaPublicado: false, ...pedidoComEsta, rascunho: rascunhoSemEsta }), null, `${r}: a barreira aceita pelo pedido`);
    // O mesmo com um rascunho que tem a resposta POR RESPONDER (marca a false / sugerido): o pedido continua a contar.
    const rascunhoPorResponder = { ...rascunhoSemEsta, ...(r === "operacao" ? { ownershipType: "own", operacaoRespondida: false } : r === "consumo" ? { utilitiesMode: null, modoConsumoRespondido: true } : { availableFrom: "" }) };
    assert.deepEqual(julgarRespostas({ jaPublicado: false, pedido: pedidoComEsta, rascunho: rascunhoPorResponder }), [], `${r}: o pedido vence o rascunho por responder`);
    // Lado do rascunho: o pedido não a dá, o rascunho dá → não falta.
    const rascunhoComTodas = Object.assign({}, ...JULGADAS.map((x) => SO_RASCUNHO[x]));
    assert.deepEqual(julgarRespostas({ jaPublicado: false, pedido: PEDIDO_VAZIO, rascunho: rascunhoComTodas }), [], `${r}: o rascunho conta sem o pedido`);
    // Nenhum dos dois: falta esta, e só esta.
    assert.deepEqual(julgarRespostas({ jaPublicado: false, pedido: PEDIDO_VAZIO, rascunho: rascunhoSemEsta }), [r], `${r}: sem pedido nem rascunho, falta`);
    assert.equal(recusaDasRespostas({ jaPublicado: false, ...PEDIDO_VAZIO, rascunho: rascunhoSemEsta }), `Ainda falta para publicar: ${ROTULO[r]}.`);
    // Sem rascunho (anúncio novo): só o pedido decide.
    assert.ok(!julgarRespostas({ jaPublicado: false, pedido: pedidoComEsta, rascunho: null }).includes(r), `${r}: sem rascunho, o pedido basta`);
    assert.ok(julgarRespostas({ jaPublicado: false, pedido: PEDIDO_VAZIO, rascunho: null }).includes(r), `${r}: sem rascunho nem pedido, falta`);
  }
  // O anúncio já publicado: nada falta, com ou sem rascunho.
  assert.deepEqual(julgarRespostas({ jaPublicado: true, pedido: PEDIDO_VAZIO, rascunho: {} }), []);
});

test("U2 a barreira é a fonte única: recusaDasRespostas lê julgarRespostas (o passo interno de pendenciasParaPublicar), e a ordem das faltas é operação, disponibilidade, consumo", () => {
  assert.deepEqual(julgarRespostas({ jaPublicado: false, pedido: PEDIDO_VAZIO, rascunho: null }), ["operacao", "disponibilidade", "consumo"]);
  const regra = ler("src/lib/anuncio/nada-nasce-decidido.ts");
  const corpo = regra.slice(regra.indexOf("export function recusaDasRespostas("), regra.indexOf("\n}\n", regra.indexOf("export function recusaDasRespostas(")));
  assert.match(corpo, /julgarRespostas\(/, "a barreira julga pela fonte única");
  assert.doesNotMatch(corpo, /respostasDoRascunho\(|operacaoValida\(|modoDisponibilidade\(/, "sem uma segunda leitura das respostas na barreira");
});

test("U3 (defeito 2) o que a publicação escreve nas colunas: as respostas aceites do rascunho que o pedido não deu", () => {
  // O caso 1 da t410: o editor manda as colunas vazias (data nula, fixo a 0); o rascunho tem a data e a estimativa de 150.
  assert.deepEqual(colunasDasRespostasDoRascunho({ jaPublicado: false, pedido: { ownershipType: "own", availableFrom: null, utilitiesMode: "fixed", utilitiesEstimate: 0 }, rascunho: RASCUNHO_T410 }), {
    available_from: HOJE,
    utilities_mode: "fixed",
    utilities_estimate: 150,
  });
  // Quem opera só do rascunho: as colunas da operação, pela mesma regra do resto do servidor.
  assert.deepEqual(colunasDasRespostasDoRascunho({ jaPublicado: false, pedido: PEDIDO_VAZIO, rascunho: { ...SO_RASCUNHO.operacao, ownershipType: "managed" } }), {
    ownership_type: "managed",
    sublease_authorized: false,
  });
  // Consumo real no rascunho: grava o modo (a estimativa fica como o pedido a gravou).
  assert.deepEqual(colunasDasRespostasDoRascunho({ jaPublicado: false, pedido: PEDIDO_VAZIO, rascunho: { utilitiesMode: "real", modoConsumoRespondido: true } }), { utilities_mode: "real" });
  // O que o pedido deu, vence: nada a escrever por cima (o update principal já o gravou).
  assert.deepEqual(colunasDasRespostasDoRascunho({ jaPublicado: false, pedido: { ownershipType: "own", availableFrom: "2027-01-10", utilitiesMode: "real", utilitiesEstimate: 0 }, rascunho: RASCUNHO_T410 }), {});
  // Resposta por dar no rascunho (sugerida, por responder): nunca vai para a coluna.
  assert.deepEqual(colunasDasRespostasDoRascunho({ jaPublicado: false, pedido: PEDIDO_VAZIO, rascunho: { ownershipType: "own", operacaoRespondida: false, utilitiesMode: "fixed", utilitiesEstimate: 150, sugeridos: ["consumo"] } }), {});
  // Sem rascunho, ou anúncio já publicado: nada.
  assert.deepEqual(colunasDasRespostasDoRascunho({ jaPublicado: false, pedido: PEDIDO_VAZIO, rascunho: null }), {});
  assert.deepEqual(colunasDasRespostasDoRascunho({ jaPublicado: true, pedido: PEDIDO_VAZIO, rascunho: RASCUNHO_T410 }), {});
});

test("U4 (defeito 1) a prontidão recebe as faltas da fonte única: o caso 3 da t410 (sem data) lista a data e não chega a 100%", () => {
  const { availableFrom: _sem, ...semData } = RASCUNHO_T410;
  void _sem;
  const pend = julgarRespostas({ jaPublicado: false, pedido: { ownershipType: "own", availableFrom: null, utilitiesMode: "fixed", utilitiesEstimate: 0 }, rascunho: semData });
  assert.deepEqual(fatosDasRespostas(pend, false), { operacaoRespondida: true, disponibilidadeOk: false, consumoOk: true });
  const comp = prontidaoAnuncio({ ...BASE, preco: 3200, ...fatosDasRespostas(pend, false) });
  assert.deepEqual(comp.faltam, [`${ROTULO_FALTA_DISPONIBILIDADE} (${DETALHE_FALTA_DISPONIBILIDADE})`]);
  assert.equal(comp.podePublicar, false, "o Publicar fica desligado");
  // Publicado: não se aplica (a coluna conta como resposta) — nenhum dos três fatos.
  assert.deepEqual(fatosDasRespostas([], true), {});
});

test("G4 (defeito 1) o editor julga pela fonte única, com o mesmo pedido que manda ao publicar e o rascunho do mesmo leitor", () => {
  const cli = ler("src/app/(dashboard)/dashboard/imoveis/[id]/editar/editar-client.tsx");
  // ORDEM-DUET-1933: uma chamada só à função única, com os fatos e as respostas (a dobra do ajudante do 4363).
  const m = /const comp = useMemo\(\s*\(\) =>\s*pendenciasParaPublicar\(\{([\s\S]*?)\}\)\.prontidao,\s*\[fatos, property, availableFrom, rascunhoDasRespostas, rascunhoIlegivel,/.exec(cli);
  assert.ok(m, "o editor chama pendenciasParaPublicar");
  const r = m![1].slice(m![1].indexOf("respostas: {"));
  assert.match(r, /jaPublicado: jaFoiPublicado\(property\)/);
  assert.match(r, /pedido: \{ ownershipType: property\.ownershipType, availableFrom: availableFrom \|\| undefined, utilitiesMode: property\.utilitiesMode, utilitiesEstimate: property\.utilitiesEstimate \}/);
  assert.match(r, /rascunho: rascunhoDasRespostas/);
  // O mesmo pedido que o salvar manda ao servidor.
  for (const c of ["ownershipType: property.ownershipType,", "utilitiesMode: property.utilitiesMode,", "utilitiesEstimate: property.utilitiesEstimate,", "availableFrom: availableFrom || undefined,"]) assert.ok(cli.includes(c), c);
  // A página lê o rascunho pelo MESMO leitor da barreira.
  const pag = ler("src/app/(dashboard)/dashboard/imoveis/[id]/editar/page.tsx");
  // ORDEM-DUET-1907: o mesmo leitor, na forma que devolve o erro (a leitura que falha não vira "respondido").
  assert.match(pag, /lerRascunhoDoDonoComRepeticao\(supabase, id\)/, "ORDEM-DUET-1915: o leitor do editor é o que repete a leitura falhada");
  assert.match(pag, /rascunhoDasRespostas=\{/);
});

test("G5 (defeito 2) o updateProperty lê o rascunho UMA vez pelo leitor único, julga com ele e escreve as respostas na publicação", () => {
  const acoes = ler("src/lib/data/actions.ts");
  const up = acoes.slice(acoes.indexOf("export async function updateProperty("));
  // ORDEM-DUET-1907: o mesmo leitor, na forma que devolve o erro; a leitura que falha recusa (rascunhoIlegivel).
  assert.match(up, /const leitura = antes\?\.status === "draft" \? await lerRascunhoDoDonoComErro\(supabase, id\) : \{ rascunho: null, erro: null \};\n\s*const rascunho = leitura\.rascunho;/);
  const chamada = /recusaDasRespostas\(\{([\s\S]*?)\}\);/.exec(up)![1];
  assert.match(chamada, /\n\s*rascunho,\n/);
  // A escrita da publicação leva as colunas das respostas aceites do rascunho, com o mesmo pedido e o mesmo rascunho.
  // ASSERÇÃO ALTERADA (Central, fatia 1b): a mesma escrita, com o "active" e o draft_data zerado só para o já publicado; o
  // anúncio novo grava as respostas nela e vai para a revisão (a aprovação, no banco, põe no ar e zera o draft_data).
  const iniPub = up.indexOf('...(anuncioNovo ? {} : { status: "active", draft_data: null }),');
  assert.ok(iniPub > 0, "a escrita da publicação (status ativo e draft_data zerado, ou as respostas do anúncio novo)");
  const pub = up.slice(iniPub, up.indexOf(".eq(\"owner_id\", user.id);", iniPub));
  assert.match(pub, /\.\.\.colunasDasRespostasDoRascunho\(\{ jaPublicado: jaFoiPublicado\(antes\), pedido: input, rascunho \}\)/);
  assert.doesNotMatch(acoes, /async function draftDataDoImovel\(/, "um só leitor do rascunho");
  // O leitor único: o draft_data pela RPC do dono (só o dono o recebe — 0339), também para o CEP do rascunho.
  const leitor = ler("src/lib/anuncio/rascunho-do-dono.ts");
  assert.match(leitor, /cliente\.rpc\("property_private_details", \{ prop_id: id \}\)/);
  assert.match(acoes, /const d = \(await lerRascunhoDoDono\(supabase, id\)\) \?\? \{\};\n  return cepValido\(typeof d\.cep === "string" \? d\.cep : null\);/);
  // Meus imóveis e o Início leem pelo mesmo leitor.
  assert.match(ler("src/lib/anuncio/prontidao-servidor.ts"), /lerRascunhoDoDono/);
});

// ── ORDEM-DUET-1907 (ronda 2 do 4363): os cinco fugitivos da Pista 3 ──

/** O pedido que o EDITOR manda (as colunas): a operação vem sempre da coluna; data e consumo podem vir vazios. */
const PEDIDO_EDITOR_VAZIO = { ownershipType: null, availableFrom: undefined, utilitiesMode: "fixed", utilitiesEstimate: 0 };

test("U5 (fugitivos 1 e 2) os fatos do editor presos resposta a resposta, como a barreira: cada falta apaga só o seu fato", () => {
  const CHAVE: Record<RespostaJulgada, "operacaoRespondida" | "disponibilidadeOk" | "consumoOk"> = { operacao: "operacaoRespondida", disponibilidade: "disponibilidadeOk", consumo: "consumoOk" };
  assert.deepEqual(fatosDasRespostas([], false), { operacaoRespondida: true, disponibilidadeOk: true, consumoOk: true });
  assert.deepEqual(fatosDasRespostas(JULGADAS, false), { operacaoRespondida: false, disponibilidadeOk: false, consumoOk: false });
  for (const r of JULGADAS) {
    const f = fatosDasRespostas([r], false);
    for (const x of JULGADAS) assert.equal(f[CHAVE[x]], x !== r, `falta ${r}: ${CHAVE[x]} ${x === r ? "false" : "true"}`);
    // E a prontidão do editor lista exatamente esse item e não publica.
    const comp = prontidaoAnuncio({ ...BASE, preco: 3200, ...f });
    assert.equal(comp.podePublicar, false, `falta ${r}: o Publicar desliga`);
    assert.equal(comp.faltam.length, 1, `falta ${r}: um só item`);
    assert.ok(comp.faltam[0].startsWith(ROTULO[r]), `falta ${r}: o item é "${ROTULO[r]}"`);
  }
  // Fugitivo 1 — a operação por responder (coluna sem operação válida, rascunho com a marca a false) não sai respondida.
  const opPorResponder = julgarRespostas({ jaPublicado: false, pedido: PEDIDO_EDITOR_VAZIO, rascunho: { ...SO_RASCUNHO.disponibilidade, ...SO_RASCUNHO.consumo, ownershipType: "own", operacaoRespondida: false } });
  assert.deepEqual(fatosDasRespostas(opPorResponder, false), { operacaoRespondida: false, disponibilidadeOk: true, consumoOk: true });
  // Fugitivo 2 — o consumo: fixo a 0 no pedido e a estimativa só SUGERIDA no rascunho → por responder; real no rascunho → respondido.
  const consumoSugerido = julgarRespostas({ jaPublicado: false, pedido: PEDIDO_EDITOR_VAZIO, rascunho: { ...SO_RASCUNHO.operacao, ...SO_RASCUNHO.disponibilidade, utilitiesMode: "fixed", utilitiesEstimate: 150, sugeridos: ["consumo"] } });
  assert.deepEqual(fatosDasRespostas(consumoSugerido, false), { operacaoRespondida: true, disponibilidadeOk: true, consumoOk: false });
  const consumoModoPorResponder = julgarRespostas({ jaPublicado: false, pedido: PEDIDO_EDITOR_VAZIO, rascunho: { ...SO_RASCUNHO.operacao, ...SO_RASCUNHO.disponibilidade, utilitiesMode: null, modoConsumoRespondido: true } });
  assert.deepEqual(fatosDasRespostas(consumoModoPorResponder, false), { operacaoRespondida: true, disponibilidadeOk: true, consumoOk: false });
  const consumoReal = julgarRespostas({ jaPublicado: false, pedido: PEDIDO_EDITOR_VAZIO, rascunho: { ...SO_RASCUNHO.operacao, ...SO_RASCUNHO.disponibilidade, utilitiesMode: "real", modoConsumoRespondido: true } });
  assert.deepEqual(fatosDasRespostas(consumoReal, false), { operacaoRespondida: true, disponibilidadeOk: true, consumoOk: true });
  // O editor espalha os três fatos da fonte única e nenhum é escrito à mão depois (nada os sobrepõe).
  const cli = ler("src/app/(dashboard)/dashboard/imoveis/[id]/editar/editar-client.tsx");
  const pr = cli.slice(cli.indexOf("prontidaoAnuncio({"), cli.indexOf("}),", cli.indexOf("prontidaoAnuncio({")));
  assert.doesNotMatch(pr, /\b(operacaoRespondida|disponibilidadeOk|consumoOk)\s*:/, "nenhum dos três fatos escrito à mão na prontidão do editor");
});

/** Um rascunho real, com a rua exata e o resto do cadastro (C4: nada disto viaja para o navegador). */
const RASCUNHO_COMPLETO: Record<string, unknown> = {
  ...RASCUNHO_T410,
  street: "Rua Santos Dumont",
  numero: "100",
  complemento: "Apto 12",
  cep: "38400-060",
  enderecoExato: "Rua Santos Dumont, 100, Apto 12",
  exactAddress: "Rua Santos Dumont, 100",
  neighborhood: "Centro",
  title: "Studio no Centro",
  description: "Studio mobiliado",
  monthlyPrice: "3200",
  subleaseAuthorized: true,
  subleaseDoc: [{ path: "dono/autorizacao.pdf" }],
  photos: [{ path: "dono/foto.png" }],
  privacidade: { tipoAcesso: "chave" },
  sugeridos: ["consumo", "preco", "descricao"],
};
const CHAVES_DA_CARGA = ["ownershipType", "operacaoRespondida", "availableFrom", "utilitiesMode", "utilitiesEstimate", "modoConsumoRespondido", "sugeridos"];

test("U6 (fugitivo 3, PRIVACIDADE — C4) a carga do rascunho para o editor: só as chaves de resposta, sem rua nem outros dados", () => {
  const carga = N.chavesDeRespostaDoRascunho(RASCUNHO_COMPLETO)!;
  assert.ok(Object.keys(carga).every((k) => CHAVES_DA_CARGA.includes(k)), `só as chaves da prontidão: ${Object.keys(carga).join(", ")}`);
  const json = JSON.stringify(carga);
  for (const proibido of ["Santos Dumont", "100", "Apto", "38400", "Centro", "Studio", "3200", "autorizacao", "foto", "chave", "descricao", "preco"]) {
    assert.ok(!json.includes(proibido), `a carga não leva "${proibido}"`);
  }
  // Nem por uma chave de resposta com valor de outro tipo (um objeto não viaja; só texto, número, booleano).
  const forjado = N.chavesDeRespostaDoRascunho({ ownershipType: { rua: "Rua X" }, availableFrom: { rua: "Rua X" }, utilitiesMode: ["Rua X"], utilitiesEstimate: { rua: "Rua X" }, sugeridos: [{ rua: "Rua X" }, "consumo"] })!;
  assert.ok(!JSON.stringify(forjado).includes("Rua X"), "valor fora do tipo não viaja");
  // A carga julga igual ao rascunho inteiro (a prontidão não perde nada) — em cada resposta, nos dois sentidos.
  const casos: Record<string, unknown>[] = [RASCUNHO_COMPLETO, { ...RASCUNHO_COMPLETO, operacaoRespondida: false }, { ...RASCUNHO_COMPLETO, availableFrom: "" }, { ...RASCUNHO_COMPLETO, utilitiesMode: "real", sugeridos: [] }, { ...RASCUNHO_COMPLETO, modoConsumoRespondido: false, utilitiesEstimate: 0 }];
  for (const d of casos) {
    for (const pedido of [PEDIDO_VAZIO, PEDIDO_EDITOR_VAZIO]) {
      assert.deepEqual(julgarRespostas({ jaPublicado: false, pedido, rascunho: N.chavesDeRespostaDoRascunho(d) }), julgarRespostas({ jaPublicado: false, pedido, rascunho: d }));
    }
  }
  assert.equal(N.chavesDeRespostaDoRascunho(null), null);
  // A página entrega ao cliente só a carga (nunca o rascunho lido).
  const pag = ler("src/app/(dashboard)/dashboard/imoveis/[id]/editar/page.tsx");
  assert.match(pag, /rascunhoDasRespostas = chavesDeRespostaDoRascunho\(/);
  assert.match(pag, /rascunhoDasRespostas=\{rascunhoDasRespostas\}/);
  assert.doesNotMatch(pag, /draft_data|draftData/, "a página não passa o draft_data por outro nome");
});

test("U7 (fugitivo 4) a publicação grava a autorização de sublocação do rascunho — sublocado fica verdadeiro, não sublocado fica falso", () => {
  const SUB = { ...SO_RASCUNHO.disponibilidade, ...SO_RASCUNHO.consumo, ownershipType: "subleased", operacaoRespondida: true, subleaseAuthorized: true };
  // O editor manda a operação da coluna e a autorização da coluna (falsa): a do rascunho, a que a prontidão aceitou, vai à coluna.
  const doEditor = colunasDasRespostasDoRascunho({ jaPublicado: false, pedido: { ownershipType: "subleased", subleaseAuthorized: false, availableFrom: null, utilitiesMode: "fixed", utilitiesEstimate: 0 }, rascunho: SUB });
  assert.equal(doEditor.sublease_authorized, true, "sublocado com autorização no rascunho → verdadeiro");
  // Sem a operação no pedido: as duas colunas da operação vêm do rascunho (com a autorização).
  const { ownership_type, sublease_authorized } = colunasDasRespostasDoRascunho({ jaPublicado: false, pedido: PEDIDO_VAZIO, rascunho: SUB });
  assert.deepEqual({ ownership_type, sublease_authorized }, { ownership_type: "subleased", sublease_authorized: true });
  // Administrado, igual.
  assert.equal(colunasDasRespostasDoRascunho({ jaPublicado: false, pedido: { ownershipType: "managed", subleaseAuthorized: false }, rascunho: { ...SUB, ownershipType: "managed" } }).sublease_authorized, true);
  // Sublocado sem autorização no rascunho → falso.
  assert.equal(colunasDasRespostasDoRascunho({ jaPublicado: false, pedido: { ownershipType: "subleased", subleaseAuthorized: false }, rascunho: { ...SUB, subleaseAuthorized: false } }).sublease_authorized ?? false, false);
  // Não sublocado (próprio) com uma marca velha de autorização no rascunho → falso, nunca verdadeiro.
  for (const pedido of [{ ownershipType: "own", subleaseAuthorized: false }, PEDIDO_VAZIO]) {
    const c = colunasDasRespostasDoRascunho({ jaPublicado: false, pedido, rascunho: { ...SUB, ownershipType: "own" } });
    assert.equal(c.sublease_authorized ?? false, false, "próprio → falso");
  }
  // O pedido mudou a operação (diferente da do rascunho): a autorização do rascunho era de outra operação — não vai.
  assert.equal("sublease_authorized" in colunasDasRespostasDoRascunho({ jaPublicado: false, pedido: { ownershipType: "subleased", subleaseAuthorized: false }, rascunho: { ...SUB, ownershipType: "managed" } }), false);
  // O operação do rascunho por responder: nada da operação vai à coluna.
  assert.equal("sublease_authorized" in colunasDasRespostasDoRascunho({ jaPublicado: false, pedido: { ownershipType: "subleased", subleaseAuthorized: false }, rascunho: { ...SUB, operacaoRespondida: false } }), false);
  // Já publicado: nada.
  assert.deepEqual(colunasDasRespostasDoRascunho({ jaPublicado: true, pedido: { ownershipType: "subleased" }, rascunho: SUB }), {});
});

test("U8 (fugitivo 5) a leitura do rascunho que falha: a prontidão sabe que falhou e não dá nada por respondido", () => {
  const cheio = { ownershipType: "own", availableFrom: HOJE, utilitiesMode: "real", utilitiesEstimate: 0 };
  // Rascunho ilegível: as três por responder, mesmo com o pedido cheio (não se sabe o que o rascunho diz).
  assert.deepEqual(julgarRespostas({ jaPublicado: false, pedido: cheio, rascunho: null, rascunhoIlegivel: true }), JULGADAS);
  assert.deepEqual(fatosDasRespostas(julgarRespostas({ jaPublicado: false, pedido: cheio, rascunho: null, rascunhoIlegivel: true }), false), { operacaoRespondida: false, disponibilidadeOk: false, consumoOk: false });
  // A barreira recusa com a frase própria (não a lista de faltas, que seria falsa).
  assert.equal(recusaDasRespostas({ jaPublicado: false, ...cheio, rascunho: null, rascunhoIlegivel: true }), N.RECUSA_RASCUNHO_ILEGIVEL);
  assert.ok(typeof N.RECUSA_RASCUNHO_ILEGIVEL === "string" && N.RECUSA_RASCUNHO_ILEGIVEL.length > 0);
  // Já publicado: a coluna conta, a leitura não importa.
  assert.deepEqual(julgarRespostas({ jaPublicado: true, pedido: PEDIDO_VAZIO, rascunho: null, rascunhoIlegivel: true }), []);
  assert.equal(recusaDasRespostas({ jaPublicado: true, ...PEDIDO_VAZIO, rascunho: null, rascunhoIlegivel: true }), null);
  // Sem a marca, igual a antes.
  assert.deepEqual(julgarRespostas({ jaPublicado: false, pedido: cheio, rascunho: null }), []);
  // O editor lê COM o erro, tenta de novo uma vez, e passa a marca à prontidão; o cliente julga com ela e avisa.
  const pag = ler("src/app/(dashboard)/dashboard/imoveis/[id]/editar/page.tsx");
  assert.match(pag, /lerRascunhoDoDonoComRepeticao\(supabase, id\)/, "ORDEM-DUET-1915: o leitor do editor é o que repete a leitura falhada");
  assert.doesNotMatch(pag, /lerRascunhoDoDono\(supabase, id\)/, "o editor não usa o leitor que engole o erro");
  assert.match(pag, /rascunhoIlegivel=\{rascunhoIlegivel\}/);
  const cli = ler("src/app/(dashboard)/dashboard/imoveis/[id]/editar/editar-client.tsx");
  const corpoDaChamada = /const comp = useMemo\(\s*\(\) =>\s*pendenciasParaPublicar\(\{([\s\S]*?)\}\)\.prontidao,\s*\[/.exec(cli)?.[1] ?? "";
  assert.match(corpoDaChamada, /\brascunhoIlegivel,/, "a marca entra na chamada da fonte única (não só nas dependências)");
  assert.match(cli, /data-testid="editor-rascunho-ilegivel"/);
  // A barreira da publicação também: lê com o erro e recusa (nunca publica julgando só pelo pedido).
  const acoes = ler("src/lib/data/actions.ts");
  const up = acoes.slice(acoes.indexOf("export async function updateProperty("));
  assert.match(up, /lerRascunhoDoDonoComErro\(supabase, id\)/);
  const chamada = /recusaDasRespostas\(\{([\s\S]*?)\}\);/.exec(up)![1];
  assert.match(chamada, /rascunhoIlegivel/);
});

// ── Ronda 3 (ORDEM-DUET-1915): o quarto ponto em travas de UNIDADE (o laboratório não sabe provocar um erro de leitura) ──
/** Cliente de mentira: responde à leitura do rascunho pela ordem dada (erro ou draft_data) e conta as chamadas. */
function clienteComRespostas(respostas: ({ erro: unknown } | { draft: Record<string, unknown> | null })[]) {
  let n = 0;
  return {
    get chamadas() {
      return n;
    },
    rpc: async (fn: string, args: Record<string, unknown>) => {
      assert.equal(fn, "property_private_details");
      assert.deepEqual(args, { prop_id: "imovel-1" });
      const r = respostas[Math.min(n++, respostas.length - 1)];
      return "erro" in r ? { data: null, error: r.erro } : { data: [{ draft_data: r.draft }], error: null };
    },
  };
}

test("U9a (ronda 3) a página repete a leitura que falhou: falha→lê usa a segunda; falha→falha marca ilegível; lida à primeira não repete", async () => {
  const ok = { ownershipType: "own", availableFrom: HOJE };
  const c1 = clienteComRespostas([{ erro: { message: "rede" } }, { draft: ok }]);
  const r1 = await lerRascunhoDoDonoComRepeticao(c1, "imovel-1");
  assert.equal(c1.chamadas, 2, "repetiu uma vez");
  assert.equal(r1.erro, null);
  assert.deepEqual(r1.rascunho, ok);
  const c2 = clienteComRespostas([{ erro: { message: "rede" } }, { erro: { message: "rede outra vez" } }]);
  const r2 = await lerRascunhoDoDonoComRepeticao(c2, "imovel-1");
  assert.equal(c2.chamadas, 2, "só uma repetição");
  assert.deepEqual(r2.erro, { message: "rede outra vez" }, "a marca de ilegível é o erro da segunda leitura");
  assert.equal(r2.rascunho, null);
  const c3 = clienteComRespostas([{ draft: ok }]);
  assert.deepEqual((await lerRascunhoDoDonoComRepeticao(c3, "imovel-1")).rascunho, ok);
  assert.equal(c3.chamadas, 1, "lida à primeira, não repete");
  const c4 = clienteComRespostas([{ draft: null }]);
  const r4 = await lerRascunhoDoDonoComRepeticao(c4, "imovel-1");
  assert.equal(c4.chamadas, 1, "sem rascunho não é falha");
  assert.equal(r4.erro, null);
  // A página usa ESTE leitor e passa a marca a partir do erro dele.
  const pag = ler("src/app/(dashboard)/dashboard/imoveis/[id]/editar/page.tsx");
  assert.match(pag, /const leitura = await lerRascunhoDoDonoComRepeticao\(supabase, id\);\s*rascunhoIlegivel = !!leitura\.erro;/);
  assert.doesNotMatch(pag, /lerRascunhoDoDonoComErro\(/, "a repetição vive no leitor, não à mão na página");
});

test("U9b (ronda 3) o aviso aparece: só no rascunho com a leitura falhada, com o texto aprovado; a página do editor desenha-o", () => {
  assert.equal(N.AVISO_RASCUNHO_ILEGIVEL, "Não conseguimos ler as respostas do rascunho agora. Recarregue a página para ver o que falta para publicar.");
  assert.equal(N.RECUSA_RASCUNHO_ILEGIVEL, "Não conseguimos ler as respostas do rascunho agora. Tente publicar de novo em instantes.");
  assert.equal(N.avisoDoRascunho({ rascunhoIlegivel: true, publicado: false }), N.AVISO_RASCUNHO_ILEGIVEL);
  assert.equal(N.avisoDoRascunho({ rascunhoIlegivel: false, publicado: false }), null);
  assert.equal(N.avisoDoRascunho({ rascunhoIlegivel: true, publicado: true }), null, "publicado: a coluna conta, sem aviso");
  const cli = ler("src/app/(dashboard)/dashboard/imoveis/[id]/editar/editar-client.tsx");
  assert.match(cli, /const avisoRascunho = avisoDoRascunho\(\{ rascunhoIlegivel, publicado \}\);/);
  assert.match(cli, /\{avisoRascunho && \(\s*<p className="mt-1 text-sm text-ink" role="status" data-testid="editor-rascunho-ilegivel">\s*\{avisoRascunho\}\s*<\/p>\s*\)\}/);
  assert.doesNotMatch(cli, /AVISO_RASCUNHO_ILEGIVEL/, "o texto chega só pela função");
});

test("U9c (ronda 3) a barreira do servidor honra a marca do leitor e recusa — mesmo com o pedido e o rascunho completos", () => {
  const cheio = { ownershipType: "own", availableFrom: HOJE, utilitiesMode: "fixed", utilitiesEstimate: 150 };
  assert.equal(recusaDasRespostas({ jaPublicado: false, ...cheio, rascunho: RASCUNHO_COMPLETO, rascunhoIlegivel: true }), N.RECUSA_RASCUNHO_ILEGIVEL);
  assert.equal(recusaDasRespostas({ jaPublicado: false, ...cheio, rascunho: RASCUNHO_COMPLETO, rascunhoIlegivel: false }), null, "sem a marca, publica");
  const acoes = ler("src/lib/data/actions.ts");
  const up = acoes.slice(acoes.indexOf("export async function updateProperty("));
  const chamada = /recusaDasRespostas\(\{([\s\S]*?)\}\);/.exec(up)![1];
  assert.match(chamada, /\n\s+rascunhoIlegivel: !!leitura\.erro,\n/, "a marca é o erro da leitura, sem condição a mais");
  assert.match(up, /if \(semRespostas\) return \{ ok: false, id, error: `\$\{semRespostas\} Suas alterações foram salvas\.` \};/);
  assert.ok(up.indexOf("if (semRespostas)") < up.indexOf('status: "active"'), "a recusa vem antes de publicar");
});

test("U10 (ronda 3) a carga leva as chaves da estimativa e do consumo respondido — presas na carga, não no fluxo de publicar", () => {
  assert.deepEqual(N.chavesDeRespostaDoRascunho({ utilitiesEstimate: 150 }), { utilitiesEstimate: 150 });
  assert.deepEqual(N.chavesDeRespostaDoRascunho({ utilitiesEstimate: "150" }), { utilitiesEstimate: 150 }, "crua (texto) chega convertida");
  assert.deepEqual(N.chavesDeRespostaDoRascunho({ modoConsumoRespondido: true }), { modoConsumoRespondido: true });
  assert.deepEqual(N.chavesDeRespostaDoRascunho({ modoConsumoRespondido: false }), { modoConsumoRespondido: false });
  assert.deepEqual(N.chavesDeRespostaDoRascunho({ utilitiesMode: "fixed" }), { utilitiesMode: "fixed" });
  assert.deepEqual(N.chavesDeRespostaDoRascunho({ sugeridos: ["consumo", "x"] }), { sugeridos: ["consumo"] });
  const d = { ownershipType: "own", operacaoRespondida: true, availableFrom: "2026-12-05T10:00", utilitiesMode: "fixed", utilitiesEstimate: 150, modoConsumoRespondido: true, sugeridos: [] };
  assert.deepEqual(N.chavesDeRespostaDoRascunho(d), { ownershipType: "own", operacaoRespondida: true, availableFrom: "2026-12-05", utilitiesMode: "fixed", utilitiesEstimate: 150, modoConsumoRespondido: true, sugeridos: [] });
});
