/*
  Peça (b) do item da matrícula (Gerente, 15/12), sobre o #4793: o assistente de cadastro (imoveis/novo) também conta
  as portas do servidor ANTES do "Publicar anúncio" — a matrícula obrigatória (chave MATRICULA_OBRIGATORIA), a foto
  repetida à espera da conferência e a caução em atraso. Diferente do editor, aqui a matrícula pode ser enviada na
  própria tela: o envio conta na hora (estado vivo); o resto vem do servidor, lido ao chegar à Revisão.
  Com a chave desligada, nada muda.
  Roda: node --test --experimental-strip-types src/lib/anuncio/e-matricula-assistente-porta.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";
import { prontidaoAnuncio, type FatosAnuncio } from "./prontidao.ts";
import { portasDoAssistente } from "./portas-do-assistente.ts";

const RAIZ = join(import.meta.dirname, "../../..");
const ler = (f: string) => fonteSemComentarios(readFileSync(join(RAIZ, f), "utf8"));
const PAGINA = "src/app/(dashboard)/dashboard/imoveis/novo/page.tsx";
const ACAO = "src/lib/data/portas-rascunho-actions.ts";

const base: FatosAnuncio = {
  enderecoOk: true,
  detalhesOk: true,
  periodoOk: true,
  fotos: 12,
  titulo: "Apartamento claro perto do metrô",
  preco: 4100,
  garantiaOk: true,
  sublocacaoOk: true,
  privacidadeOk: true,
  documento: "approved",
  descricao: "Apartamento mobiliado, claro, com varanda e internet rápida, a dois minutos do metrô e do mercado do bairro.",
  selo: false,
  video: false,
};

test("MA-1: chave desligada — nada de matrícula; foto repetida e caução vêm do servidor", () => {
  assert.deepEqual(portasDoAssistente({ servidor: null, chaveMatricula: false, enviadaNaTela: false, publicado: false }), {});
  assert.deepEqual(portasDoAssistente({ servidor: null, chaveMatricula: false, enviadaNaTela: true, publicado: false }), {});
  assert.deepEqual(
    portasDoAssistente({ servidor: { fotoRepetidaAberta: true, caucaoDevolucaoPendente: true }, chaveMatricula: false, enviadaNaTela: false, publicado: false }),
    { fotoRepetidaAberta: true, caucaoDevolucaoPendente: true },
  );
});

test("MA-2: chave ligada — a matrícula é porta desde o primeiro passo; o envio na tela abre-a na hora", () => {
  // Antes de o rascunho existir (sem leitura do servidor): a chave basta.
  assert.deepEqual(portasDoAssistente({ servidor: null, chaveMatricula: true, enviadaNaTela: false, publicado: false }), {
    matriculaObrigatoria: true,
    matriculaEnviada: false,
  });
  assert.deepEqual(portasDoAssistente({ servidor: null, chaveMatricula: true, enviadaNaTela: true, publicado: false }), {
    matriculaObrigatoria: true,
    matriculaEnviada: true,
  });
  // Enviada antes (o servidor sabe), não nesta visita.
  assert.equal(portasDoAssistente({ servidor: { matriculaObrigatoria: true, matriculaEnviada: true }, chaveMatricula: true, enviadaNaTela: false, publicado: false }).matriculaEnviada, true);
  // O servidor ainda não a ligou ao rascunho, mas foi enviada nesta tela.
  assert.equal(portasDoAssistente({ servidor: { matriculaObrigatoria: true, matriculaEnviada: false }, chaveMatricula: true, enviadaNaTela: true, publicado: false }).matriculaEnviada, true);
});

test("MA-3: anúncio já publicado (edição pelo assistente): nenhuma porta nova", () => {
  assert.deepEqual(portasDoAssistente({ servidor: { fotoRepetidaAberta: true }, chaveMatricula: true, enviadaNaTela: false, publicado: true }), {});
});

test("MA-4: a prontidão do assistente não publica com a matrícula por enviar, e publica depois de enviada", () => {
  const falta = prontidaoAnuncio({ ...base, ...portasDoAssistente({ servidor: null, chaveMatricula: true, enviadaNaTela: false, publicado: false }) });
  assert.equal(falta.podePublicar, false);
  assert.ok(falta.faltam.some((f) => /matr[íi]cula/i.test(f)), JSON.stringify(falta.faltam));
  const ok = prontidaoAnuncio({ ...base, ...portasDoAssistente({ servidor: null, chaveMatricula: true, enviadaNaTela: true, publicado: false }) });
  assert.equal(ok.podePublicar, true);
});

test("MA-5: a página junta as portas aos fatos, marca o envio da matrícula e lê o servidor na Revisão", () => {
  const p = ler(PAGINA);
  assert.match(p, /import \{[^}]*\bportasDoAssistente\b[^}]*\} from "@\/lib\/anuncio\/portas-do-assistente"/);
  assert.match(p, /import \{[^}]*\bportasDoMeuRascunho\b[^}]*\} from "@\/lib\/data\/portas-rascunho-actions"/);
  assert.match(p, /import \{[^}]*\bMATRICULA_OBRIGATORIA\b[^}]*\} from "@\/lib\/flags"/);
  // Os fatos do rascunho levam as portas (dentro do objeto base de fatosDoRascunho).
  const i = p.indexOf("fatosDoRascunho(");
  const fim = p.indexOf("{ publicado: !!editingId }", i);
  assert.ok(i > 0 && fim > i);
  assert.match(p.slice(i, fim), /\.\.\.portasDoAssistente\(\{\s*servidor: portasLidas,\s*chaveMatricula: MATRICULA_OBRIGATORIA,\s*enviadaNaTela: matriculaEnviadaNaTela,\s*publicado: !!editingId\s*\}\)/);
  // Os dois caminhos de envio da matrícula (Passo 1 e Revisão) marcam o envio.
  for (const fn of ["function aplicarMatricula(", "function aplicarMatriculaNoInicio("]) {
    const a = p.indexOf(fn);
    assert.ok(a > 0, fn);
    assert.match(p.slice(a, a + 300), /setMatriculaEnviadaNaTela\(true\)/, fn);
  }
  // A leitura do servidor: na Revisão, para o imóvel deste rascunho.
  assert.match(p, /if \(step !== ETAPA\.revisao \|\| !imovelId\) return;[\s\S]{0,200}portasDoMeuRascunho\(imovelId\)/);
});

test("MA-6: a ação lê as portas pela MESMA fonte da barreira, só do dono da sessão", () => {
  const a = ler(ACAO);
  assert.match(a, /^"use server";/);
  assert.match(a, /fatosDosImoveis\(supabase, user\.id, \[id\]\)/);
  assert.match(a, /portasDoServidor\(/);
  assert.match(a, /if \(!user\) return null;/);
});
