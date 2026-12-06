/*
  E1328 (Cadastro v2, etapa D, Passo 10) — decisão do coordenador de 06/12: a função pendenciasParaPublicar é a fonte
  ÚNICA da lista (cartão, etapas e Revisão) e o protótipo desenha o que ela devolve.
   (1) A frase de cada pendência corrige-se NA função: "Mais {n} fotos (mínimo de {MIN_FOTOS})", e no mesmo formato a
       descrição (antes "pelo menos X, tendo Y"). O mínimo lê-se da constante.
   (2) Um item por pendência; o detalhe do que falta vai dentro do rótulo ("Detalhes: falta o número de banheiros").
   (3) O aceite do termo da IA entra na lista (Passo 10), da mesma fonte no cartão e no assistente.
  node --test (sem alias @).
*/
import assert from "node:assert/strict";
import { test } from "node:test";

import { faixaDocumentoAprovado, fatosDaLinha, fraseDaPendencia, MIN_DESCRICAO, MIN_FOTOS, prontidaoAnuncio, type FatosAnuncio } from "./prontidao.ts";
import { pendenciasParaPublicar } from "./pendencias-para-publicar.ts";
import { fatosDoRascunho } from "./fatos-do-rascunho.ts";
import { aceiteParaRascunho } from "./aceite-ia-rascunho.ts";

const completo = (): FatosAnuncio =>
  fatosDaLinha(
    {
      title: "Apto 2 quartos no Santa Mônica",
      address: "Saraiva",
      city: "Uberlândia",
      bathrooms: 1,
      area_m2: 65,
      min_period_days: 30,
      monthly_price: 2900,
      garantias_aceitas: ["caucao_avista"],
      ownership_type: "own",
      sublease_authorized: true,
      description: "x".repeat(219),
      ready_to_live_badge: false,
      video_url: null,
    },
    8,
    "approved",
  );

const faltam = (f: FatosAnuncio) => pendenciasParaPublicar(prontidaoAnuncio(f)).etapas.flatMap((e) => e.faltam);

test("(1) fotos: 'Mais {n} fotos (mínimo de {MIN_FOTOS})', singular 'Mais 1 foto', o mínimo lido da constante", () => {
  assert.equal(MIN_FOTOS, 8);
  assert.deepEqual(faltam({ ...completo(), fotos: 5 }), ["Mais 3 fotos (mínimo de 8)"]);
  assert.deepEqual(faltam({ ...completo(), fotos: 7 }), ["Mais 1 foto (mínimo de 8)"]);
  assert.deepEqual(faltam({ ...completo(), fotos: 0 }), ["Mais 8 fotos (mínimo de 8)"]);
  assert.deepEqual(faltam({ ...completo(), fotos: 8 }), []);
});

test("(1) descrição no mesmo formato: 'Mais {n} caracteres na descrição (mínimo de {MIN_DESCRICAO})'", () => {
  assert.equal(MIN_DESCRICAO, 60);
  assert.deepEqual(faltam({ ...completo(), descricao: "x".repeat(50) }), ["Mais 10 caracteres na descrição (mínimo de 60)"]);
  assert.deepEqual(faltam({ ...completo(), descricao: "x".repeat(59) }), ["Mais 1 caractere na descrição (mínimo de 60)"]);
  assert.deepEqual(faltam({ ...completo(), descricao: "  " }), ["Mais 60 caracteres na descrição (mínimo de 60)"]);
});

test("(2) detalhes: um item só, com o que falta dentro do rótulo", () => {
  assert.deepEqual(faltam({ ...completo(), detalhesOk: false, detalhesFaltam: ["banheiros"] }), ["Detalhes: falta o número de banheiros"]);
  assert.deepEqual(faltam({ ...completo(), detalhesOk: false, detalhesFaltam: ["area"] }), ["Detalhes: falta a área em m²"]);
  assert.deepEqual(faltam({ ...completo(), detalhesOk: false, detalhesFaltam: ["banheiros", "area"] }), ["Detalhes: faltam os banheiros e a área em m²"]);
  // Sem saber qual (base do editor sem rascunho), os dois faltam.
  assert.deepEqual(faltam({ ...completo(), detalhesOk: false }), ["Detalhes: faltam os banheiros e a área em m²"]);
});

