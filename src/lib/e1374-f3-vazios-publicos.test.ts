/*
  E1374, fornada 3 (ordem aprovada pelo Gerente): os estados vazios públicos com o desenho da família da Viva (E1370).
    • um desenho novo da família: "cidade" (prédios, a casa e o alfinete);
    • /buscar sem resultado → "busca" (exceção ao Prompt 48 aberta pelo Gerente para a família ilustrada, 09/12);
    • cidade (com e sem operação), polo, bairro e "perto de" sem imóvel → "cidade"; perfil do proprietário sem imóvel ativo → "cidade" (o mais neutro da família);
    • o desenho abre o bloco, antes da frase do vazio; o próximo passo (pedido, alerta, anunciar, ver a cidade) fica igual;
    • só no ramo vazio: com imóveis, a página não mostra desenho.
  Os desenhos (chão, paleta, sem sombra) são cobrados pela trava da E1370, que lê NOMES_ILUSTRACAO.
  Roda: node --test src/lib/e1374-f3-vazios-publicos.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fonteSemComentarios } from "./fonte-sem-comentarios.ts";
import { NOMES_ILUSTRACAO } from "./ilustracoes/nomes.ts";

const SRC = new URL("../", import.meta.url).pathname;
const ler = (p: string) => fonteSemComentarios(readFileSync(join(SRC, p), "utf8"));
const IMPORT = 'import { IlustracaoViva } from "@/components/ilustracoes/ilustracao-viva";';

/** Cada vazio: [ficheiro, desenho, classes, a frase do vazio que vem logo depois, a marca do ramo com imóveis]. */
const VAZIOS: [string, string, string, string, string][] = [
  ["app/(public)/buscar/search-client.tsx", "busca", "h-24 w-32", 'data-testid="busca-vazia-titulo"', "<PropertyCard"],
  ["app/(public)/cidades/[cidade]/page.tsx", "cidade", "mx-auto h-24 w-32", "Ainda não há imóveis publicados em {name}", 'data-testid="cidade-imoveis"'],
  ["app/(public)/cidades/[cidade]/page.tsx", "cidade", "mt-6 h-24 w-32", "Ainda não operamos em {nome}", "<PropertyCard"],
  ["app/(public)/cidades/[cidade]/[polo]/page.tsx", "cidade", "mx-auto h-24 w-32", "Ainda não há imóveis publicados perto de", 'data-testid="polo-anuncios"'],
  ["components/cidades/bairro-pagina.tsx", "cidade", "mx-auto h-24 w-32", "Ainda não há imóveis mobiliados publicados no", "<PropertyCard"],
  ["app/(public)/imoveis-perto-de/[slug]/page.tsx", "cidade", "mx-auto h-24 w-32", "Ainda não há imóvel publicado {perto}", "<PropertyCard"],
  ["app/(public)/proprietario/[id]/page.tsx", "cidade", "mt-3 h-24 w-32", "Nenhum imóvel ativo no momento.", "<PropertyCard"],
];

test("F3-1: a família ganha 'cidade'", () => {
  assert.ok((NOMES_ILUSTRACAO as readonly string[]).includes("cidade"));
});

test("F3-2: cada vazio abre com o seu desenho, logo antes da frase, um só por página", () => {
  for (const [f, nome, cls, frase] of VAZIOS) {
    const s = ler(f);
    assert.ok(s.includes(IMPORT), `${f}: falta o import`);
    const tag = `<IlustracaoViva nome="${nome}" className="${cls}" />`;
    assert.equal(s.split(tag).length - 1, 1, `${f}: falta ${tag}`);
    const esperados = VAZIOS.filter(([g]) => g === f).length;
    assert.equal((s.match(/<IlustracaoViva\b/g) ?? []).length, esperados, `${f}: um desenho por vazio, nada mais`);
    const i = s.indexOf(tag);
    const j = s.indexOf(frase, i);
    assert.ok(j > i && j - i < 700, `${f}: o desenho vem logo antes de "${frase}"`);
  }
});

