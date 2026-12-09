/*
  E1360 (ORDEM-DUET-2172, CLASSE A) — o botão "Usar dados do meu imóvel" do Simulador (/dashboard/simulador).
  Causa (reproduzida no laboratório pela t2347): o clique lia `properties[0]`, o anúncio MAIS NOVO de qualquer status. Um
  rascunho mais novo tem monthly_price 0 (o assistente grava 0 enquanto o preço não foi digitado) e não tem condomínio
  nem contas: `Math.round(0) || x.valorMensal` devolvia o valor que já estava (vazio) e o clique não mudava nada, sem
  nenhuma mensagem. A falha da leitura também era engolida (`.catch(() => {})` no useProperties).
  Comportamento certo (fixado aqui): cada clique tem um resultado visível — 1 anúncio com valor mensal preenche; vários
  perguntam qual; nenhum mostra a frase; a falha da leitura mostra a frase e uma linha de diagnóstico.
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { calcularImovel, entradaVazia, type EntradaImovel } from "./calculo-imovel.ts";
import {
  MARCA_DO_ANUNCIO,
  TEXTO_FALHA_LEITURA,
  TEXTO_SEM_ANUNCIO,
  anunciosDaConta,
  anunciosParaSimular,
  campoDoAnuncio,
  lerMeusAnuncios,
  preencherComAnuncio,
  resultadoDoClique,
  type ImovelLido,
} from "./simulador-meu-anuncio.ts";

const ativo: ImovelLido = { id: "a1", title: "Studio Ativo", status: "active", monthlyPrice: 3200, condoFee: 450, utilitiesEstimate: 280 };
const rascunhoSemPreco: ImovelLido = { id: "r1", title: "Rascunho de anúncio", status: "draft", monthlyPrice: 0, utilitiesEstimate: 0 };
const outro: ImovelLido = { id: "b2", title: "Loft do Centro", status: "active", monthlyPrice: 4100, condoFee: 600, utilitiesEstimate: 0 };

test("C1 — a causa: rascunho mais novo sem valor mensal NÃO esconde o anúncio activo (1 anúncio → preenche com ele)", () => {
  // A ordem é a da rota (created_at desc): o rascunho vem primeiro.
  const r = resultadoDoClique({ ok: true, properties: [rascunhoSemPreco, ativo] });
  assert.equal(r.tipo, "preencher");
  assert.equal(r.tipo === "preencher" && r.anuncio.id, "a1");
});

test("C2 — vários anúncios com valor mensal: pergunta qual, com o título de cada um, sem preencher", () => {
  const r = resultadoDoClique({ ok: true, properties: [outro, rascunhoSemPreco, ativo] });
  assert.equal(r.tipo, "escolher");
  assert.deepEqual(r.tipo === "escolher" && r.anuncios.map((a) => [a.id, a.titulo]), [["b2", "Loft do Centro"], ["a1", "Studio Ativo"]]);
});

test("C3 — nenhum anúncio com valor mensal: a frase, nada preenchido", () => {
  for (const properties of [[], [rascunhoSemPreco]]) {
    const r = resultadoDoClique({ ok: true, properties });
    assert.equal(r.tipo, "nenhum");
    assert.equal(r.tipo === "nenhum" && r.texto, TEXTO_SEM_ANUNCIO);
  }
  assert.equal(TEXTO_SEM_ANUNCIO, "Você ainda não tem um anúncio com valor mensal. Preencha os números abaixo.");
});

test("C4 — a leitura falhou: a frase e a linha de diagnóstico (nunca vira 'nenhum')", () => {
  const r = resultadoDoClique({ ok: false, diagnostico: "HTTP 500 — Não foi possível carregar os seus imóveis agora." });
  assert.equal(r.tipo, "falha");
  assert.equal(r.tipo === "falha" && r.texto, TEXTO_FALHA_LEITURA);
  assert.match(r.tipo === "falha" ? r.diagnostico : "", /HTTP 500/);
  assert.equal(TEXTO_FALHA_LEITURA, "Não conseguimos ler o seu anúncio agora. Tente de novo ou preencha os números abaixo.");
});

test("L1 — lerMeusAnuncios: resposta 500, rede caída e corpo sem lista viram falha com diagnóstico; 200 com lista é ok", async () => {
  const resp = (status: number, corpo: unknown) => async () => new Response(JSON.stringify(corpo), { status });
  const r500 = await lerMeusAnuncios(resp(500, { erro: "Não foi possível carregar os seus imóveis agora." }));
  assert.equal(r500.ok, false);
  assert.match(!r500.ok ? r500.diagnostico : "", /500/);
  // Pista 3: o diagnóstico leva a mensagem do servidor (não só o status).
  assert.match(!r500.ok ? r500.diagnostico : "", /HTTP 500 — Não foi possível carregar os seus imóveis agora\./);
  const rRede = await lerMeusAnuncios(async () => { throw new TypeError("Failed to fetch"); });
  assert.equal(rRede.ok, false);
  assert.match(!rRede.ok ? rRede.diagnostico : "", /Failed to fetch/);
  const rSemLista = await lerMeusAnuncios(resp(200, { outra: 1 }));
  assert.equal(rSemLista.ok, false);
  const rOk = await lerMeusAnuncios(resp(200, { properties: [ativo] }));
  assert.equal(rOk.ok, true);
  assert.deepEqual(rOk.ok && rOk.properties.map((p) => p.id), ["a1"]);
});

test("L2 — a leitura do clique pede a rota com exigir=1 (a falha do banco chega como falha, não como lista vazia)", async () => {
  let pedida = "";
  await lerMeusAnuncios(async (url) => { pedida = String(url); return new Response(JSON.stringify({ properties: [] }), { status: 200 }); });
  assert.equal(pedida, "/api/properties/mine?exigir=1");
});

test("V1 — valores preenchidos iguais aos do anúncio escolhido; só os campos que o anúncio tem", () => {
  const base = { ...entradaVazia(), mesesOcupados: 10, contas: 99 };
  const [a] = anunciosParaSimular([ativo]);
  const { entrada, marcados } = preencherComAnuncio(base, a);
  assert.equal(entrada.valorMensal, 3200);
  assert.equal(entrada.condoIptu, 450);
  assert.equal(entrada.contas, 280);
  assert.equal(entrada.mesesOcupados, 10, "o que o anúncio não tem fica como o dono digitou");
  assert.deepEqual(marcados, { valorMensal: 3200, condoIptu: 450, contas: 280 });
  // O anúncio sem contas não apaga as contas digitadas e não marca o campo.
  const [b] = anunciosParaSimular([outro]);
  const p2 = preencherComAnuncio(base, b);
  assert.equal(p2.entrada.contas, 99);
  assert.equal(p2.marcados.contas, undefined);
  assert.equal(p2.entrada.valorMensal, 4100);
  // Pista 3: o mesmo vale para o condomínio — anúncio com condomínio 0 não apaga o digitado nem marca o campo.
  const [c] = anunciosParaSimular([{ ...ativo, id: "c3", condoFee: 0 }]);
  const p3 = preencherComAnuncio({ ...base, condoIptu: 77 }, c);
  assert.equal(p3.entrada.condoIptu, 77);
  assert.equal(p3.marcados.condoIptu, undefined);
});

test("V2 — preenche com o anúncio ESCOLHIDO (não com o primeiro da lista)", () => {
  const lista = anunciosParaSimular([outro, ativo]);
  const escolhido = lista.find((a) => a.id === "a1")!;
  assert.equal(preencherComAnuncio(entradaVazia(), escolhido).entrada.valorMensal, 3200);
});

test("E1 — editável: depois de preencher, o dono muda o número e a marca 'do seu anúncio' sai só desse campo", () => {
  assert.equal(MARCA_DO_ANUNCIO, "do seu anúncio");
  const [a] = anunciosParaSimular([ativo]);
  const { entrada, marcados } = preencherComAnuncio(entradaVazia(), a);
  assert.equal(campoDoAnuncio(entrada, marcados, "valorMensal"), true);
  const editada: EntradaImovel = { ...entrada, valorMensal: 3500 };
  assert.equal(campoDoAnuncio(editada, marcados, "valorMensal"), false);
  assert.equal(campoDoAnuncio(editada, marcados, "condoIptu"), true);
});

test("M1 — a matemática do simulador não muda: mesma entrada, mesma saída de hoje (valores da main bf1150d5f7)", () => {
  const e: EntradaImovel = {
    ...entradaVazia(),
    valorMensal: 3200, condoIptu: 450, contas: 280, mesesOcupados: 10, prazoMedioMeses: 6, investimentoMobilia: 20000,
    reposicaoPct: 10, valorImovel: 400000,
    tradicional: { valorMensal: 2000, mesesVazios: 1, taxaAdmPct: 10, intermediacaoACadaMeses: 12 },
  };
  const hoje = {"pronto":true,"rentabilidade":{"contratosPorAno":1.6666666666666667,"receitaBrutaAnual":32000,"custosAnuais":900,"comissaoAnual":3200,"reposicaoAnual":2000,"assinaturaAnual":0,"receitaLiquidaAnual":25900,"mediaMensal":2158,"rentabilidadeImovel":0.06475},"contratosPorAno":1.6666666666666667,"comparacao":{"premioMensal":1200,"premioPct":0.6,"netMobiliadoAnual":25900,"netVazioAnual":17350,"ganhoAdicionalAnual":8550,"paybackMeses":29,"roiAnual":0.4275,"custosMobiliadoAnual":2900,"acumulado":[{"ano":1,"mobiliado":5900,"vazio":17350},{"ano":2,"mobiliado":31800,"vazio":34700},{"ano":3,"mobiliado":57700,"vazio":52050}],"valorMinimoEmpate":2250,"ocupacaoMinimaEmpate":8,"versusAplicacaoAnual":null},"cenarios":[{"nome":"Conservador","mesesOcupados":8,"liquidaAnual":19240,"ganhoAdicionalAnual":1890},{"nome":"Realista","mesesOcupados":10,"liquidaAnual":25900,"ganhoAdicionalAnual":8550},{"nome":"Otimista","mesesOcupados":12,"liquidaAnual":32560,"ganhoAdicionalAnual":15210}]};
  // ASSERÇÃO ALTERADA (E1361 × E1360, ORDEM-DUET-2176): antes `deepEqual(calcularImovel(e), hoje)` inteiro. O E1361 (#4471)
  // ACRESCENTA campos à saída (payback por cenário, tabela acumulada, quando a mobília se paga); nenhum valor que já existia
  // muda. A trava passa a conferir à letra cada campo da main e deixa os novos de fora (o E1361 trava os dele).
  const soOsDaMain = (atual: unknown, base: unknown): unknown =>
    Array.isArray(base) ? (atual as unknown[]).slice(0, Math.max(base.length, (atual as unknown[]).length)).map((x, i) => soOsDaMain(x, base[i]))
    : base && typeof base === "object" ? Object.fromEntries(Object.keys(base).map((k) => [k, soOsDaMain((atual as Record<string, unknown>)?.[k], (base as Record<string, unknown>)[k])]))
    : atual;
  assert.deepEqual(soOsDaMain(JSON.parse(JSON.stringify(calcularImovel(e, 0.1))), hoje), hoje);
  // Preencher pelo anúncio dá a MESMA conta que digitar os mesmos números.
  const [a] = anunciosParaSimular([ativo]);
  const pelaFicha = preencherComAnuncio({ ...e, valorMensal: 0, condoIptu: 0, contas: 0 }, a).entrada;
  assert.deepEqual(calcularImovel(pelaFicha, 0.1), calcularImovel(e, 0.1));
});

const pagina = readFileSync(new URL("../app/(dashboard)/dashboard/simulador/page.tsx", import.meta.url), "utf8");
const rota = readFileSync(new URL("../app/api/properties/mine/route.ts", import.meta.url), "utf8");

test("S1 — a tela: o botão não depende da lista já carregada, não lê properties[0] e trata os quatro resultados", () => {
  assert.doesNotMatch(pagina, /properties\[0\]/);
  assert.doesNotMatch(pagina, /properties\.length > 0 &&/);
  assert.match(pagina, /lerMeusAnuncios\(/);
  assert.match(pagina, /resultadoDoClique\(/);
  for (const t of ["preencher", "escolher", "nenhum", "falha"]) assert.match(pagina, new RegExp(`"${t}"`), `trata ${t}`);
  // Pista 3: o que a descrição promete e a t2347 não mede — o botão fica desabilitado durante a leitura, e o preenchimento
  // é funcional (o que o dono digitou nos outros campos enquanto a leitura corria fica).
  assert.match(pagina, /disabled=\{lendoAnuncio\}/);
  assert.match(pagina, /setE\(\(x\) => preencherComAnuncio\(x, anuncio\)\.entrada\)/);
  for (const id of ["sim-usar-anuncio", "sim-anuncio-aviso", "sim-anuncio-diagnostico", "sim-anuncio-escolha"]) assert.match(pagina, new RegExp(id));
});

test("S2 — a rota aceita exigir=1 e responde 500 com o erro quando a leitura falha", () => {
  assert.match(rota, /exigir/);
  assert.match(rota, /listMyProperties\(\{ exigir: true \}\)/);
  assert.match(rota, /status: 500/);
});

// Nuance aprovada pelo coordenador (VISITA 2, 09/12): "qualquer estado, com valor mensal > 0"; contas e anúncios apagados
// (E1349) ficam fora; com mais de um imóvel com valor, o simulador pergunta qual — não escolhe sozinho.
test("N1 — qualquer estado com valor mensal > 0 entra (rascunho, ativo, pausado); dois ou mais → pergunta, nunca escolhe", () => {
  const pausado: ImovelLido = { id: "p3", title: "Pausado", status: "paused", monthlyPrice: 2500 };
  const rascunhoComPreco: ImovelLido = { id: "r4", title: "Rascunho com preço", status: "draft", monthlyPrice: 1900 };
  assert.deepEqual(anunciosParaSimular([pausado, rascunhoSemPreco, rascunhoComPreco]).map((a) => a.id), ["p3", "r4"]);
  const r = resultadoDoClique({ ok: true, properties: [pausado, rascunhoComPreco] });
  assert.equal(r.tipo, "escolher", "dois com valor: pergunta");
  assert.equal(resultadoDoClique({ ok: true, properties: [pausado] }).tipo, "preencher");
});

test("N2 — conta apagada (E1349) fica fora: a leitura do simulador não devolve anúncio nenhum", () => {
  // Regra pura: com a marca de conta apagada, nenhum anúncio vai para o simulador (nem os pausados que ficam por contrato).
  assert.deepEqual(anunciosDaConta([ativo, outro], "2026-12-09T10:00:00Z"), []);
  assert.deepEqual(anunciosDaConta([ativo, outro], null).map((p) => p.id), ["a1", "b2"]);
  // A rota do clique (exigir=1) passa a lista por essa regra, com a marca lida do perfil de quem lê.
  assert.match(rota, /const properties = await listMyProperties\(\{ exigir: true \}\);\s*const apagadaEm = await apagadaEmDoLeitor\(\);/);
  assert.match(rota, /NextResponse\.json\(\{ properties: anunciosDaConta\(properties, apagadaEm\) \}\)/);
  const leitor = readFileSync(new URL("./data/conta-apagada.ts", import.meta.url), "utf8");
  assert.match(leitor, /from\("profiles"\)\s*\.select\("apagada_em"\)\s*\.eq\("id", user\.id\)/);
  // Falha ao ler a marca não vira "conta viva": sobe como erro (a rota responde 500, o clique mostra a falha).
  assert.match(leitor, /if \(error\) throw new Error/);
  // Pista 3: a marca lida é a que volta (não um null fixo); null só sem Supabase ou sem sessão — três saídas, nada mais.
  assert.match(leitor, /if \(!supabase\) return null;/);
  assert.match(leitor, /if \(!user\) return null;/);
  assert.match(leitor, /return \(data as [^;]*\)\?\.apagada_em \?\? null;\s*\}\s*$/);
  assert.equal((leitor.match(/\breturn\b/g) ?? []).length, 3, "só as três saídas: sem Supabase, sem sessão, a marca lida");
});