test("(2) detalhes vindos do rascunho e da linha do banco dizem o que falta", () => {
  const base = completo();
  assert.deepEqual(faltam(fatosDoRascunho({ bathrooms: "", areaM2: "40" }, base)), ["Detalhes: falta o número de banheiros"]);
  assert.deepEqual(faltam(fatosDoRascunho({ bathrooms: "1", areaM2: "" }, base)), ["Detalhes: falta a área em m²"]);
  assert.deepEqual(faltam(fatosDoRascunho({ bathrooms: 0, areaM2: 0 }, base)), ["Detalhes: faltam os banheiros e a área em m²"]);
  assert.deepEqual(faltam(fatosDoRascunho({ bathrooms: 2, areaM2: 70 }, base)), []);
  const linha = fatosDaLinha({ title: "Apto", address: "Rua", city: "Uberlândia", bathrooms: 1, area_m2: null, min_period_days: 30, monthly_price: 1, garantias_aceitas: [], ownership_type: "own", sublease_authorized: true, description: "x".repeat(60), ready_to_live_badge: false, video_url: null }, 8, "approved");
  assert.deepEqual(faltam(linha), ["Detalhes: falta a área em m²"]);
});

test("(2) a mesma frase no 'faltam' da prontidão, na faixa do documento aprovado e na função única", () => {
  const p = prontidaoAnuncio({ ...completo(), fotos: 6, detalhesOk: false, detalhesFaltam: ["area"] });
  const pend = pendenciasParaPublicar(p);
  assert.deepEqual(p.faltam, ["Detalhes: falta a área em m²", "Mais 2 fotos (mínimo de 8)"]);
  assert.deepEqual(faixaDocumentoAprovado(p, "draft")?.faltam, p.faltam);
  assert.deepEqual([...pend.etapas.flatMap((e) => e.faltam)].sort(), [...p.faltam].sort());
  for (const i of p.obrigatorios.filter((o) => !o.ok)) assert.ok(p.faltam.includes(fraseDaPendencia(i)), i.key);
  assert.equal(pend.total, p.obrigatorios.filter((o) => !o.ok).length, "um item por pendência");
});

test("(3) o aceite do termo da IA entra na lista, no Passo 10, só quando se sabe dele", () => {
  assert.deepEqual(faltam(completo()), [], "sem o fato (anúncio publicado, rascunho antigo): fora da lista");
  const sem = pendenciasParaPublicar(prontidaoAnuncio({ ...completo(), aceiteIaOk: false }));
  assert.deepEqual(sem.etapas[9].faltam, ["Aceite do termo da IA"]);
  assert.equal(sem.total, 1);
  assert.equal(sem.podePublicar, false);
  const com = pendenciasParaPublicar(prontidaoAnuncio({ ...completo(), aceiteIaOk: true }));
  assert.equal(com.total, 0);
  assert.equal(com.podePublicar, true);
});

test("(3) o cartão lê o aceite do rascunho pela mesma regra do assistente (versão e texto do aceite)", () => {
  const title = "Apto 2 quartos";
  const description = "y".repeat(80);
  const base = completo();
  const aceito = fatosDoRascunho({ title, description, aceiteIa: aceiteParaRascunho(true, title, description) }, base);
  assert.equal(aceito.aceiteIaOk, true);
  const semAceite = fatosDoRascunho({ title, description, aceiteIa: null }, base);
  assert.equal(semAceite.aceiteIaOk, false);
  const mudou = fatosDoRascunho({ title, description: description + " mais", aceiteIa: aceiteParaRascunho(true, title, description) }, base);
  assert.equal(mudou.aceiteIaOk, false, "o texto mudou depois do aceite");
  assert.equal(fatosDoRascunho({ title, description }, base).aceiteIaOk, undefined, "sem a chave: fica o que veio (E556)");
  assert.equal(fatosDoRascunho({ title, description, aceiteIa: null }, base, { publicado: true }).aceiteIaOk, undefined, "o publicado não tem o item");
});

import { readFileSync } from "node:fs";
const ler = (p: string) => readFileSync(new URL(`../../${p}`, import.meta.url), "utf8");

test("(3) o assistente passa o aceite à prontidão e o motivo não o conta duas vezes", () => {
  const pagina = ler("app/(dashboard)/dashboard/imoveis/novo/page.tsx");
  assert.match(pagina, /aceiteIaOk: editingId \? undefined : aceiteValido,/);
  assert.match(pagina, /motivoPublicarTravado\(\{ faltamNaLista, aceitouIa: aceiteValido \|\| completude\.some\(\(i\) => i\.key === "aceite_ia"\),/);
});

test("uma frase só: os três lugares que escrevem a pendência e o reativar usam fraseDaPendencia", () => {
  const prontidao = ler("lib/anuncio/prontidao.ts");
  assert.equal((prontidao.match(/\.map\(fraseDaPendencia\)/g) ?? []).length, 2, "faltam e a faixa do documento aprovado");
  assert.equal((prontidao.match(/\$\{i\.label\} \(\$\{i\.detalhe\}\)/g) ?? []).length, 1, "a frase com o detalhe só dentro de fraseDaPendencia");
  assert.match(ler("lib/anuncio/pendencias-para-publicar.ts"), /\.faltam\.push\(fraseDaPendencia\(item\)\)/);
  assert.match(ler("lib/data/actions.ts"), /rotulo: fraseDaPendencia\(i\),/);
});
