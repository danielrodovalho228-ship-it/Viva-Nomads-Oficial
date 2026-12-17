import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";
import { ESTILO_CASCA, VALORES_DO_MOCKUP } from "./casca-estilo.ts";
import { TELAS_DO_MENU_COM_CABECA, faixaComLogo } from "./faixa-com-logo.ts";
import { SECOES_CONTA, SUBTELAS_CONTA } from "../conta/secoes.ts";

/*
  Seguimento da casca da Conta (ordem do coordenador, via Gerente, 16/12): SEQ-1 a SEQ-5 e SEQ-7 a SEQ-11, a casca do
  menu único fiel aos mockups menus-laterais (ramo mockups, 139ae1d3; varredura da Pista 4 7734995504). A trava de tela
  (t2530) mede os valores na tela a 390 e 1280; esta prende o código: as classes de cada peça saem de casca-estilo.ts,
  com os valores do mockup, e a faixa leva o logótipo (sem título) nas telas com cabeça própria.
  Roda: node --test --experimental-strip-types src/lib/menu-unico/seq-casca-do-mockup.test.ts
*/
const SRC = new URL("../../", import.meta.url).pathname;
const ler = (p: string) => fonteSemComentarios(readFileSync(join(SRC, p), "utf8"));
const pecas = ler("components/menu-unico/pecas.tsx");
const tem = (classe: string, ...partes: string[]) => {
  const c = classe.split(/\s+/);
  for (const p of partes) assert.ok(c.includes(p), `${p} em "${classe}"`);
};

test("SEQ-1: a faixa leva o logótipo e nenhum título nas telas da Conta (secções, lista, sub-telas) e nas próprias do menu", () => {
  for (const s of SECOES_CONTA) assert.equal(faixaComLogo(s.href), true, s.href);
  for (const s of SUBTELAS_CONTA) assert.equal(faixaComLogo(s.href), true, s.href);
  for (const p of ["/dashboard/conta", "/dashboard/conta/plano", "/dashboard/conta/dados/", "/dashboard/conta/dados#documento", ...TELAS_DO_MENU_COM_CABECA]) {
    assert.equal(faixaComLogo(p), true, p);
  }
  assert.deepEqual([...TELAS_DO_MENU_COM_CABECA].sort(), [
    "/dashboard/avalie-o-aplicativo",
    "/dashboard/configuracoes",
    "/dashboard/fale-com-a-viva",
    "/dashboard/imoveis/editar",
    "/dashboard/notificacoes",
    "/dashboard/sair",
    "/dashboard/verificacoes",
  ]);
  // Fora do âmbito decidido, a faixa fica como estava (com o título).
  for (const p of ["/dashboard", "/dashboard/mensagens", "/dashboard/imoveis", "/dashboard/verificacao", "/dashboard/conta/inexistente", "/buscar"]) {
    assert.equal(faixaComLogo(p), false, p);
  }
});

