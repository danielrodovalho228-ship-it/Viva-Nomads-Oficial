/*
  E1436, fatia 1 — a ordem nova das 10 etapas do cadastro e o esqueleto de cada tela (mockups e1436-cadastro-completo,
  aprovados pelo Daniel em 11/12). Travas do comportamento:
    1. A ordem: Tipo, Endereço, Fotos, Detalhes e comodidades, Regras, Preço, Disponibilidade, Título, Documentos, Revisão
       — nas posições (ETAPA), nos nomes da URL, no mapa de dados e nas telas.
    2. Detalhes e comodidades são UMA etapa (a mesma posição); Documentos é etapa nova, com o documento do imóvel, quem
       opera e as declarações (os itens da prontidão que se resolviam na revisão).
    3. Os textos de cada tela (nome, pílula, título e porquê), palavra por palavra do mockup.
    4. Rascunho gravado na ordem anterior (versão 5) reabre na MESMA etapa, na posição nova; a etapa mais avançada só
       libera o que já foi percorrido.
  Roda: node --test src/lib/anuncio/e1436-fatia1-ordem.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { ETAPA } from "./etapas-ids.ts";
import { ETAPAS, ORDEM_ETAPAS, ULTIMA_ETAPA, VERSAO_ORDEM_ETAPAS, etapaDaUrl, etapaDoRascunho, posMaxDoRascunho, primeiraEtapaIncompleta } from "../etapas-anuncio.ts";
import { ETAPAS_ASSISTENTE, etapaDoItemProntidao } from "./assistente-dez-etapas.ts";
import { TELAS_ASSISTENTE } from "./assistente-telas.ts";
import { ETAPAS_E1436, GUARDADO_AUTOMATICAMENTE, SALVAR_E_SAIR, textoEtapaTopo, textoPilula } from "./cadastro-e1436.ts";
import { prontidaoAnuncio } from "./prontidao.ts";

const ORDEM = ["tipo", "endereco", "fotos", "detalhes", "regras", "preco", "disponibilidade", "descricao", "documentos", "revisao"] as const;

test("1. a ordem nova nas posições, na URL, no mapa de dados e nas telas", () => {
  assert.deepEqual([...ETAPAS], [...ORDEM]);
  ORDEM.forEach((id, pos) => assert.equal(ETAPA[id], pos, id));
  assert.deepEqual([...ORDEM_ETAPAS], [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
  assert.equal(ULTIMA_ETAPA, 9);
  assert.deepEqual(
    ETAPAS_ASSISTENTE.map((e) => [e.n, e.id]),
    ORDEM.map((id, i) => [i + 1, id]),
  );
  assert.deepEqual(
    ETAPAS_E1436.map((e) => e.id),
    [...ORDEM],
  );
  // As telas do assistente real leem a mesma ordem: título e porquê do mockup.
  assert.deepEqual(
    TELAS_ASSISTENTE.map((t) => [t.titulo, t.subtitulo]),
    ETAPAS_E1436.map((e) => [e.titulo, e.porque]),
  );
  // Os nomes curtos da URL do mockup do computador (?etapa=datas, ?etapa=titulo, ?etapa=documentos) e os antigos valem.
  assert.equal(etapaDaUrl("datas"), ETAPA.disponibilidade);
  assert.equal(etapaDaUrl("titulo"), ETAPA.descricao);
  assert.equal(etapaDaUrl("documentos"), 8);
  assert.equal(etapaDaUrl("comodidades"), ETAPA.detalhes);
  assert.equal(etapaDaUrl("endereco"), 1);
});

test("2. detalhes e comodidades numa etapa só; documentos é etapa própria com o que se resolvia na revisão", () => {
  assert.equal(ETAPA.comodidades, ETAPA.detalhes);
  const det = ETAPAS_ASSISTENTE[ETAPA.detalhes];
  for (const k of ["detalhes", "internet", "privacidade", "conforto", "ficha"]) assert.ok(det.prontidao.includes(k), k);
  for (const k of ["operacao", "documento", "sublocacao", "qualificacao", "matricula_atualizada"]) {
    assert.equal(etapaDoItemProntidao(k).id, "documentos", k);
  }
  for (const k of ["aceite_ia", "foto_repetida", "caucao_pendente"]) assert.equal(etapaDoItemProntidao(k).id, "revisao", k);
  // A prontidão (a única regra de "pode publicar") aponta os mesmos itens para a etapa Documentos.
  const p = prontidaoAnuncio({
    enderecoOk: true, detalhesOk: true, periodoOk: true, fotos: 8, titulo: "Casa", preco: 3000, garantiaOk: true, privacidadeOk: true, descricao: "x".repeat(80),
    selo: false, video: false, documento: "none", sublocacaoOk: false, operacaoRespondida: false,
  });
  const etapaDe = (k: string) => [...p.obrigatorios, ...p.opcionais].find((i) => i.key === k)?.etapa;
  for (const k of ["documento", "sublocacao", "operacao"]) assert.equal(etapaDe(k), ETAPA.documentos, k);
});

test("3. os textos de cada tela, do mockup", () => {
  assert.deepEqual(
    ETAPAS_E1436.map((e) => e.nome),
    ["Tipo do imóvel", "Endereço", "Fotos", "Detalhes e comodidades", "Regras da casa", "Preço e custos", "Disponibilidade", "Título e descrição", "Documentos e confiança", "Revisão e publicação"],
  );
  assert.deepEqual(
    ETAPAS_E1436.map((e) => e.pilula),
    ["Tipo", "Endereço", "Fotos", "Detalhes", "Regras", "Preço", "Datas", "Título", "Documentos", "Revisão"],
  );
  assert.equal(ETAPAS_E1436[0].titulo, "Que tipo de imóvel é?");
  assert.equal(ETAPAS_E1436[1].porque, "Conferimos a cidade logo no começo, para você não perder tempo se a Viva ainda não chegou lá.");
  assert.equal(ETAPAS_E1436[2].titulo, "As fotos do imóvel");
  assert.equal(ETAPAS_E1436[5].porque, "O morador vê um valor só, sem surpresa. Aqui você monta esse valor e vê o que fica para você.");
  assert.equal(ETAPAS_E1436[8].titulo, "Documentos e confiança");
  assert.equal(ETAPAS_E1436[9].titulo, "Revise e publique");
  assert.equal(textoEtapaTopo(0), "Etapa 1 de 10 · Tipo do imóvel");
  assert.equal(textoEtapaTopo(8), "Etapa 9 de 10 · Documentos e confiança");
  assert.equal(textoPilula(6, false), "7 · Datas");
  assert.equal(textoPilula(0, true), "Tipo"); // o visto é o ícone (Prompt 47: nenhum emoji na interface)
  assert.equal(SALVAR_E_SAIR, "Salvar e sair");
  assert.equal(GUARDADO_AUTOMATICAMENTE, "Guardado automaticamente");
});

test("4. rascunho da ordem anterior (versão 5) reabre na mesma etapa, na posição nova", () => {
  assert.equal(VERSAO_ORDEM_ETAPAS, 6);
  // Ordem 5: 0 tipo · 1 fotos · 2 endereço · 3 detalhes · 4 comodidades · 5 regras · 6 descrição · 7 preço · 8 datas · 9 revisão.
  const novo = [ETAPA.tipo, ETAPA.fotos, ETAPA.endereco, ETAPA.detalhes, ETAPA.detalhes, ETAPA.regras, ETAPA.descricao, ETAPA.preco, ETAPA.disponibilidade, ETAPA.revisao];
  novo.forEach((esperada, antiga) => assert.equal(etapaDoRascunho({ ordemEtapas: 5, step: antiga }), esperada, `antiga ${antiga}`));
  // Na ordem 5, quem chegou ao Título (6) percorreu tipo..título, não o Preço nem as Datas: libera até as Regras (4).
  assert.equal(posMaxDoRascunho({ ordemEtapas: 5, step: 0, etapaMax: 6 }), ETAPA.regras);
  // Quem chegou à Revisão (9) percorreu tudo.
  assert.equal(posMaxDoRascunho({ ordemEtapas: 5, step: 0, etapaMax: 9 }), ETAPA.revisao);
  // Na ordem nova, vale a gravada.
  assert.equal(etapaDoRascunho({ ordemEtapas: 6, step: 8 }), 8);
  assert.equal(posMaxDoRascunho({ ordemEtapas: 6, step: 2, etapaMax: 7 }), 7);
});

test("4b. a primeira etapa incompleta segue a ordem nova (o endereço antes das fotos, o preço antes do título)", () => {
  assert.equal(primeiraEtapaIncompleta({}), ETAPA.endereco);
  const comEndereco = { street: "Rua A", neighborhood: "Centro", city: "Uberlândia" };
  assert.equal(primeiraEtapaIncompleta(comEndereco), ETAPA.fotos);
  const comDetalhes = { ...comEndereco, photos: Array(8).fill({}), bathrooms: 1, areaM2: 40, maxGuests: 2 };
  assert.equal(primeiraEtapaIncompleta(comDetalhes), ETAPA.preco);
  assert.equal(primeiraEtapaIncompleta({ ...comDetalhes, monthlyPrice: 3000, garantias: { caucao: true } }), ETAPA.descricao);
});

const pagina = readFileSync(new URL("../../app/(dashboard)/dashboard/imoveis/novo/page.tsx", import.meta.url), "utf8");

test("5. a tela: cabeçalho, rodapé (Voltar, Salvar e sair, Continuar), a faixa e a etapa Documentos", () => {
  // O cabeçalho de toda etapa é o do mockup (título e porquê).
  assert.match(pagina, /<CabecalhoPasso[^>]*pergunta=\{ETAPAS_E1436\[pos\]\.titulo\}[^>]*ajuda=\{ETAPAS_E1436\[pos\]\.porque\}/);
  // A barra do topo diz "Etapa N de 10 · Nome".
  assert.match(pagina, /texto=\{textoEtapaTopo\(pos\)\}/);
  // O rodapé leva o "Salvar e sair" e a faixa "Guardado automaticamente", sempre visível.
  assert.match(pagina, /secundario=\{[\s\S]*?onClick=\{\(\) => void salvarESair\(\)\}[\s\S]*?\{SALVAR_E_SAIR\}/);
  // "Salvar e sair": grava o que estiver pendente (com limite de tempo) e, aconteça o que acontecer, vai a Meus imóveis.
  const sair = pagina.slice(pagina.indexOf("async function salvarESair()"), pagina.indexOf("useEffect(", pagina.indexOf("async function salvarESair()")));
  assert.match(sair, /const montar = gravacaoPendenteRef\.current;/);
  assert.match(sair, /if \(montar\) await Promise\.race\(\[saveDraftData\(montar\(\)\), new Promise\(\(r\) => setTimeout\(r, LIMITE_SALVAR_AO_SAIR_MS\)\)\]\);/);
  assert.match(sair, /\} finally \{\s*router\.push\(HREF_SAIR_ASSISTENTE\);\s*\}/);
  assert.match(pagina, /faixa=\{[\s\S]*?data-testid="faixa-guardado"[\s\S]*?\{saveStatus === "error" \? \(\s*textoDoSalvamento\s*\) : \([\s\S]*?<Check [^>]*\/> \{GUARDADO_AUTOMATICAMENTE\}/);
  // A revisão não tem "Voltar" (como no mockup); as outras etapas têm.
  assert.match(pagina, /voltar=\{pos > 0 && pos < ULTIMA_ETAPA \? \{ onClick: voltarEtapa \} : null\}/);
  // A etapa Documentos desenha os blocos que saíram da revisão.
  assert.match(pagina, /step === ETAPA\.documentos && \(/);
  assert.match(pagina, /<EtapaDocumentos\b/);
  // Na etapa 4, os detalhes abrem a primeira parte (com as comodidades por baixo).
  // Asserção alterada (E1436 fatia central, 13/12: o Passo 4 é uma tela só, na ordem do mockup e1436): os detalhes abrem a secção v2-parte-1.
  assert.match(pagina, /data-testid="v2-parte-1">\s*<div className="space-y-6" data-testid="v2-bloco-detalhes">\s*<EtapaDetalhes\b/);
});

test("6. verificar a identidade mora na etapa 9, ao lado do documento (o documento só se confere com a identidade confirmada)", () => {
  const dir = new URL("../../app/(dashboard)/dashboard/imoveis/novo/", import.meta.url);
  const docs = readFileSync(new URL("etapa-documentos.tsx", dir), "utf8");
  const revisar = readFileSync(new URL("etapa-revisar.tsx", dir), "utf8");
  // A etapa 9 traz o grupo fechado "Verificar a identidade" (o mesmo VerificarIdentidade), depois do bloco dos documentos.
  assert.match(docs, /<GruposFechados\s+grupos=\{\[\{\s*id:\s*"identidade",\s*titulo:\s*REVISAO\.grupos\.identidade,/);
  assert.match(docs, /<VerificarIdentidade onConfirmada=\{\(\) => void recarregar\(\)\} \/>/);
  assert.ok(docs.indexOf("<DocumentosVista") < docs.indexOf("<GruposFechados"), "o grupo vem depois do bloco");
  // A revisão já não tem o grupo (uma casa só).
  assert.doesNotMatch(revisar, /VerificarIdentidade/);
  assert.doesNotMatch(revisar, /REVISAO\.grupos\.identidade/);
});
