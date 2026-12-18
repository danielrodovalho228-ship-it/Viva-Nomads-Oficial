/*
  Página nova do anúncio (mockup pagina-anuncio-ube003-completa-*-17-12, ramo mockups 61b432542; ordem do coordenador, 17/12).
  Travas da fatia 1: a sinalização (desligada por padrão; a página de hoje fica), as regras decididas que ganham ao mockup
  (média só a partir de 5, A20, A21, REGRA_CAUCAO, Vistoria de entrada/saída) e a cache do anúncio (a versão sem login vai
  para cache; o pessoal carrega no navegador; nunca entra em cache um HTML com sessão).
  Roda: node --test src/lib/anuncio/pagina-nova.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";
import {
  AMBIENTE_ANUNCIO_NOVO,
  FRASE_VISTORIAS,
  MINIMO_AVALIACOES_PARA_MEDIA,
  paginaNovaLigada,
  textoNotaPublica,
} from "./pagina-nova.ts";

const RAIZ = join(import.meta.dirname, "..", "..", "..");
const ler = (rel: string) => fonteSemComentarios(readFileSync(join(RAIZ, rel), "utf8"));
const ROTA = "src/app/(public)/imoveis/[id]";
const ROTA_NOVA = "src/app/(public)/anuncio-novo/[id]";
const PASTA_NOVA = "src/components/anuncio-novo";
const arquivosNovos = () => readdirSync(join(RAIZ, PASTA_NOVA)).filter((f) => f.endsWith(".tsx")).map((f) => `${PASTA_NOVA}/${f}`);

test("sinalização: só 'on' liga; sem a variável fica a página de hoje", () => {
  assert.equal(AMBIENTE_ANUNCIO_NOVO, "ANUNCIO_NOVO_ATIVO");
  for (const v of [undefined, "", "off", "ON", "1", "true", " on"]) assert.equal(paginaNovaLigada(v), false, String(v));
  assert.equal(paginaNovaLigada("on"), true);
});

test("a sinalização escolhe a rota: reescrita só com 'on'; desligada, /imoveis/:id é a página de hoje", () => {
  const cfg = fonteSemComentarios(readFileSync(join(RAIZ, "next.config.ts"), "utf8"));
  assert.match(cfg, /import \{ paginaNovaLigada \} from "\.\/src\/lib\/anuncio\/sinalizacao-anuncio-novo\.ts";/);
  assert.match(cfg, /paginaNovaLigada\(process\.env\.ANUNCIO_NOVO_ATIVO\) \? \[\{ source: "\/imoveis\/:id", destination: "\/anuncio-novo\/:id" \}\] : \[\]/);
  assert.match(cfg, /beforeFiles: anuncioNovo,/, "antes dos arquivos: a rota de hoje existe, por isso a reescrita tem de vir antes");
  const nova = ler(`${ROTA_NOVA}/page.tsx`);
  assert.match(nova, /if \(!paginaNovaLigada\(process\.env\.ANUNCIO_NOVO_ATIVO\)\) notFound\(\);/, "desligada, a rota nova é 404");
  // Asserção alterada (fatia 3): a página nova recebe também os dados da função partilhada (lib/data/dados-do-anuncio).
  assert.match(nova, /<AnuncioNovo property=\{property\} donoTeste=\{donoTeste\} haReal=\{haReal\} dados=\{dados\} \/>/);
  const hoje = ler(`${ROTA}/page.tsx`);
  assert.doesNotMatch(hoje, /AnuncioNovo|paginaNovaLigada/, "a página de hoje não muda");
});

test("média das avaliações só a partir de 5; abaixo, só a contagem", () => {
  assert.equal(MINIMO_AVALIACOES_PARA_MEDIA, 5);
  const real = (notas: number[]) => ({ id: "00000000-0000-4000-8000-000000000001", rating: 0, reviews: notas.map((rating) => ({ rating })) as never });
  assert.equal(textoNotaPublica(real([])), null);
  assert.equal(textoNotaPublica(real([5, 4])), "2 avaliações do imóvel");
  assert.equal(textoNotaPublica(real([5])), "1 avaliação do imóvel");
  assert.equal(textoNotaPublica(real([5, 4, 5, 4, 5, 4, 5, 4, 5, 4].slice(0, 4))), "4 avaliações do imóvel");
  assert.equal(textoNotaPublica(real([5, 4, 5, 4, 5])), "4,6 · 5 avaliações do imóvel");
});

test("Vistoria de entrada e Vistoria de saída na frase das regras, uma vez cada", () => {
  assert.equal(FRASE_VISTORIAS.split("Vistoria de entrada").length, 2);
  assert.equal(FRASE_VISTORIAS.split("Vistoria de saída").length, 2);
  assert.doesNotMatch(FRASE_VISTORIAS, /faz-se/, "PT-BR");
});

test("as regras decididas vêm das constantes, não do texto do mockup", () => {
  const fonte = arquivosNovos().map(ler).join("\n");
  assert.match(fonte, /\{TEXTO_ENDERECO_EXATO\}/, "A21");
  assert.match(fonte, /<CaixaDoTotal\b/, "A20 pela caixa do total (valorETotalDoAnuncio)");
  assert.match(fonte, /\{REGRA_CAUCAO\}/, "caução pela regra");
  assert.match(fonte, /\{FRASE_VISTORIAS\}/);
  assert.match(fonte, /textoNotaPublica\(/, "média só a partir de 5");
  assert.doesNotMatch(fonte, /O endereço exato só aparece|Total da estadia, com as limpezas|Valor por 1 mês|50% do aluguel/, "nada copiado do mockup");
  assert.doesNotMatch(fonte, /notaDoImovel\(|NotaDoImovelTopo/, "a nota sem o mínimo não entra");
});

test("cache: a rota nova vai para cache (ISR) e nunca lê a sessão no servidor", () => {
  const servidor = [`${ROTA_NOVA}/page.tsx`, ...arquivosNovos().filter((f) => !/^\s*["']use client["']/.test(readFileSync(join(RAIZ, f), "utf8")))];
  assert.ok(servidor.some((f) => f.endsWith("anuncio-novo.tsx")), "a página nova é de servidor");
  for (const f of servidor) {
    const s = ler(f);
    assert.doesNotMatch(s, /from ["']next\/headers["']|\bcookies\(|\bheaders\(|draftMode\(/, `${f}: nada de cookies/headers`);
    assert.doesNotMatch(s, /from ["']@\/lib\/supabase\/server["']|useAuthStore|getMeusDados|minhasVisitasNoImovel/, `${f}: nada de sessão`);
    assert.doesNotMatch(s, /\bsearchParams\b/, `${f}: a URL com parâmetros não parte a cache`);
  }
  const rota = ler(`${ROTA_NOVA}/page.tsx`);
  // force-static: a rota em cache mesmo sem generateStaticParams, e cookies()/headers() vazios no render (sem sessão).
  assert.match(rota, /export const dynamic = "force-static";/);
  assert.match(rota, /export const revalidate = \d+;/);
  assert.doesNotMatch(rota, /unstable_noStore|connection\(|loading/);
  assert.ok(!readdirSync(join(RAIZ, ROTA_NOVA)).includes("loading.tsx"), "sem loading.tsx: o 404 da sinalização desligada é 404 de verdade");
});

/** O corpo de uma função de nível de topo (da assinatura até ao "}" na coluna 0). */
function corpoDe(fonte: string, nome: string): string {
  const i = fonte.search(new RegExp(`(?:export )?async function ${nome}\\(`));
  assert.ok(i >= 0, `função ${nome} encontrada`);
  const fim = fonte.indexOf("\n}\n", i);
  return fonte.slice(i, fim);
}

