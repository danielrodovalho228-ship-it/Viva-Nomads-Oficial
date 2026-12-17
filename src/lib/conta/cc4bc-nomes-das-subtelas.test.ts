import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";
import { SUBTELAS_CONTA, itemDaSecao, subtelaDaConta, subtelaDaRota } from "./secoes.ts";
import { tituloDaTelaApp } from "../nav-mobile.ts";
import { ROTULO_EDITAR_DADOS_FISCAIS } from "./tela-dados-fiscais.ts";

/*
  Seguimento da casca da Conta (ordem do coordenador, via Gerente, 16/12), pontos 2 e 3.
  - CC-4b: o título de /dashboard/conta/dados passa a "Dados", lido de secoes.ts (sai o "Meus dados" escrito na página).
  - CC-4c: cada sub-tela da Conta tem o nome dela numa fonte só (SUBTELAS_CONTA, em secoes.ts), e volta à secção mãe:
    /conta/excluir diz "Sair da Viva" e /conta/apagar diz "Apagar minha conta"; as duas voltam a Privacidade.
  Roda: node --test --experimental-strip-types src/lib/conta/cc4bc-nomes-das-subtelas.test.ts
*/
const RAIZ = new URL("../../../", import.meta.url).pathname;
const ler = (p: string) => readFileSync(join(RAIZ, p), "utf8");
const CONTA = "src/app/(dashboard)/dashboard/conta";

test("CC-4c: as sub-telas da Conta e a secção mãe de cada uma, numa fonte só", () => {
  assert.deepEqual(
    SUBTELAS_CONTA.map((s) => [s.id, s.rotulo, s.href, s.mae]),
    [
      ["excluir", "Sair da Viva", "/dashboard/conta/excluir", "privacidade"],
      ["apagar", "Apagar minha conta", "/dashboard/conta/apagar", "privacidade"],
    ],
  );
  assert.equal(subtelaDaConta("excluir").rotulo, "Sair da Viva");
  assert.equal(subtelaDaConta("apagar").rotulo, "Apagar minha conta");
});

test("CC-4c: a sub-tela da rota (com barra final, âncora e busca), e nada fora delas", () => {
  assert.equal(subtelaDaRota("/dashboard/conta/excluir")?.id, "excluir");
  assert.equal(subtelaDaRota("/dashboard/conta/apagar/")?.id, "apagar");
  assert.equal(subtelaDaRota("/dashboard/conta/apagar?x=1#y")?.id, "apagar");
  for (const p of ["/dashboard/conta", "/dashboard/conta/privacidade", "/dashboard/conta/dados", "/dashboard/conta/excluir/mais", "/dashboard"]) {
    assert.equal(subtelaDaRota(p), null, p);
  }
});

test("CC-4c: cada pasta de /dashboard/conta é secção, apelido, sub-tela ou redirecionamento declarado — nenhuma fica sem nome", () => {
  const pastas = readdirSync(join(RAIZ, CONTA)).filter((n) => statSync(join(RAIZ, CONTA, n)).isDirectory() && !n.startsWith("["));
  const REDIRECIONAM = new Set(["avaliacoes"]); // /conta/avaliacoes só leva a /dashboard/avaliacoes (E679)
  for (const n of pastas) {
    const comNome = !!subtelaDaRota(`/dashboard/conta/${n}`) || itemDaSecao(n as never) !== undefined || REDIRECIONAM.has(n);
    assert.ok(comNome, `/dashboard/conta/${n} não tem nome na fonte`);
  }
});

test("CC-4b e CC-4c: a faixa lê a mesma fonte — Dados, Sair da Viva e Apagar minha conta", () => {
  assert.equal(tituloDaTelaApp("/dashboard/conta/dados"), "Dados");
  assert.equal(tituloDaTelaApp("/dashboard/conta/dados"), itemDaSecao("dados").rotulo);
  assert.equal(tituloDaTelaApp("/dashboard/conta/excluir"), "Sair da Viva");
  assert.equal(tituloDaTelaApp("/dashboard/conta/apagar"), "Apagar minha conta");
  const nav = fonteSemComentarios(ler("src/lib/nav-mobile.ts"));
  assert.doesNotMatch(nav, /PENDENTES_CC4B/, "o CC-4b está decidido: nada fica pendente");
  assert.doesNotMatch(nav, /"Excluir conta"|"Sair da Viva"|"Apagar minha conta"/, "nenhum nome de sub-tela escrito à mão");
  assert.match(nav, /\bsubtelaDaRota\(/);
});

test("CC-4b e CC-4c: as páginas e a casca leem os nomes da fonte, sem os escrever à mão", () => {
  const excluir = fonteSemComentarios(ler(`${CONTA}/excluir/page.tsx`));
  const apagar = fonteSemComentarios(ler(`${CONTA}/apagar/page.tsx`));
  const secao = fonteSemComentarios(ler(`${CONTA}/[secao]/page.tsx`));
  assert.doesNotMatch(excluir, /"Sair da Viva"/);
  assert.doesNotMatch(apagar, /"Apagar minha conta"/);
  assert.match(excluir, /subtela="excluir"/);
  assert.match(apagar, /subtela="apagar"/);
  assert.match(excluir, /title:\s*subtelaDaConta\("excluir"\)\.rotulo/);
  assert.match(apagar, /title:\s*subtelaDaConta\("apagar"\)\.rotulo/);
  assert.doesNotMatch(secao, /"Meus dados"/, "CC-4b: o título de Dados vem de secoes.ts");
  // Nenhuma casca da Conta recebe um título escrito à mão (só constantes lidas da fonte).
  const paginas = [`${CONTA}/[secao]/page.tsx`, `${CONTA}/excluir/page.tsx`, `${CONTA}/apagar/page.tsx`, `${CONTA}/seguranca/page.tsx`];
  for (const p of paginas) assert.doesNotMatch(fonteSemComentarios(ler(p)), /<CascaConta[^>]*\btitulo="/, p);
  const casca = fonteSemComentarios(ler("src/components/account/casca-conta.tsx"));
  assert.match(casca, /subtelaDaConta\(subtela\)/, "a casca tira o nome e a mãe da sub-tela da fonte");
  assert.match(casca, /itemDaSecao\(daSubtela \? daSubtela\.mae : ativo\)/, "o voltar da sub-tela vai à secção mãe");
});

test("CC-4b: a referência ao destino na tela 13 diz o nome da fonte ('Editar em Dados')", () => {
  assert.equal(ROTULO_EDITAR_DADOS_FISCAIS, `Editar em ${itemDaSecao("dados").rotulo}`);
  assert.equal(ROTULO_EDITAR_DADOS_FISCAIS, "Editar em Dados");
});
