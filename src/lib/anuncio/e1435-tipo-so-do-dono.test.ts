/*
  E1435 (classe B; regra do coordenador): o tipo do imóvel só nasce da ESCOLHA do dono no Passo 1, ou da correcção
  dele; a análise das fotos nunca escreve o tipo. A regra W-3 antiga ("a foto preenche o tipo vazio") sai.
    T1  trava: a análise não escreve o tipo — a regra que o aplicava deixou de existir, e aplicarSugestao não toca no
        tipo (nem lê o tipo da foto, nem o marca "sugerido");
    T2  varredura: na página do cadastro, todo o setPropertyType vem do dono (o Passo 1), do rascunho/imóvel gravado,
        do recomeço (vazio) ou do rascunho com o tipo só sugerido (vazio) — nenhum outro;
    T3  o rascunho aberto com o tipo marcado "sugerido" (gravado pela regra antiga) volta SEM tipo, para o dono escolher
        no Passo 1; a marca "tipo" sai; sem a marca, o tipo do rascunho fica;
    T4  a página liga a T3: depois de restaurar o tipo do rascunho, limpa-o quando ele era só sugerido;
    T5  o atalho para as fotos sem tipo (a barra do topo, ?etapa=, começar noutro passo): o Passo 1 aparece PENDENTE
        no índice e na lista do que falta — sem tipo, ou com o tipo só sugerido;
    T6  com o tipo escolhido, nada muda (nenhum item a mais, a mesma percentagem); o anúncio já publicado não é julgado;
    T7  a página passa o tipo e as marcas ao mesmo leitor do rascunho (fatosDoRascunho) que o cartão do servidor usa.
  Roda: node --test src/lib/anuncio/e1435-tipo-so-do-dono.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as NND from "./nada-nasce-decidido.ts";
import { fatosDoRascunho } from "./fatos-do-rascunho.ts";
import { prontidaoAnuncio, type FatosAnuncio } from "./prontidao.ts";
import { conferenciaAssistente } from "./assistente-dez-etapas.ts";
import { pendenciasParaPublicar } from "./pendencias-para-publicar.ts";
import { indicePassos } from "./indice-passos.ts";

const PAGINA = readFileSync("src/app/(dashboard)/dashboard/imoveis/novo/page.tsx", "utf8");
const corpoDe = (nome: string) => {
  const i = PAGINA.indexOf(nome);
  assert.ok(i >= 0, nome);
  return PAGINA.slice(i, PAGINA.indexOf("\n  }\n", i));
};

const BASE: FatosAnuncio = {
  enderecoOk: true, detalhesOk: true, periodoOk: true, fotos: 8, titulo: "Casa no Santa Mônica", preco: 2900, garantiaOk: true,
  sublocacaoOk: true, privacidadeOk: true, documento: "approved", descricao: "x".repeat(80), selo: false, video: false,
};

test("T1 a análise não escreve o tipo: a regra que o aplicava saiu, e aplicarSugestao não toca no tipo", () => {
  assert.equal("tipoSugeridoParaAplicar" in NND, false, "a regra W-3 antiga (preencher o tipo vazio pela foto) não existe");
  const corpo = corpoDe("function aplicarSugestao(");
  assert.doesNotMatch(corpo, /setPropertyType/, "a análise nunca grava o tipo");
  assert.doesNotMatch(corpo, /marcados\.push\("tipo"\)/, "nem o marca como sugerido");
  assert.doesNotMatch(corpo, /\bd\.tipo\b/, "nem lê o tipo da foto");
});

test("T2 varredura: todo o setPropertyType da página vem do dono, do gravado ou do vazio", () => {
  const chamadas = [...PAGINA.matchAll(/setPropertyType\(([^)]*)\)/g)].map((m) => m[1].trim());
  const permitidas = new Set([
    "v", // o Passo 1 (escolherTipo → camposImovel.setPropertyType)
    "d.propertyType as string", // o rascunho gravado (aplicarDraft)
    'p.propertyType || ""', // o imóvel gravado (editar / rascunho sem draft_data)
    "a.tipo", // "Importar anúncio": o texto que o PRÓPRIO dono colou, lido por regra fixa (importar-anuncio.ts), não a análise
    '""', // o recomeço e o rascunho com o tipo só sugerido
  ]);
  for (const a of chamadas) assert.ok(permitidas.has(a), `setPropertyType(${a}) não é do dono nem do gravado`);
  assert.ok(chamadas.includes('""'));
});

test("T3 o rascunho com o tipo só sugerido volta sem tipo; a marca sai; sem marca, o tipo fica", () => {
  const sug = NND.respostasAoAbrirRascunho({ propertyType: "apartamento", sugeridos: ["tipo", "titulo", "descricao"] });
  assert.equal(sug.limparTipo, true);
  assert.deepEqual(sug.sugeridos, ["titulo", "descricao"]);
  const dono = NND.respostasAoAbrirRascunho({ propertyType: "casa", sugeridos: ["titulo", "descricao"] });
  assert.equal(dono.limparTipo, false);
  assert.deepEqual(dono.sugeridos, ["titulo", "descricao"]);
  assert.equal(NND.respostasAoAbrirRascunho({}).limparTipo, false);
});

test("T4 a página limpa o tipo do rascunho quando ele era só sugerido, depois de o restaurar", () => {
  const corpo = corpoDe("function aplicarDraft(");
  const restaura = corpo.indexOf("if (s(d.propertyType)) setPropertyType(d.propertyType as string);");
  const limpa = corpo.indexOf('if (respostas.limparTipo) setPropertyType("");');
  assert.ok(restaura >= 0 && limpa > restaura, "a limpeza vem depois da restauração");
});

test("T5 sem tipo, ou com o tipo só sugerido: o Passo 1 fica pendente no índice e na lista do que falta", () => {
  for (const d of [{ propertyType: "" }, { propertyType: "apartamento", sugeridos: ["tipo"] }]) {
    const p = prontidaoAnuncio(fatosDoRascunho(d, BASE));
    const item = p.obrigatorios.find((o) => o.key === "tipo");
    assert.ok(item && !item.ok, JSON.stringify(d));
    assert.equal(p.podePublicar, false);
    const pend = pendenciasParaPublicar(p);
    assert.equal(pend.etapas[0].faltam.length, 1, "a falta cai no Passo 1");
    assert.equal(pend.primeiraEtapa, 1);
    const conf = conferenciaAssistente(p);
    assert.equal(conf.itens.find((i) => i.etapa === 1)?.ok, false);
    // O atalho: o dono está nas fotos (posição 1) sem ter passado pelo Passo 1.
    assert.equal(indicePassos(conf, 1, 1)[0].estado, "falta");
  }
});

test("T6 tipo escolhido: nenhum item a mais, a mesma percentagem; o anúncio publicado não é julgado", () => {
  const sem = prontidaoAnuncio(fatosDoRascunho({}, BASE));
  const com = prontidaoAnuncio(fatosDoRascunho({ propertyType: "casa", sugeridos: [] }, BASE));
  assert.equal(com.obrigatorios.some((o) => o.key === "tipo"), false);
  assert.equal(com.pct, sem.pct);
  assert.equal(com.podePublicar, sem.podePublicar);
  const pub = prontidaoAnuncio(fatosDoRascunho({ propertyType: "" }, BASE, { publicado: true }));
  assert.equal(pub.obrigatorios.some((o) => o.key === "tipo"), false);
  assert.equal(indicePassos(conferenciaAssistente(com), 1, 1)[0].estado, "feito");
});

test("T7 a página dá o tipo ao mesmo leitor do rascunho que o cartão usa", () => {
  const i = PAGINA.indexOf("const prontidao = prontidaoAnuncio(");
  const bloco = PAGINA.slice(i, PAGINA.indexOf("{ publicado: !!editingId }", i));
  assert.match(bloco, /fatosDoRascunho\(\s*\{[^}]*\bpropertyType\b/);
  assert.match(bloco, /\bsugeridos\b/);
});
