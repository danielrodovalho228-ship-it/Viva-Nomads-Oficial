import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";
import { tituloDaTelaApp } from "../nav-mobile.ts";
import { itemDaSecao } from "./secoes.ts";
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
  { href: HREF_DOCUMENTOS_E_VERIFICACAO, titulo: TITULO_DOCUMENTOS_E_VERIFICACAO, nome: "Documentos" }, // asserção alterada (§34, PR de textos, 17/12): "Documentos e verificação" passa a "Documentos"
  { href: HREF_DADOS_FISCAIS, titulo: TITULO_DADOS_FISCAIS, nome: "Dados fiscais" },
  // Asserção alterada (nota C do coordenador, 17/12, PROPOSTA DE TEXTO): "As minhas verificações" passa a "Minhas verificações".
  { href: HREF_MINHAS_VERIFICACOES, titulo: TITULO_MINHAS_VERIFICACOES, nome: "Selos do perfil" }, // asserção alterada (§34, PR de textos, 17/12): "Minhas verificações" passa a "Selos do perfil"
] as const;

test("ND-1: a barra do celular dá a cada destino o nome da fonte dele", () => {
  for (const d of DESTINOS) {
    assert.equal(d.titulo, d.nome);
    assert.equal(tituloDaTelaApp(d.href), d.titulo, d.href);
  }
});

test("ND-2: nav-mobile.ts não escreve à mão os nomes destes destinos; a faixa lê o secoes.ts e a constante da tela 5", () => {
  /*
    Asserção alterada (FZ-1, fusão do #4806 com o #4809, Pista 4, comentário 7742103743): antes exigia as linhas
    `TITULO_TAXAS_E_PAGAMENTOS]`, `TITULO_DOCUMENTOS_E_VERIFICACAO]` e `TITULO_DADOS_FISCAIS]` na tabela do nav-mobile.ts.
    A cura do CC-4 faz a faixa das secções da Conta ler o secoes.ts (itemDaSecao(secaoDaRota(...)).rotulo), e essas
    linhas ficariam mortas. A força fica a mesma: nenhum nome à mão (igual), a faixa lê a fonte (agora o secoes.ts, de
    onde as TITULO_* também saem), sem linha da tabela para estas rotas, e a tela 5, fora da Conta, lê a sua constante.
  */
  const s = fonteSemComentarios(ler("src/lib/nav-mobile.ts"));
  // Asserção alterada (§34, PR de textos, 17/12): o nome novo da tela 12, "Documentos", é também o título da página do
  // admin (/admin/documentos), que é outro destino e já estava na tabela. Para esse nome, a trava olha só as linhas que
  // não são do admin; para os outros, fica igual (nenhum "nome" em parte nenhuma do ficheiro).
  const semAdmin = s.split("\n").filter((l) => !/\[\/\^\\\/admin\\\//.test(l)).join("\n");
  for (const d of DESTINOS) assert.doesNotMatch(d.nome === "Documentos" ? semAdmin : s, new RegExp(`"${d.nome}"`), d.nome);
  assert.match(s, /\[\/\^\\\/admin\\\/documentos\/, "Documentos"\]/, "a linha do admin que obriga ao recorte acima");
  assert.match(s, /\bsecaoDaRota\(/, "a faixa acha a secção da Conta pelo secoes.ts");
  assert.match(s, /\bitemDaSecao\(\s*secao\s*\)\.rotulo/, "a faixa lê o nome da secção do secoes.ts");
  for (const id of ["taxas-e-pagamentos", "documentos-e-verificacao", "dados-fiscais"]) {
    assert.doesNotMatch(s, new RegExp(`\\[/\\^\\\\/dashboard\\\\/conta\\\\/${id}/`), `sem linha da tabela à mão para ${id}`);
  }
  assert.equal(TITULO_TAXAS_E_PAGAMENTOS, itemDaSecao("taxas-e-pagamentos").rotulo);
  assert.equal(TITULO_DOCUMENTOS_E_VERIFICACAO, itemDaSecao("documentos-e-verificacao").rotulo);
  assert.equal(TITULO_DADOS_FISCAIS, itemDaSecao("dados-fiscais").rotulo);
  assert.match(s, /\bTITULO_MINHAS_VERIFICACOES\]/, "TITULO_MINHAS_VERIFICACOES");
});