test("F3-3: o desenho fica no ramo vazio (depois do ramo com imóveis)", () => {
  for (const [f, nome, cls, , comImoveis] of VAZIOS) {
    const s = ler(f);
    const ramoCheio = s.indexOf(comImoveis);
    const desenho = s.indexOf(`<IlustracaoViva nome="${nome}" className="${cls}"`);
    assert.ok(ramoCheio >= 0, `${f}: o ramo com imóveis existe`);
    // O vazio e a grade ficam em ramos diferentes: um ternário entre os dois, ou (sem operação) outra função com return.
    const segmento = s.slice(Math.min(ramoCheio, desenho), Math.max(ramoCheio, desenho));
    assert.match(segmento, /\) : \(|\? \(|&& \(|\nfunction |return </, `${f}: o desenho e a grade em ramos diferentes`);
  }
});

test("F3-4: /buscar — só no vazio sem resultado, antes das duas variantes do título; o vazio por nível fica sem desenho", () => {
  const s = ler("app/(public)/buscar/search-client.tsx");
  assert.match(s, /data-testid="busca-vazia">\s*<IlustracaoViva nome="busca" className="h-24 w-32" \/>\s*\{situacaoVazia\.tipo === "sem_disponibilidade"/);
  const nivel = s.slice(s.indexOf('data-testid="busca-vazia-nivel"'), s.indexOf('data-testid="busca-vazia"'));
  assert.doesNotMatch(nivel, /IlustracaoViva/);
  // O próximo passo do Prompt 48 continua: pedido, limpar/ampliar e alerta.
  for (const t of ["busca-vazia-pedido", "busca-vazia-limpar", "busca-vazia-ampliar", "Criar alerta desta busca"]) assert.ok(s.includes(t), t);
});

/** Pista 3 (mutantes P1–P4): o próximo passo de cada vazio (null = o vazio não tinha um; /buscar fica com o F3-4). */
const PROXIMO_PASSO: Record<string, string | null> = {
  "Ainda não há imóveis publicados em {name}": 'href="/dashboard/imoveis/novo"',
  "Ainda não operamos em {nome}": 'data-testid="cidade-sem-operacao-pedido"',
  "Ainda não há imóveis publicados perto de": "Ver todos os imóveis em {c.name}",
  "Ainda não há imóveis mobiliados publicados no": "<SalvarBusca",
  "Ainda não há imóvel publicado {perto}": 'data-testid="perto-de-avise-me"',
  "Nenhum imóvel ativo no momento.": null,
  'data-testid="busca-vazia-titulo"': null,
};

test("F3-5: o desenho é o 1.º filho do bloco vazio, sem ícone de linha ao lado, e o próximo passo continua", () => {
  // Pista 3: o F3-3 aceitava o desenho fora do ramo vazio (antes do ternário) e um `{false && …}`; os vazios que só abrem
  // com base de dados (cidade operada, polo, "perto de", proprietário) não têm E2E, por isso a trava tem de ser exacta.
  for (const [f, nome, cls, frase] of VAZIOS) {
    const s = ler(f);
    const tag = `<IlustracaoViva nome="${nome}" className="${cls}" />`;
    const esc = tag.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    // Asserção alterada (E1418 conformidade, mockup pedido-moradia tela 8, 17/12): na cidade sem operação o caminho deu
    // lugar ao «← Voltar»; o desenho continua logo depois dele e antes do h1.
    const abre = frase === "Ainda não operamos em {nome}" ? `← Voltar\\s*<\\/Link>\\s*${esc}\\s*<h1\\b` : `(\\? \\(|\\) : \\()\\s*<div\\b[^>]*>\\s*${esc}`;
    assert.match(s, new RegExp(abre), `${f}: o desenho abre o bloco do vazio, logo a seguir ao ramo`);
    const lucide = [...s.matchAll(/import\s*\{([^}]*)\}\s*from\s*"lucide-react"/g)].flatMap((m) =>
      m[1].split(",").map((x) => x.trim().split(/\s+as\s+/).pop()!).filter(Boolean),
    );
    const i = s.indexOf(tag);
    const j = s.indexOf(frase, i);
    for (const icone of lucide) assert.doesNotMatch(s.slice(i, j), new RegExp(`<${icone}\\b`), `${f}: o ícone ${icone} ao lado do desenho`);
    const passo = PROXIMO_PASSO[frase];
    if (passo) {
      const k = s.indexOf(passo, j);
      assert.ok(k > j && k - j < 1200, `${f}: o próximo passo (${passo}) continua no vazio`);
    }
  }
});