/** As funções de dados que a rota nova pode chamar: todas sem sessão (cliente anónimo ou de serviço). */
// Asserção alterada (fatia 3): a rota lê o anúncio e, depois, a função partilhada das duas páginas (dadosDoAnuncio),
// que chama listProperties, donoEhContaTeste e as outras leituras de hoje; o "sem sessão" segue até elas, abaixo.
const DADOS_PERMITIDOS = ["dadosDoAnuncio", "getProperty"];
/** O que dadosDoAnuncio lê, arquivo a arquivo: cada função só com o cliente de serviço, nunca com a sessão. */
const LEITURAS_DOS_DADOS: [string, string][] = [
  ["src/lib/data/perfil-proprietario.ts", "getPerfilProprietario"],
  ["src/lib/data/perfil-proprietario.ts", "documentoDoImovelParaSelo"],
  ["src/lib/data/exibicao-59.ts", "exibicao59DoImovel"],
  ["src/lib/data/estrutura-publica.ts", "estruturaPublicaDoImovel"],
  ["src/lib/data/avaliacoes-autores.ts", "autoresDasAvaliacoes"],
  ["src/lib/data/video-link.ts", "linkDeVideoAprovado"],
];

test("mordida da Pista 3 (P3, P4, P5, P6, P14): a rota nova guarda o cache, os metadados, o 404, os dados estruturados e lê só dados sem sessão", () => {
  const rota = ler(`${ROTA_NOVA}/page.tsx`);
  // P3: o cache do anúncio é de 60 s (revalidate = 0 desligava-o sem ninguém dar por isso).
  assert.match(rota, /export const revalidate = 60;/);
  // P4: os metadados (título, canonical /imoveis/:id, robots, partilha) são os da página de hoje.
  assert.match(rota, /export \{ generateMetadata \} from "\.\.\/\.\.\/imoveis\/\[id\]\/page";/);
  assert.match(ler(`${ROTA}/page.tsx`), /export async function generateMetadata\(/);
  // P5: anúncio inexistente é 404.
  assert.match(rota, /const property = await getProperty\(id\);\s*if \(!property\) notFound\(\);/);
  // P14: os dados estruturados do anúncio.
  assert.match(rota, /<PropertyJsonLd property=\{property\} donoTeste=\{donoTeste\} \/>/);
  // P6: só as funções de dados permitidas, e nenhuma delas alcança a sessão.
  const importadas = [...rota.matchAll(/import \{([^}]+)\} from "@\/lib\/data\/[^"]+";/g)].flatMap((m) => m[1].split(",").map((s) => s.trim())).sort();
  assert.deepEqual(importadas, DADOS_PERMITIDOS, "a rota nova só importa as funções de dados sem sessão");
  const props = ler("src/lib/data/properties.ts");
  assert.match(props, /export const getProperty = cache\(getPropertySemCache\);/);
  for (const nome of ["getPropertySemCache", "listProperties"]) {
    const corpo = corpoDe(props, nome);
    assert.match(corpo, /createPublicClient\(\)/, `${nome}: cliente anónimo`);
    assert.doesNotMatch(corpo, /\bcreateClient\(|usuarioDaLeitura|cookies\(|headers\(/, `${nome}: nada de sessão`);
  }
  assert.doesNotMatch(ler("src/lib/data/dono-conta-teste.ts"), /@\/lib\/supabase\/server"|cookies\(|getUser\(/, "donoEhContaTeste: nada de sessão");
  const dados = ler("src/lib/data/dados-do-anuncio.ts");
  assert.match(dados, /^import "server-only";/);
  assert.match(dados, /import \{ listProperties \} from "@\/lib\/data\/properties";/);
  assert.match(dados, /import \{ donoEhContaTeste \} from "@\/lib\/data\/dono-conta-teste";/);
  for (const [arquivo, nome] of LEITURAS_DOS_DADOS) {
    assert.match(dados, new RegExp(`\\b${nome}\\(`), `dadosDoAnuncio lê ${nome}`);
    const corpo = corpoDe(ler(arquivo), nome);
    assert.doesNotMatch(corpo, /\bcreateClient\(|usuarioDaLeitura|cookies\(|headers\(|getUser\(/, `${nome}: nada de sessão`);
  }
});

test("cache: o pessoal (favorito, candidatura, endereço exato) só no navegador", () => {
  const nova = ler(`${PASTA_NOVA}/anuncio-novo.tsx`);
  const pessoal = readFileSync(join(RAIZ, PASTA_NOVA, "pessoal.tsx"), "utf8");
  assert.match(pessoal, /^\s*["']use client["']/);
  for (const peca of ["FavoritoDoAnuncio", "CandidaturaDoAnuncio", "EnderecoExatoDoAnuncio"]) {
    assert.match(pessoal, new RegExp(`export function ${peca}\\b`));
    assert.match(nova, new RegExp(`<${peca}\\b`), `${peca} entra pela peça do navegador`);
  }
  assert.doesNotMatch(nova, /<FavoriteButton\b/, "o favorito não se monta no HTML de servidor");
});

test("fatia 2: a candidatura e o calendário são os da página de hoje (uma versão só)", () => {
  const reserva = readFileSync(join(RAIZ, PASTA_NOVA, "reserva.tsx"), "utf8");
  const pessoal = ler(`${PASTA_NOVA}/pessoal.tsx`);
  const nova = ler(`${PASTA_NOVA}/anuncio-novo.tsx`);
  const hoje = ler(`${ROTA}/property-detail.tsx`);
  assert.match(reserva, /^\s*["']use client["']/);
  // A mesma peça do pedido nas duas páginas; a janela de etapas vem dela, não de uma cópia.
  for (const f of [hoje, ler(`${PASTA_NOVA}/reserva.tsx`)]) assert.match(f, /usePedidoNoAnuncio\(property, \{ testeVisitante, aguardandoPerfil \}\)/);
  assert.match(ler(`${PASTA_NOVA}/reserva.tsx`), /\{pedido\.solicitacao\}/);
  assert.doesNotMatch(fonteSemComentarios(reserva + pessoal + nova), /requestLead\(|ETAPAS_CANDIDATURA|"Enviar candidatura"/, "nada da candidatura copiado");
  // O calendário escreve na MESMA seleção que a janela lê; o total da caixa segue as datas escolhidas.
  assert.match(ler(`${PASTA_NOVA}/reserva.tsx`), /<AvailabilityCalendar property=\{property\} haReal=\{haReal\} selecao=\{pedido\.selecao\} onSelecao=\{pedido\.setSelecao\}/);
  assert.match(ler(`${PASTA_NOVA}/reserva.tsx`), /<CaixaDoTotal property=\{property\} meses=\{mesesDoTotalDaPagina\(pedido\.selecao, property\.minPeriodDays\)\} dias=\{pedido\.diasSelecao\}/);
  // "Pedir para morar" abre a janela de etapas (o login, se faltar, é pedido no envio, como hoje).
  assert.match(pessoal, /onClick=\{pedido\.abrirSolicitacao\}/);
  assert.doesNotMatch(pessoal, /#candidatura/);
  // A página nova embrulha as colunas na reserva e mostra a Disponibilidade.
  assert.match(nova, /<ReservaDoAnuncio property=\{property\} donoTeste=\{donoTeste\}>/);
  assert.match(nova, /<CalendarioDoAnuncio haReal=\{haReal\} \/>/);
  // O calendário de hoje já traz o título «Disponibilidade»: a secção não repete outro (a captura de 17/12 mostrava os dois).
  assert.doesNotMatch(fonteSemComentarios(nova), />Disponibilidade</, "um só título Disponibilidade");
});

test("mordida da Pista 3: a t9611 corre e reprova no lab-critico, sem a reescrita nos fluxos críticos", () => {
  const yml = readFileSync(join(RAIZ, ".github/workflows/lab-critico.yml"), "utf8");
  // Ligada em execução, no passo que sobe o site e no passo dos testes; nunca no nível do job nem no build.
  const passo = (nome: string) => yml.slice(yml.indexOf(`- name: ${nome}`), yml.indexOf("\n      - name:", yml.indexOf(`- name: ${nome}`) + 1));
  assert.match(passo("Subir o site em localhost:3123"), /env:\n\s+ANUNCIO_NOVO_ATIVO: "on"/);
  assert.match(passo("Rodar os fluxos críticos"), /env:\n\s+ANUNCIO_NOVO_ATIVO: "on"/);
  assert.match(passo("Rodar os fluxos críticos"), /\|CI\$\|ANUNCIO_NOVO_ATIVO\$\)'/, "a sinalização chega ao contentor do Playwright");
  assert.equal(yml.match(/ANUNCIO_NOVO_ATIVO: "on"/g)?.length, 2, "só nesses dois passos");
  // Uma chave repetida no mesmo passo (dois env:) invalida o workflow no GitHub, e o YAML local aceita-a calado.
  for (const bloco of yml.slice(yml.indexOf("\n    steps:")).split("\n      - ").slice(1)) {
    const chaves = [...bloco.matchAll(/^ {8}([a-z-]+):/gm)].map((m) => m[1]);
    assert.equal(new Set(chaves).size, chaves.length, `chave repetida no passo: ${bloco.split("\n")[0]}`);
  }
  const build = passo("Build do site (modo simulado)");
  assert.doesNotMatch(build, /ANUNCIO_NOVO_ATIVO/, "o build sem a sinalização: sem a reescrita de /imoveis/:id");
  assert.doesNotMatch(passo("Rodar os fluxos críticos"), /continue-on-error/);
  // A t9611 só salta fora do laboratório ou sem a sinalização; a t9610 fica para o passo das capturas.
  const t9611 = readFileSync(join(RAIZ, "tests/e2e/specs/t9611-anuncio-novo-rota.spec.ts"), "utf8");
  assert.match(t9611, /test\.skip\(!NO_LABORATORIO \|\| process\.env\.ANUNCIO_NOVO_ATIVO !== "on", /);
  for (const pedaco of [/toMatch\(\/\(\^\|\[ ,\]\)s-maxage=60/, /toContain\(titulo\)/, /\/imoveis\/\$\{ids\.im\}\$/, /application\\\/ld\\\+json/, /randomUUID\(\)\}`\);\n[^\n]*\n\s*expect\(r\.status\(\)\)\.toBe\(404\)/]) {
    assert.match(t9611, pedaco);
  }
  assert.match(readFileSync(join(RAIZ, "tests/e2e/specs/t9610-anuncio-novo-capturas.spec.ts"), "utf8"), /!process\.env\.MOCKUP_ANUNCIO_NOVO, /);
});
