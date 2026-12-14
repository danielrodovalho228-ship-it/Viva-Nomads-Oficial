/*
  E1494 (14/12) — Conta › Dados.
  (a) O campo CPF nunca diz "Ainda não informado" quando o documento existe ou não foi lido: o texto do campo vazio sai
      de um estado só (lendo / não lido / sem documento / com documento), nunca de um null que mistura "não li" com
      "não tem".
  (b) Ninguém além da própria pessoa e da equipe da Viva é nomeado entre quem vê os dados (sem "parceiro").
  (c) "Baixar meus dados" e "Excluir conta" moram num sítio só (Privacidade, mockup perfil-05): os Dados não têm uma
      segunda porta para eles.
  Roda: node --test --experimental-strip-types src/lib/conta/e1494-dados.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";
import { textoCampoDocumento } from "./dados-documento.ts";
import { SEUS_DADOS_REGRAS } from "./seus-dados-regras.ts";

const ler = (p: string) => fonteSemComentarios(readFileSync(new URL(`../../${p}`, import.meta.url), "utf8"));
const doc = (cpf: string | null) => ({ tipo: "pf" as const, cpf, cnpj: null });

test("D-1 (a): um estado só para o campo do documento", () => {
  assert.deepEqual(textoCampoDocumento(undefined), { valor: "", vazio: "Carregando…" });
  assert.deepEqual(textoCampoDocumento(null), { valor: "", vazio: "Não foi possível ler agora" });
  assert.deepEqual(textoCampoDocumento(doc(null)), { valor: "", vazio: "Ainda não informado" });
  assert.deepEqual(textoCampoDocumento(doc("•••.•••.•••-09")), { valor: "•••.•••.•••-09", vazio: "" });
  assert.deepEqual(textoCampoDocumento({ tipo: "pj", cpf: null, cnpj: "••.•••.•••/0001-••" }), { valor: "••.•••.•••/0001-••", vazio: "" });
});

test("D-1 (a): a tela usa o estado e não fixa 'Ainda não informado' no campo", () => {
  const s = ler("components/account/conta-secoes.tsx");
  const dados = s.slice(s.indexOf("export function DadosPessoais("), s.indexOf("function CampoDados("));
  assert.match(dados, /useState<MeuDocumento \| null \| undefined>\(undefined\)/);
  assert.match(dados, /const campoDoc = textoCampoDocumento\(documento\);/);
  assert.match(dados, /value=\{campoDoc\.valor\} readOnly placeholder=\{campoDoc\.vazio\}/);
  assert.doesNotMatch(dados, /placeholder="Ainda não informado"/);
  assert.match(dados, /\.catch\(\(\) => vivo && setDocumento\(null\)\)/);
});

test("D-2 (b): ninguém de fora (parceiro) entre quem vê os dados", () => {
  const s = ler("components/account/conta-secoes.tsx");
  const tela = [s.slice(s.indexOf("export function DadosPessoais("), s.indexOf("function CampoDados(")), s.slice(s.indexOf("export function DocumentoPessoa("), s.indexOf("export function QueroSerParceiro("))].join("\n");
  assert.doesNotMatch(tela, /parceir/i);
  assert.doesNotMatch(JSON.stringify(SEUS_DADOS_REGRAS), /parceir/i);
});

test("D-3 (c): os Dados não têm segunda porta para baixar ou excluir", () => {
  const regras = ler("components/account/seus-dados-regras.tsx");
  assert.doesNotMatch(regras, /ButtonLink|href=|seus-dados-privacidade/);
  assert.equal("botao" in SEUS_DADOS_REGRAS, false);
  assert.doesNotMatch(JSON.stringify(SEUS_DADOS_REGRAS), /baixar|excluir|apagar minha conta/i);
});
