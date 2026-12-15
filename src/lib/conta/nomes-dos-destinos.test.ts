import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";
import { tituloDaTelaApp } from "../nav-mobile.ts";
import { HREF_TAXAS_E_PAGAMENTOS, TITULO_TAXAS_E_PAGAMENTOS } from "./taxas-e-pagamentos.ts";
import { HREF_DOCUMENTOS_E_VERIFICACAO, TITULO_DOCUMENTOS_E_VERIFICACAO } from "./documentos-e-verificacao.ts";
import { HREF_DADOS_FISCAIS, TITULO_DADOS_FISCAIS } from "./tela-dados-fiscais.ts";
import { HREF_MINHAS_VERIFICACOES, TITULO_MINHAS_VERIFICACOES } from "../verificacoes/minhas-verificacoes.ts";

/*
  Nota do Gerente (15/12, decisão do coordenador sobre a casca da Conta): um nome por destino, lido da fonte, nunca escrito
  à mão. As telas da Code 2 (5, 10, 12 e 13) têm o nome na constante da própria tela (TITULO_*), que a cura da casca
  (#4806) liga ao src/lib/conta/secoes.ts. Aqui: o título da barra do celular (nav-mobile.ts) lê essas constantes, e
  nenhum módulo de código escreve os nomes à mão fora da fonte.
  Roda: node --test --experimental-strip-types src/lib/conta/nomes-dos-destinos.test.ts
*/
const ler = (p: string) => readFileSync(new URL(`../../../${p}`, import.meta.url), "utf8");
const DESTINOS = [
  { href: HREF_TAXAS_E_PAGAMENTOS, titulo: TITULO_TAXAS_E_PAGAMENTOS, nome: "Taxas e pagamentos" },
  { href: HREF_DOCUMENTOS_E_VERIFICACAO, titulo: TITULO_DOCUMENTOS_E_VERIFICACAO, nome: "Documentos e verificação" },
  { href: HREF_DADOS_FISCAIS, titulo: TITULO_DADOS_FISCAIS, nome: "Dados fiscais" },
  { href: HREF_MINHAS_VERIFICACOES, titulo: TITULO_MINHAS_VERIFICACOES, nome: "As minhas verificações" },
] as const;

test("ND-1: a barra do celular dá a cada destino o nome da fonte dele", () => {
  for (const d of DESTINOS) {
    assert.equal(d.titulo, d.nome);
    assert.equal(tituloDaTelaApp(d.href), d.titulo, d.href);
  }
});

test("ND-2: nav-mobile.ts não escreve à mão os nomes destes destinos; lê as constantes", () => {
  const s = fonteSemComentarios(ler("src/lib/nav-mobile.ts"));
  for (const d of DESTINOS) assert.doesNotMatch(s, new RegExp(`"${d.nome}"`), d.nome);
  for (const c of ["TITULO_TAXAS_E_PAGAMENTOS", "TITULO_DOCUMENTOS_E_VERIFICACAO", "TITULO_DADOS_FISCAIS", "TITULO_MINHAS_VERIFICACOES"]) assert.match(s, new RegExp(`\\b${c}\\]`), c);
});
