/*
  E251 — Passo 10 em duas colunas: estado das seções do "Antes de publicar", motivo do botão travado em uma linha,
  os três preços da prévia e as regras de publicar que não mudam.
  Roda: node --test src/lib/anuncio/passo10-colunas.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { motivoPublicarTravado, oQueFaltaParaPublicar, secoesAntesDePublicar, type EntradaSecoes } from "./passo10-colunas.ts";
import { prontidaoAnuncio, type FatosAnuncio } from "./prontidao.ts";
import { conferenciaAssistente, faltamNaConferencia } from "./assistente-dez-etapas.ts";
import { CHAVES_CONFORTO } from "../../config/conforto-minimo.ts";
import { isEligible } from "../qualification.ts";
import { elegibilidadeDoCadastro } from "./requisitos-passo10.ts";
import { rotuloEstadiaMinima } from "../precos.ts";

const ler = (p: string) => readFileSync(new URL(`../../../${p}`, import.meta.url), "utf8");

const BASE: EntradaSecoes = {
  faltaOperacao: "",
  rotuloOperacao: "Sou o proprietário",
  identidade: "ok",
  documento: "aprovado",
  declaracoes: { iptuOk: true, habitavel: true, convencao: "yes" },
  emCondominio: true,
};
const estado = (e: Partial<EntradaSecoes>) => Object.fromEntries(secoesAntesDePublicar({ ...BASE, ...e }).map((s) => [s.id, s.estado]));

test("as quatro seções legais, na ordem do cartão, com ✓ quando feitas", () => {
  const s = secoesAntesDePublicar(BASE);
  assert.deepEqual(s.map((x) => x.id), ["operacao", "identidade", "documento", "declaracoes"]);
  assert.ok(s.every((x) => x.estado === "ok"));
});

test("documento: sem envio, em análise ou para corrigir → falta; o do início aparece como enviado", () => {
  assert.equal(estado({ documento: "nenhum" }).documento, "falta");
  assert.equal(estado({ documento: "revisao" }).documento, "falta");
  assert.equal(estado({ documento: "corrija" }).documento, "falta");
  const inicio = secoesAntesDePublicar({ ...BASE, documento: "revisao", linhaDocumentoInicio: "Documento enviado no início · em análise" });
  assert.equal(inicio.find((x) => x.id === "documento")?.resumo, "Documento enviado no início · em análise");
});

test("declarações: 'Não sei' fica ✓ (publica com pendência); 'Não' é falta; casa e chácara não pedem convenção", () => {
  assert.equal(estado({ declaracoes: { iptuOk: true, habitavel: true, convencao: "unknown" } }).declaracoes, "ok");
  assert.equal(estado({ declaracoes: { iptuOk: true, habitavel: true, convencao: "no" } }).declaracoes, "falta");
  assert.equal(estado({ declaracoes: { iptuOk: true, habitavel: true, convencao: "" } }).declaracoes, "falta");
  assert.equal(estado({ emCondominio: false, declaracoes: { iptuOk: true, habitavel: true, convencao: "" } }).declaracoes, "ok");
  assert.equal(estado({ declaracoes: { iptuOk: false, habitavel: true, convencao: "yes" } }).declaracoes, "falta");
});

test("quem opera: falta com o motivo; identidade nunca segura a publicação", () => {
  assert.equal(estado({ faltaOperacao: "Anexe a autorização" }).operacao, "falta");
  for (const identidade of ["pendente", "em_breve", "sem_cpf", "carregando"] as const) assert.equal(estado({ identidade }).identidade, "aviso");
});

test("E251 (b): a identidade 'a confirmar' tem tom neutro — sem a cor de 'falta' nem âmbar", () => {
  // MUDANÇA DECLARADA (E1328, etapa D — Passo 10): sem o selo "a confirmar" do acordeão; o bloco da identidade do
  // desenho aprovado é título e frase em tom neutro (ink e muted), sem vermelho nem âmbar.
  const vista = ler("src/components/cadastro-v2/etapa-revisao.tsx");
  const bloco = vista.slice(vista.indexOf('data-testid="v2-identidade-revisao"'), vista.indexOf("</section>", vista.indexOf('data-testid="v2-identidade-revisao"')));
  assert.match(bloco, /className="text-lg font-semibold text-ink"/);
  assert.match(bloco, /className="mt-1 text-sm text-muted"/);
  assert.doesNotMatch(bloco, /red-|amber-/);
  const resumo = secoesAntesDePublicar({ ...BASE, identidade: "pendente" }).find((x) => x.id === "identidade")!.resumo;
  assert.doesNotMatch(resumo, /^Falta|falta/);
});

test("E251 (d): 'Estadia mínima (N meses)' na prévia e no cartão de Meus anúncios; 'Total do contrato' fora do anúncio", () => {
  assert.equal(rotuloEstadiaMinima(1), "Estadia mínima (1 mês)");
  assert.equal(rotuloEstadiaMinima(4), "Estadia mínima (4 meses)");
  const cartao = ler("src/app/(dashboard)/dashboard/imoveis/imoveis-client.tsx");
  // Asserção alterada (4420 delta 2, ORDEM-DUET-2006): o cartão do dono mostra o MESMO total da página pública
  // (totalDoCartaoDoDono → totalDoCartao, sem as limpezas únicas), com as limpezas numa linha à parte.
  assert.match(cartao, /estadia: totalDoCartaoDoDono\(p\)\.estadia/);
  assert.match(cartao, /data-testid="anuncio-limpezas-unicas"/);
  assert.doesNotMatch(cartao, /ROTULO_TOTAL_CONTRATO/);
  const revisar = ler("src/app/(dashboard)/dashboard/imoveis/novo/etapa-revisar.tsx");
  assert.doesNotMatch(revisar, /total-contrato|Total do contrato"/);
  assert.doesNotMatch(ler("src/lib/anuncio/passo10-colunas.ts"), /ROTULO_TOTAL_CONTRATO/);
});

test("E260 (b) botão travado: o motivo aponta para a lista de conferência, sem repetir os itens dela", () => {
  assert.equal(motivoPublicarTravado({ faltamNaLista: 0, aceitouIa: true }), null);
  // Asserção alterada (cadastro v2 lote 2, 11/12): o texto aprovado do protótipo (REVISAO.publicarMotivo).
  assert.equal(motivoPublicarTravado({ faltamNaLista: 1, aceitouIa: true }), "Resolva o item acima para publicar.");
  // Asserção alterada (cadastro v2 lote 2, 11/12): o texto aprovado do protótipo (REVISAO.publicarMotivo).
  assert.equal(motivoPublicarTravado({ faltamNaLista: 3, aceitouIa: true }), "Resolva os 3 itens acima para publicar.");
  // O que a lista não mostra (o aceite; as declarações quando ficam fora dela) é dito pelo nome.
  assert.equal(motivoPublicarTravado({ faltamNaLista: 0, aceitouIa: false }), "Falta: aceite do termo da IA");
  // Asserção alterada (cadastro v2 lote 2, 11/12): o texto aprovado do protótipo (REVISAO.publicarMotivo).
  assert.equal(motivoPublicarTravado({ faltamNaLista: 2, aceitouIa: false }), "Resolva os 2 itens acima e o aceite do termo da IA para publicar.");
  assert.equal(motivoPublicarTravado({ faltamNaLista: 0, aceitouIa: false, declaracoesForaDaLista: true }), "Falta: declarações do imóvel e aceite do termo da IA");
  // Nunca o nome de um item da lista (ex.: documento, padrão mínimo).
  const m = motivoPublicarTravado({ faltamNaLista: 4, aceitouIa: true })!;
  assert.doesNotMatch(m, /documento|padrão mínimo|\n/);
});

test("E260 + E598: a lista conta os itens pendentes de cada passo e as pendências da própria Revisão", () => {
  const c = conferenciaAssistente(prontidaoAnuncio({ ...FATOS, documento: "none", confortoFaltam: 2 }));
  assert.equal(faltamNaConferencia(c), c.itens.reduce((n, i) => n + (i.ok ? 0 : i.faltam.length), 0) + c.pendentesNaRevisao.length);
  assert.ok(faltamNaConferencia(c) >= 2);
  assert.equal(faltamNaConferencia(conferenciaAssistente(prontidaoAnuncio(FATOS))), 0);
});

const FATOS: FatosAnuncio = {
  enderecoOk: true, detalhesOk: true, periodoOk: true, fotos: 8, titulo: "Studio no Centro", preco: 3200, garantiaOk: true,
  sublocacaoOk: true, privacidadeOk: true, documento: "approved", descricao: "x".repeat(80), selo: false, video: false, confortoFaltam: 0,
};

test("as regras de publicar não mudam: sem os 12 itens trava; convenção 'Não' trava; 'Não sei' publica", () => {
  // Sem os 12 itens do essencial: a prontidão não publica e o motivo é o padrão mínimo.
  const semConforto = prontidaoAnuncio({ ...FATOS, confortoFaltam: CHAVES_CONFORTO.length });
  assert.equal(semConforto.podePublicar, false);
  assert.deepEqual(oQueFaltaParaPublicar({ completude: semConforto.obrigatorios, declaracoesOk: true, aceitouIa: true }), ["padrão mínimo de conforto"]);
  // Convenção: "Não" bloqueia (isEligible), "Não sei" publica.
  const eleg = (convencao: "no" | "unknown") =>
    isEligible(elegibilidadeDoCadastro({ mobiliado: true, minimoDias: 30, operacaoDeclarada: true, documentoEnviado: true, emCondominio: true, declaracoes: { iptuOk: true, habitavel: true, convencao } }));
  assert.equal(eleg("no"), false);
  assert.equal(eleg("unknown"), true);
  assert.deepEqual(oQueFaltaParaPublicar({ completude: prontidaoAnuncio(FATOS).obrigatorios, declaracoesOk: eleg("no"), aceitouIa: true }), ["declarações do imóvel"]);
  assert.deepEqual(oQueFaltaParaPublicar({ completude: prontidaoAnuncio(FATOS).obrigatorios, declaracoesOk: eleg("unknown"), aceitouIa: true }), []);
});

// Asserção alterada (4420 delta 3, Dúvida 11): o teste "prévia: os três preços (Mensal · Total por mês · Estadia mínima)"
// saiu com precosDaPrevia (apagada). A prévia mostra exatamente a caixa da página (CaixaDoTotal — i3-delta2 P1).
test("prévia: precosDaPrevia não existe mais (a prévia é a caixa da página)", async () => {
  const m = (await import("./passo10-colunas.ts")) as Record<string, unknown>;
  assert.equal(m.precosDaPrevia, undefined);
});

test("tela: duas colunas (lista + prévia fixa), acordeão no lugar, um Publicar com o motivo em uma linha, prévia recolhida no celular", () => {
  // MUDANÇA DECLARADA (E1328, etapa D — Passo 10): a Revisão do desenho aprovado na moldura dos passos 1 a 9 — a coluna
  // do passo e a prévia lateral fixa da página (computador; "Ver prévia" no celular); os blocos sempre à vista (sem
  // acordeão); um Publicar só, no rodapé, com o motivo ao lado (computador) ou logo acima (celular).
  // MUDANÇA DECLARADA (E1328, decisão do coordenador de 06/12): a prévia lateral é a prévia inteira — sem o grupo
  // "Como fica o anúncio" (nem os preços dele) dentro da página.
  const revisar = ler("src/app/(dashboard)/dashboard/imoveis/novo/etapa-revisar.tsx");
  const pagina = ler("src/app/(dashboard)/dashboard/imoveis/novo/page.tsx");
  assert.match(pagina, /data-testid="novo-resumo">\s*<div className="sticky top-24">\{previa\}<\/div>/);
  assert.match(pagina, /motivo=\{pos === ULTIMA_ETAPA && !publishing \? motivoTravado : null\}/);
  assert.equal((pagina.match(/data-testid="publicar-anuncio"/g) ?? []).length, 1);
  assert.match(revisar, /motivo=\{p\.publishing \? null : p\.motivoTravado\}/);
  assert.doesNotMatch(revisar, /REVISAO\.grupos\.anuncio|data-testid="revisao-cartao"|precosDaPrevia\(/);
  assert.match(revisar, /<GruposFechados grupos=\{opcionais\} \/>/);
  // Vocabulário: sem "aluguel", "temporada" ou "comissão" nos textos do Passo 10.
  for (const t of [revisar, ler("src/lib/anuncio/passo10-colunas.ts")]) {
    const textos = [...t.matchAll(/"([^"]{3,})"/g)].map((m) => m[1]).join(" | ");
    assert.doesNotMatch(textos, /aluguel|temporada|comiss/i);
  }
});

test("E251 (b): cada grupo feito da lista de conferência tem 'Editar' que volta ao passo; o pendente segue com 'Resolver'", () => {
  // MUDANÇA DECLARADA (E1328, etapa D — Passo 10): a lista do desenho aprovado só tem os passos com pendência (sem a
  // linha "Editar" dos feitos — voltam-se pela barra do topo); o pendente segue com "Resolver", menos o próprio Passo 10.
  const revisar = ler("src/app/(dashboard)/dashboard/imoveis/novo/etapa-revisar.tsx");
  assert.doesNotMatch(revisar, /conferencia-editar-/);
  // Asserção alterada (etapa 10: um "Resolver" por item, também no Passo 10 — desce ao bloco —, 11/12). O primeiro de cada
  // passo de 1 a 9 guarda o nome de antes (conferencia-resolver-<passo>).
  assert.match(revisar, /\.filter\(\(g\) => g\.itens\.length > 0\)/);
  assert.match(revisar, /data-testid=\{e\.n !== 10 && k === 0 \? `conferencia-resolver-\$\{e\.id\}` : `revisao-resolver-\$\{i\.key\}`\}/);
});

test("varredura 31/10: o motivo do Publicar travado aparece inteiro (quebra a linha, não corta com reticências)", () => {
  // MUDANÇA DECLARADA (E1328, etapa D — Passo 10): o motivo mora na vista partilhada (celular) e no rodapé
  // (computador), em texto corrido que quebra a linha; nenhum dos dois corta.
  const vista = ler("src/components/cadastro-v2/etapa-revisao.tsx");
  const rodape = ler("src/components/cadastro-v2/rodape-cadastro.tsx");
  for (const m of [...vista.matchAll(/<(?:button|p)[^>]*data-testid="v2-publicar-motivo"/g), ...rodape.matchAll(/<p[^>]*data-testid="v2-publicar-motivo-rodape"/g)]) {
    assert.doesNotMatch(m[0], /\btruncate\b|line-clamp|whitespace-nowrap/);
  }
  assert.equal([...vista.matchAll(/data-testid="v2-publicar-motivo"/g)].length, 2);
});
