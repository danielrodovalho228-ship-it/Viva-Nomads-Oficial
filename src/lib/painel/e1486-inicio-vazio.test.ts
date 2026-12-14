/*
  E1486 peça 5 — o primeiro Início do morador, ainda vazio (mockup mockups-onboarding-passos-seguintes.html, 4A/4B):
  nunca uma página vazia — a cena da família, uma frase e os dois caminhos (Procurar imóveis, Publicar pedido de
  moradia). O vazio só aparece quando é VERDADE: o checklist do morador sem favorito/busca e sem pedido, e zero
  decisões, estadias, candidaturas e conversas. Sem leitura (null, checklist ausente), não afirma o vazio.
  Roda: node --test --experimental-strip-types src/lib/painel/e1486-inicio-vazio.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";
import { INICIO_VAZIO_MORADOR, inicioMoradorVazio } from "./inicio-morador-vazio.ts";
import { checklistMorador, type FatosConta } from "../onboarding/ativacao.ts";

const ler = (p: string) => fonteSemComentarios(readFileSync(new URL(`../../../${p}`, import.meta.url), "utf8"));
const fatos = (o: Partial<FatosConta> = {}): FatosConta => ({
  temNome: true, temFoto: false, favoritos: 0, buscasSalvas: 0, pedidosEnviados: 0, imoveis: 0, imoveisAtivos: 0,
  rascunhoComDados: false, rascunhoComFotos: false, rascunhoComValor: false, parceria: "nenhuma", pedidosParceiroAceitos: 0,
  entrouComoDono: false, ...o,
});
const base = { checklists: [checklistMorador(fatos())], decisoes: 0, estadias: 0, candidaturas: 0 as number | null, conversas: 0 as number | null };

test("IV-1 os textos e os destinos do mockup", () => {
  assert.equal(INICIO_VAZIO_MORADOR.lead, "A sua Viva começa aqui.");
  assert.equal(INICIO_VAZIO_MORADOR.titulo, "Ainda não tem nada por aqui");
  assert.equal(INICIO_VAZIO_MORADOR.texto, "Sem favoritos, sem pedidos e sem candidaturas, por enquanto. Encontre a sua próxima moradia ou publique o que procura.");
  assert.deepEqual(INICIO_VAZIO_MORADOR.buscar, { rotulo: "Procurar imóveis", href: "/buscar" });
  assert.deepEqual(INICIO_VAZIO_MORADOR.pedido, { rotulo: "Publicar pedido de moradia", href: "/pedidos/novo" });
});

test("IV-2 vazio de verdade: nada salvo, nada pedido, nada a decidir, nenhuma estadia, candidatura ou conversa", () => {
  assert.equal(inicioMoradorVazio(base), true);
});

test("IV-3 qualquer sinal de uso tira o vazio", () => {
  assert.equal(inicioMoradorVazio({ ...base, checklists: [checklistMorador(fatos({ favoritos: 1 }))] }), false, "favorito");
  assert.equal(inicioMoradorVazio({ ...base, checklists: [checklistMorador(fatos({ buscasSalvas: 1 }))] }), false, "busca salva");
  assert.equal(inicioMoradorVazio({ ...base, checklists: [] }), false, "checklist ausente (ativado ou sem leitura)");
  const semItens = { ...checklistMorador(fatos()), itens: [] };
  assert.equal(inicioMoradorVazio({ ...base, checklists: [semItens] }), false, "item em falta: não afirma");
  assert.equal(inicioMoradorVazio({ ...base, decisoes: 1 }), false, "decisão");
  assert.equal(inicioMoradorVazio({ ...base, estadias: 1 }), false, "estadia");
  assert.equal(inicioMoradorVazio({ ...base, candidaturas: 1 }), false, "candidatura");
  assert.equal(inicioMoradorVazio({ ...base, conversas: 2 }), false, "conversa");
});

test("IV-4 sem leitura não afirma o vazio", () => {
  assert.equal(inicioMoradorVazio({ ...base, candidaturas: null }), false);
  assert.equal(inicioMoradorVazio({ ...base, conversas: null }), false);
});

test("IV-5 a tela: no Início só do morador, o vazio no lugar dos blocos; um só caminho principal", () => {
  const v = ler("src/app/(dashboard)/dashboard/visao-geral-client.tsx");
  assert.match(v, /const vazio = inicioMoradorVazio\(\{ checklists, decisoes: doMorador\.length, estadias: estadiasDoModo\(estadias, "tenant"\)\.length, candidaturas: totalCandidaturas, conversas: totalConversas \}\);/);
  assert.match(v, /\{vazio \? \(\s*<InicioVazioMorador \/>\s*\) : \(\s*<>\s*<CartaoDecisao decisoes=\{doMorador\} \/>/, "o vazio no lugar dos blocos");
  const c = ler("src/components/painel/inicio-vazio-morador.tsx");
  assert.match(c, /data-testid="inicio-morador-vazio"/);
  assert.match(c, /<IlustracaoViva nome="busca"/);
  assert.match(c, /<ButtonLink href=\{INICIO_VAZIO_MORADOR\.buscar\.href\}>/, "Procurar imóveis é o principal");
  assert.match(c, /<ButtonLink href=\{INICIO_VAZIO_MORADOR\.pedido\.href\} variant="outline"/);
});
