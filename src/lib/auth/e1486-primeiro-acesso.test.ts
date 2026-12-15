/*
  E1486, peça 1 — o primeiro acesso em dois cartões (ordem do Gerente, 14/12/2026; mockup
  mockups-onboarding-primeiro-acesso.html, versão 2). Travas da ordem:
    • destino pendente salta a tela (quem entrou a meio de uma ação volta direto a ela);
    • sem cartão de serviços; tocar no cartão já avança (sem "Continuar");
    • destinos: morar → a busca na cidade atendida; imóvel → o cadastro na etapa 1 (Tipo); "Agora não" → a busca;
    • o avaliador num link discreto; a saudação com o primeiro nome do login (sem nome, "Olá.");
    • os textos da promessa e de confiança tal como no mockup.
  Roda: node --test src/lib/auth/e1486-primeiro-acesso.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";
import {
  CARTOES_PRIMEIRO_ACESSO,
  HREF_CANDIDATURA_AVALIADOR,
  TEXTOS_PRIMEIRO_ACESSO,
  destinoDoPrimeiroAcesso,
  hrefBuscaAtendida,
  saltaPrimeiroAcesso,
  saudacaoPrimeiroAcesso,
} from "./primeiro-acesso.ts";
import { HREF_COMECAR_CADASTRO, cadastroDireto } from "../anuncio/entrada-anunciar.ts";
import { destinoDepoisDaEntrada } from "./entrada.ts";

const ler = (p: string) => fonteSemComentarios(readFileSync(new URL(`../../../${p}`, import.meta.url), "utf8"));
const TELA = ler("src/components/auth/escolha-intencao.tsx");
const PAGINA = ler("src/app/auth/intencao/page.tsx");
const entrada = TELA.slice(TELA.indexOf("export function EscolhaIntencaoEntrada"), TELA.indexOf("export function MinhaIntencao"));

test("P1: destino pendente salta a tela; só o destino padrão a mostra", () => {
  assert.equal(saltaPrimeiroAcesso("/dashboard"), false);
  for (const d of ["/imoveis/abc", "/pedidos/novo", "/dashboard/imoveis/novo?novo=1", "/dashboard/favoritos", "/buscar"]) assert.equal(saltaPrimeiroAcesso(d), true, d);
  // A conta nova continua a passar pela rota da intenção; é a página que salta, antes de ler a intenção.
  assert.equal(destinoDepoisDaEntrada("/imoveis/abc", true), "/auth/intencao?redirect=%2Fimoveis%2Fabc");
  assert.match(PAGINA, /if \(saltaPrimeiroAcesso\(destino\)\) redirect\(destino\);/);
  assert.ok(PAGINA.indexOf("saltaPrimeiroAcesso(destino)") < PAGINA.indexOf("getMinhaIntencao()"), "salta antes de ler a intenção");
  assert.ok(PAGINA.indexOf("saltaPrimeiroAcesso(destino)") > PAGINA.indexOf("if (supabase && !usuario)"), "sem sessão, volta à entrada primeiro");
});

test("P2: dois cartões, nesta ordem, sem serviços; tocar já avança (sem Continuar, sem multi-escolha)", () => {
  assert.deepEqual(CARTOES_PRIMEIRO_ACESSO.map((c) => c.chave), ["morar", "anunciar"]);
  assert.match(entrada, /CARTOES_PRIMEIRO_ACESSO\.map\(/);
  assert.doesNotMatch(entrada, /servicos|Presto serviços|INTENCOES\.map/);
  assert.doesNotMatch(entrada, /Continuar|intencao-continuar|aria-pressed/);
  assert.match(entrada, /data-testid=\{`intencao-\$\{c\.chave\}`\}/);
  assert.match(entrada, /onClick=\{\(\) => concluir\(c\.chave\)\}/);
});

test("P3: destinos — morar → a busca na cidade atendida; imóvel → o cadastro na etapa 1; Agora não → a busca", () => {
  const busca = hrefBuscaAtendida([{ cidade: "Uberlândia", liberada: true }, { cidade: "Patrocínio", liberada: false }]);
  assert.equal(busca, "/buscar?cidade=Uberl%C3%A2ndia");
  assert.equal(hrefBuscaAtendida([{ cidade: "Uberlândia", liberada: true }, { cidade: "Uberaba", liberada: true }]), "/buscar");
  assert.equal(hrefBuscaAtendida(null), "/buscar");
  assert.equal(hrefBuscaAtendida([]), "/buscar");
  assert.deepEqual(destinoDoPrimeiroAcesso("morar", busca), { intencao: ["morar"], destino: busca, modo: "tenant" });
  assert.deepEqual(destinoDoPrimeiroAcesso("anunciar", busca), { intencao: ["anunciar"], destino: HREF_COMECAR_CADASTRO, modo: "owner" });
  assert.deepEqual(destinoDoPrimeiroAcesso(null, busca), { intencao: [], destino: busca, modo: null });
  // O cadastro abre direto no passo 1 (Tipo), sem a entrada antes.
  assert.equal(cadastroDireto(new URL(HREF_COMECAR_CADASTRO, "https://viva.invalid").searchParams), true);
  // A página calcula a busca pelas cidades liberadas e passa-a à tela; a tela grava a intenção e o modo e segue.
  assert.match(PAGINA, /hrefBuscaAtendida\(await listarCidades\(supabase\)\.catch\(\(\) => null\)\)/);
  assert.match(entrada, /const alvo = destinoDoPrimeiroAcesso\(cartao, hrefBusca\);/);
  assert.match(entrada, /salvarMinhaIntencao\(alvo\.intencao, alvo\.modo\)/);
  assert.match(entrada, /window\.location\.assign\(alvo\.destino\)/);
  assert.match(entrada, /data-testid="intencao-agora-nao"[^>]*onClick=\{\(\) => concluir\(null\)\}/);
});

test("P4: a saudação com o primeiro nome do login; sem nome (ou com e-mail no lugar), 'Olá.'", () => {
  assert.equal(saudacaoPrimeiroAcesso("Daniel Rodovalho"), "Olá, Daniel.");
  assert.equal(saudacaoPrimeiroAcesso(""), "Olá.");
  assert.equal(saudacaoPrimeiroAcesso(null), "Olá.");
  assert.equal(saudacaoPrimeiroAcesso("ana@exemplo.com"), "Olá.");
  assert.match(PAGINA, /saudacaoPrimeiroAcesso\(usuario\?\.user_metadata\?\.full_name as string \| undefined\)/);
  assert.match(entrada, /<h1[^>]*>\{saudacao\}<\/h1>/);
});

test("P5: os textos da promessa e de confiança, tal como no mockup", () => {
  assert.equal(TEXTOS_PRIMEIRO_ACESSO.promessa, "Moradia mobiliada de 1 a 6 meses, com contrato.");
  assert.equal(TEXTOS_PRIMEIRO_ACESSO.pergunta, "O que você quer fazer na Viva?");
  assert.equal(TEXTOS_PRIMEIRO_ACESSO.mudarDepois, "Pode mudar quando quiser, em Conta.");
  assert.equal(TEXTOS_PRIMEIRO_ACESSO.boasVindas, "Bem-vindo à Viva.");
  assert.equal(TEXTOS_PRIMEIRO_ACESSO.boasVindasTexto, "Moradia mobiliada de 1 a 6 meses, com contrato. Para quem procura casa e para quem tem uma para alugar.");
  assert.deepEqual(
    CARTOES_PRIMEIRO_ACESSO.map((c) => [c.titulo, c.confianca, c.acao]),
    [
      ["Quero morar", "Taxa da Viva para você: R$ 0. Contrato digital e caução com regra fixa.", "Ir para a busca"],
      ["Tenho um imóvel", "Cadastro grátis. Você só paga a taxa quando aluga.", "Anunciar o meu imóvel"],
    ],
  );
  for (const chave of ["selo", "promessa", "pergunta", "mudarDepois", "agoraNao", "avaliadorPergunta", "avaliadorLink", "boasVindas", "boasVindasTexto"])
    assert.match(entrada, new RegExp(`\\{T\\.${chave}\\}`), chave);
  for (const campo of ["titulo", "confianca", "acao"]) assert.match(entrada, new RegExp(`\\{c\\.${campo}\\}`), campo);
});

test("P6: o avaliador num link discreto; cada cartão com o seu desenho; a foto de boas-vindas do acervo", () => {
  assert.equal(HREF_CANDIDATURA_AVALIADOR, "/parceiros/avaliadores");
  assert.match(entrada, /<Link href=\{HREF_CANDIDATURA_AVALIADOR\}[^>]*data-testid="intencao-avaliador"/);
  assert.match(entrada, /<IlustracaoViva nome=\{c\.chave === "morar" \? "busca" : "anunciar"\}/);
  assert.match(entrada, /src="\/images\/home\/home-hero-chegada\.webp"/);
  // Sem botão primário: os cartões são o toque (uma escolha, um toque).
  assert.doesNotMatch(entrada, /PRIMARIO_PORTA|<Button\b/);
});