test("SEQ-1: a faixa não escreve o título quando leva o logótipo, e a casca dá-lhe a regra pela rota", () => {
  assert.match(pecas, /const logoNoCelular = !pessoa \|\| comLogo;/);
  assert.match(pecas, /\{!comLogo && \(\s*<p className="[^"]*lg:hidden" data-testid="mu-titulo">/);
  // Asserção alterada (grupo C do lab de 16/12, t1699/E1046): a âncora do logo no celular ganha min-h-11 (44 px de toque);
  // a regra do SEQ-1 (logo no celular só com logoNoCelular, escondido abaixo do lg nas outras) fica igual.
  assert.match(pecas, /logoNoCelular \? cn\("min-h-11 mr-auto", pessoa && "lg:mr-0"\) : "hidden lg:inline-flex"/);
  assert.match(ler("components/menu-unico/menu-unico-da-casca.tsx"), /comLogo=\{faixaComLogo\(pathname\)\}/);
});

test("SEQ-2 a SEQ-4: o sino (círculo de 34 com borda), a foto (34, #0E7C86) e o ≡ (38, raio 10, #0B5136) do mockup", () => {
  tem(ESTILO_CASCA.sinoCirculo, "size-[34px]", "rounded-full", "border-[1.5px]", "border-sino-casca", "bg-white", "text-ink-fim");
  tem(ESTILO_CASCA.sinoContagem, "bg-aviso-casca", "text-white", "font-botao-fim", "text-[11px]");
  tem(ESTILO_CASCA.bolinha, "rounded-full", "bg-teal-casca", "font-botao-fim", "text-white");
  tem(ESTILO_CASCA.bolinhaFaixa, "size-[34px]", "text-[12.5px]");
  tem(ESTILO_CASCA.bolinhaCartao, "size-[52px]");
  tem(ESTILO_CASCA.menuQuadrado, "size-[38px]", "rounded-[10px]", "bg-forest-800", "text-white");
  // As peças usam-nas (o protótipo e a casca real: o sino dos avisos desenha o mesmo círculo).
  assert.match(pecas, /<span className=\{ESTILO_CASCA\.sinoCirculo\} data-testid="mu-sino-circulo">/);
  assert.match(pecas, /<span className=\{ESTILO_CASCA\.menuQuadrado\} data-testid="mu-abrir-menu-quadrado">/);
  assert.match(pecas, /cn\(ESTILO_CASCA\.bolinha, tamanho === "faixa" \? ESTILO_CASCA\.bolinhaFaixa : ESTILO_CASCA\.bolinhaCartao\)/);
  assert.match(ler("components/painel/sino-avisos.tsx"), /<CirculoDoSino contagem=\{rotulo\} testIdContagem=\{`sino-\$\{px\}-contagem`\}/);
  // A área de toque continua a de 44 px (regra da casa): o desenho fica por dentro do botão.
  assert.match(pecas, /export const CLASSE_SINO_FAIXA = "relative grid size-11 place-items-center rounded-lg";/);
  assert.match(pecas, /className="grid size-11 place-items-center rounded-lg lg:order-3"\s*data-testid="mu-abrir-menu"/);
});

test("SEQ-5: as ligações da faixa do computador a 13 px #5D7280 (a busca fica)", () => {
  assert.equal(ESTILO_CASCA.abaDaFaixa, "text-[13px]");
  tem(ESTILO_CASCA.abaDaFaixaInativa, "text-muted-fim");
  assert.match(pecas, /ESTILO_CASCA\.abaDaFaixa,\s*a\.atual \? "border-forest font-semibold text-forest" : ESTILO_CASCA\.abaDaFaixaInativa/);
  assert.match(pecas, /data-testid="mu-busca"/, "a busca da faixa fica (decisão do Gerente)");
});

test("SEQ-7 a SEQ-10: o painel (308/330, a sombra), os itens e folhas, as setas, o × e o cartão do perfil do mockup", () => {
  tem(ESTILO_CASCA.painel, "w-[308px]", "lg:w-[330px]", "shadow-[-8px_0_24px_rgba(10,40,50,0.25)]", "lg:shadow-[-8px_0_24px_rgba(10,40,50,0.18)]");
  tem(ESTILO_CASCA.linha, "text-[16.5px]", "text-ink-fim", "px-[18px]", "gap-[14px]", "min-h-12");
  tem(ESTILO_CASCA.filho, "text-[15.5px]", "text-ink-fim", "px-[18px]", "gap-[14px]", "min-h-11");
  tem(ESTILO_CASCA.iconeDaLinha, "text-ink-fim");
  tem(ESTILO_CASCA.seta, "text-muted-fim");
  tem(ESTILO_CASCA.fechar, "text-voltar-fim");
  tem(ESTILO_CASCA.cartao, "rounded-[14px]", "border-linha-casca", "bg-cartao-casca", "mx-[14px]", "px-[14px]");
  tem(ESTILO_CASCA.cartaoNome, "text-[16.5px]", "text-voltar-fim");
  tem(ESTILO_CASCA.cartaoVer, "text-[13.5px]", "text-ink-fim");
  assert.match(pecas, /className=\{cn\("fixed inset-y-0 right-0 z-\[60\] flex flex-col overflow-hidden bg-white print:hidden", ESTILO_CASCA\.painel\)\}/);
  assert.match(pecas, /const CLASSE_LINHA = ESTILO_CASCA\.linha;/);
  assert.match(pecas, /const CLASSE_FILHO = ESTILO_CASCA\.filho;/);
  // O peso fica à parte e a marca do atual TROCA-o (somados, o 500 da folha ganhava ao 800 pela ordem do CSS: medido na t2520).
  assert.equal(ESTILO_CASCA.pesoLinha, "font-semibold");
  assert.equal(ESTILO_CASCA.pesoFilho, "font-medium");
  for (const c of [ESTILO_CASCA.linha, ESTILO_CASCA.filho]) assert.doesNotMatch(c, /(?<![\w-])font-(?!title)[a-z-]+/, c);
  assert.match(pecas, /cn\(CLASSE_LINHA, marcado\?\.id === i\.id && !marcado\.grupo \? MARCA_DO_ATUAL : PESO_LINHA\)/);
  assert.match(pecas, /cn\(CLASSE_FILHO, marcado\?\.grupo === i\.id && marcado\.id === f\.id \? MARCA_DO_ATUAL : PESO_FILHO\)/);
  assert.match(pecas, /className=\{cn\(CLASSE_LINHA, PESO_LINHA\)\}/);
  assert.match(pecas, /className=\{ESTILO_CASCA\.cartao\}\s*data-testid="mu-cartao-perfil"/);
  assert.equal((pecas.match(/className=\{ESTILO_CASCA\.seta\}/g) ?? []).length, 3, "as três setas (saída, grupo e saída da folha)");
});

test("SEQ-11: a barra com os rótulos #5D7280 e a aba atual #0B5136 a 800, ícone de 21, 11 px (regra 75)", () => {
  tem(ESTILO_CASCA.aba, "text-muted-fim");
  tem(ESTILO_CASCA.abaAtual, "text-forest-800", "font-botao-fim");
  assert.equal(ESTILO_CASCA.abaIcone, "size-[21px]");
  assert.equal(ESTILO_CASCA.abaRotulo, "text-[11px]");
  assert.match(pecas, /<Icone className=\{ESTILO_CASCA\.abaIcone\} aria-hidden \/>/);
});

test("a casca não escreve classes à mão nas peças medidas: tons, tamanhos e raios do mockup só em casca-estilo.ts", () => {
  // Nenhum valor arbitrário nas peças (o lugar deles é o arquivo de estilo, fora da guarda da casa).
  assert.doesNotMatch(pecas, /(text|size|w|h|px|py|gap|rounded|shadow|border|bg)-\[[^\]]+\]/, "valor arbitrário em pecas.tsx");
  assert.doesNotMatch(pecas, /\b(forest-800|font-botao-fim|teal-casca|linha-casca|cartao-casca|sino-casca|aviso-casca|ink-fim|muted-fim|voltar-fim)\b/);
  // Os tons da casca não saem do arquivo dela (procura em app, components e lib).
  const todos = (dir: string): string[] =>
    readdirSync(join(SRC, dir)).flatMap((n) => {
      const p = join(dir, n);
      if (statSync(join(SRC, p)).isDirectory()) return todos(p);
      return /\.tsx?$/.test(n) && !/\.test\.tsx?$/.test(n) ? [p] : [];
    });
  const fora = [...todos("app"), ...todos("components"), ...todos("lib")].filter(
    (f) => f !== "lib/menu-unico/casca-estilo.ts" && /(?<![\w-])(text|bg|border|fill)-(teal|linha|cartao|sino|aviso)-casca(?![\w-])/.test(ler(f)),
  );
  assert.deepEqual(fora, []);
  const css = readFileSync(join(SRC, "app/globals.css"), "utf8");
  for (const [nome, hex] of [["teal", "#0e7c86"], ["linha", "#dce5e2"], ["cartao", "#f2f5f4"], ["sino", "#d8e2de"], ["aviso", "#c2410c"]]) {
    assert.match(css, new RegExp(`--color-${nome}-casca: ${hex};`), nome);
  }
});

test("os valores medidos (t2530) são os do mockup, com as diferenças decididas anotadas", () => {
  assert.equal(VALORES_DO_MOCKUP.sino.lado, 34);
  assert.equal(VALORES_DO_MOCKUP.foto.fundo, "rgb(14, 124, 134)");
  assert.equal(VALORES_DO_MOCKUP.menu.fundo, "rgb(11, 81, 54)");
  assert.deepEqual([VALORES_DO_MOCKUP.painel.celular, VALORES_DO_MOCKUP.painel.computador], [308, 330]);
  assert.equal(VALORES_DO_MOCKUP.item.tamanho, 16.5);
  assert.equal(VALORES_DO_MOCKUP.folha.tamanho, 15.5);
  assert.equal(VALORES_DO_MOCKUP.cartao.raio, "14px");
  // Regra 75 (decisão do Gerente): 11 px, não os 10,5 e 9,5 do mockup.
  assert.equal(VALORES_DO_MOCKUP.aba.tamanho, 11);
  assert.equal(VALORES_DO_MOCKUP.contagem.tamanho, 11);
});

// CH-1 (Pista 4, mordida 7773539394 do #4829): com o SEQ-1 a faixa deixou de dizer "Perfil"; a ≥1280 o h1 do topo do
// Perfil some (topoDireita) e o nome passa à coluna da direita. Esse nome tem de existir em TODOS os ramos da tela —
// sucesso, leitura falhada e esqueleto —, senão a tela fica sem nome visível e sem h1 nesses estados.
// Remordida 7775611118 (Pista 4): o quarto ramo, `p === null` (sem utilizador na leitura do servidor), devolvia nada e
// deixava a tela sem nome a ≥1280; leva também o título. A trava conta os quatro ramos.
test("CH-1: o Perfil tem o nome da tela (h1 lateral) também na leitura falhada, no esqueleto e sem perfil, a ≥1280", () => {
  const perfil = ler("components/account/perfil-tela.tsx");
  const titulo = /<TituloSecaoLateral ativo="perfil" subtitulo=\{SUBTITULO_PERFIL\} \/>/g;
  assert.equal((perfil.match(titulo) ?? []).length, 4, "sucesso, leitura falhada, esqueleto e sem perfil");
  assert.doesNotMatch(perfil, /if \(p === null\) return null;/, "o ramo sem perfil não pode ficar sem nome");
  assert.match(perfil, /if \(p === null\) return <TituloSecaoLateral ativo="perfil" subtitulo=\{SUBTITULO_PERFIL\} \/>;/);
  const falha = perfil.slice(perfil.indexOf("if (leituraFalhou)"), perfil.indexOf('data-testid="perfil-leitura-falha"') + 200);
  assert.match(falha, titulo);
  const esqueleto = perfil.slice(perfil.indexOf("function EsqueletoPerfil()"));
  assert.match(esqueleto.slice(0, esqueleto.indexOf("\n}\n")), titulo);
});
