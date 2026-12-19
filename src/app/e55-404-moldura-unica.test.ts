import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { dirname, join, relative, sep } from "node:path";
import { fonteSemComentarios } from "../lib/fonte-sem-comentarios.ts";
import { METADATA_DA_404 } from "../components/nao-encontrada/metadata-da-404.ts";

/*
  Item 55 — a 404 mostra o cabeçalho uma vez e o rodapé uma vez.
  O not-found.tsx da raiz desenha a casca inteira (cabeçalho, rodapé, barra de abas), porque a raiz não tem casca.
  Quando uma página dentro de um layout que JÁ desenha a casca chama notFound() e não há not-found.tsx mais perto, o Next
  usa o da raiz DENTRO desse layout: a casca sai duas vezes (anúncio novo, ligação antiga do perfil, guias, cidades…).
  Regra fechada:
   1. todo arquivo de src/app que chama notFound() debaixo de um layout com casca tem um not-found.tsx entre a sua pasta
      e a pasta desse layout (inclusive);
   2. nenhum not-found.tsx debaixo de um layout com casca importa peça da casca;
   3. o layout da raiz não desenha casca (a 404 das ligações sem rota fica com a casca da própria 404, uma vez).
  Pista 3 (#4900, W1–W14): o conteúdo e o metadata da 404 do (public) vêm da MESMA fonte que a 404 da raiz
  (ConteudoDa404 e METADATA_DA_404); o metadata lê-se do objeto exportado; o código lê-se sem comentários; e a regra 2
  segue reexportações e importações até às peças da casca (a 404 do (dashboard) não pode reexportar a da raiz).
*/
const APP = join(process.cwd(), "src", "app");

/** As peças da casca: quem as importa desenha cabeçalho, rodapé ou barra de abas. */
const PECAS_DA_CASCA = [
  "@/components/layout/footer",
  "@/components/layout/navbar",
  "@/components/layout/mobile-tab-bar",
  "@/components/layout/dashboard-shell",
  "@/components/menu-unico/cabecalho-publico",
  "@/components/app/app-header",
];

const importaCasca = (fonte: string) => PECAS_DA_CASCA.filter((p) => new RegExp(`from\\s+["']${p.replace(/[/@.-]/g, "\\$&")}["']`).test(fonte));

function arquivos(pasta: string): string[] {
  return readdirSync(pasta).flatMap((n) => {
    const c = join(pasta, n);
    if (statSync(c).isDirectory()) return arquivos(c);
    return /\.tsx?$/.test(n) && !/\.test\.tsx?$/.test(n) ? [c] : [];
  });
}

const todos = arquivos(APP);
/** Pista 3 (W4): o código sem comentários — um comentário não prova nada. */
const ler = (f: string) => fonteSemComentarios(readFileSync(f, "utf8"));
const SRC = join(process.cwd(), "src");

/** O ficheiro de um especificador de módulo (relativo ou "@/"), ou undefined se for de fora (node_modules). */
function resolver(de: string, esp: string): string | undefined {
  const base = esp.startsWith("@/") ? join(SRC, esp.slice(2)) : esp.startsWith(".") ? join(dirname(de), esp) : undefined;
  if (!base) return undefined;
  for (const c of [base, `${base}.tsx`, `${base}.ts`, join(base, "index.tsx"), join(base, "index.ts")]) if (existsSync(c) && statSync(c).isFile()) return c;
  return undefined;
}

/** As peças da casca que um ficheiro alcança: as que importa e as das importações e reexportações (export … from) dele. */
function cascaAlcancada(f: string, vistos = new Set<string>()): string[] {
  if (vistos.has(f)) return [];
  vistos.add(f);
  const fonte = ler(f);
  const achadas = new Set(importaCasca(fonte));
  for (const m of fonte.matchAll(/(?:^|[;\n])\s*(?:import|export)\b[^;]*?\bfrom\s+["']([^"']+)["']/g)) {
    const alvo = resolver(f, m[1]);
    if (alvo) for (const p of cascaAlcancada(alvo, vistos)) achadas.add(p);
  }
  return [...achadas];
}
const rel = (f: string) => relative(process.cwd(), f).split(sep).join("/");

/** Pastas cujo layout.tsx desenha a casca. */
const pastasComCasca = todos.filter((f) => /[\\/]layout\.tsx$/.test(f) && importaCasca(ler(f)).length > 0).map(dirname);

/** A pasta com casca mais próxima acima de `pasta` (ou ela própria). */
function cascaAcima(pasta: string): string | undefined {
  for (let p = pasta; p.startsWith(APP); p = dirname(p)) if (pastasComCasca.includes(p)) return p;
  return undefined;
}

const chamaNotFound = (fonte: string) => /\bnotFound\(\s*\)/.test(fonte) && /from\s+["']next\/navigation["']/.test(fonte);

test("há layouts com casca (o (public) e o (dashboard)) — a trava não roda no vazio", () => {
  const nomes = pastasComCasca.map(rel);
  assert.ok(nomes.includes("src/app/(public)"), `layouts com casca: ${nomes.join(", ")}`);
  assert.ok(nomes.includes("src/app/(dashboard)"), `layouts com casca: ${nomes.join(", ")}`);
});

test("o layout da raiz não desenha casca: a 404 da raiz é a única casca das ligações sem rota", () => {
  assert.deepEqual(importaCasca(ler(join(APP, "layout.tsx"))), []);
  assert.ok(!pastasComCasca.includes(APP));
  // A 404 da raiz desenha a sua casca uma vez: um cabeçalho e um rodapé.
  const raiz = ler(join(APP, "not-found.tsx"));
  assert.equal(raiz.match(/<Navbar\b/g)?.length, 1, "um <Navbar /> na 404 da raiz");
  assert.equal(raiz.match(/<Footer\b/g)?.length, 1, "um <Footer /> na 404 da raiz");
});

test("toda chamada a notFound() debaixo de um layout com casca tem um not-found.tsx dentro dessa casca", () => {
  const chamadores = todos.filter((f) => !/[\\/]not-found\.tsx$/.test(f) && chamaNotFound(ler(f)));
  const sob = chamadores.filter((f) => cascaAcima(dirname(f)));
  assert.ok(sob.length >= 9, `chamadores de notFound() sob casca: ${sob.length}`);
  const sem: string[] = [];
  for (const f of sob) {
    const topo = cascaAcima(dirname(f))!;
    // O notFound() de um layout.tsx cai no limite da pasta de CIMA (o not-found da própria pasta fica dentro dele).
    const inicio = /[\\/]layout\.tsx$/.test(f) ? dirname(dirname(f)) : dirname(f);
    if (!inicio.startsWith(topo)) {
      sem.push(rel(f));
      continue;
    }
    let achou = false;
    for (let p = inicio; ; p = dirname(p)) {
      if (existsSync(join(p, "not-found.tsx"))) {
        achou = true;
        break;
      }
      if (p === topo) break;
    }
    if (!achou) sem.push(rel(f));
  }
  assert.deepEqual(sem, [], "estas páginas caem no not-found da raiz e mostram a casca duas vezes");
});

test("nenhum not-found.tsx debaixo de um layout com casca importa peça da casca", () => {
  const dentro = todos.filter((f) => /[\\/]not-found\.tsx$/.test(f) && cascaAcima(dirname(f)));
  assert.ok(dentro.some((f) => rel(f) === "src/app/(public)/not-found.tsx"), "o not-found do (public) existe");
  // Pista 3 (W12): segue importações e reexportações — reexportar a 404 da raiz traz a casca dela.
  const comCasca = dentro.map((f) => [rel(f), cascaAlcancada(f)] as const).filter(([, p]) => p.length > 0);
  assert.deepEqual(comCasca, []);
  // A trava vê a casca por trás de uma reexportação: a 404 da raiz alcança-a.
  assert.ok(cascaAlcancada(join(APP, "not-found.tsx")).includes("@/components/layout/navbar"));
});

const MIOLO = join(SRC, "components", "nao-encontrada", "conteudo-da-404.tsx");

test("o metadata da 404 (objeto exportado): título «Página não encontrada» e robots null (sem o index, follow da raiz)", () => {
  assert.deepEqual(METADATA_DA_404, { title: "Página não encontrada", robots: null });
  assert.ok(Object.hasOwn(METADATA_DA_404, "robots") && METADATA_DA_404.robots === null, "a chave robots existe e é null");
  // A 404 da raiz e a do (public) exportam ESTE objeto, sem cópia.
  for (const f of [join(APP, "not-found.tsx"), join(APP, "(public)", "not-found.tsx")]) {
    const fonte = ler(f);
    assert.match(fonte, /import \{ METADATA_DA_404 \} from "@\/components\/nao-encontrada\/metadata-da-404";/, rel(f));
    assert.match(fonte, /export const metadata: Metadata = METADATA_DA_404;/, rel(f));
    assert.doesNotMatch(fonte, /robots\s*:|title\s*:/, `${rel(f)}: sem metadata próprio`);
  }
});

test("o miolo da 404 é uma fonte só: a raiz e o (public) desenham <ConteudoDa404 />, sem cópia", () => {
  const m = ler(MIOLO);
  // O que a Pista 3 mordeu (W1, W2, W5, W7, W8, W14), mais os destaques e a ajuda.
  assert.match(m, /<IlustracaoViva nome="caminho" className="h-36 w-48" \/>/, "a ilustração (W14)");
  assert.match(m, /<h1 className="[^"]*">Página não encontrada<\/h1>/, "o título (W5)");
  assert.match(m, /Não encontramos esta página\. Já que você está aqui, veja estes imóveis disponíveis\./, "a frase (W8)");
  assert.match(m, /<BuscaNaoEncontrada \/>/, "a busca (W2)");
  assert.match(m, /<script dangerouslySetInnerHTML=\{\{ __html: SCRIPT_GUARDA_BUSCA_404 \}\} \/>/, "a guarda da busca (W1)");
  assert.match(m, /<DestaquesDa404 \/>/);
  assert.match(m, /<Link\s+href="\/para-proprietarios"[^>]*data-testid="nao-encontrada-anunciar"\s*>\s*É proprietário\? Anuncie seu imóvel →/, "o anunciar (W7)");
  assert.match(m, /<Link href="\/ajuda"[^>]*data-testid="nao-encontrada-ajuda">\s*Precisa de ajuda\? Central de Ajuda →/);
  assert.doesNotMatch(m, /async\s+function|\bawait\b|listProperties/, "E961: sem leitura de dados");
  assert.deepEqual(importaCasca(m), [], "o miolo não traz casca");
  for (const f of [join(APP, "not-found.tsx"), join(APP, "(public)", "not-found.tsx")]) {
    const fonte = ler(f);
    assert.match(fonte, /import \{ ConteudoDa404 \} from "@\/components\/nao-encontrada\/conteudo-da-404";/, rel(f));
    assert.equal(fonte.match(/<ConteudoDa404 \/>/g)?.length, 1, `${rel(f)}: desenha o miolo uma vez`);
    // Nenhuma peça do miolo copiada ao lado do componente.
    assert.doesNotMatch(fonte, /<h1\b|<BuscaNaoEncontrada|SCRIPT_GUARDA_BUSCA_404|<DestaquesDa404|<IlustracaoViva|nao-encontrada-anunciar|Já que você está aqui/, `${rel(f)}: sem cópia do miolo`);
  }
});

test("o not-found do (public) é só o invólucro do miolo, sem casca nem <main> (o layout já os põe)", () => {
  const f = ler(join(APP, "(public)", "not-found.tsx"));
  assert.match(f, /<div className="container-page flex flex-col items-center py-12 text-center" data-testid="publico-nao-encontrado">\s*<ConteudoDa404 \/>\s*<\/div>/);
  assert.doesNotMatch(f, /<main\b/, "o layout do (public) já abre o <main id=\"conteudo\">");
  assert.doesNotMatch(f, /PularParaConteudo|AvisoTestes/);
  assert.doesNotMatch(f, /async\s+function|\bawait\b|listProperties/);
});

test("o not-found do (dashboard) reexporta a 404 do painel, default e metadata (Pista 3: W11, W12)", () => {
  assert.equal(ler(join(APP, "(dashboard)", "not-found.tsx")).trim(), 'export { default, metadata } from "./dashboard/not-found";');
  const painel = ler(join(APP, "(dashboard)", "dashboard", "not-found.tsx"));
  assert.match(painel, /export const metadata: Metadata = \{ title: "Página não encontrada", robots: null \};/);
  assert.match(painel, /export default function NaoEncontradoNoPainel\(\)/);
  assert.deepEqual(cascaAlcancada(join(APP, "(dashboard)", "not-found.tsx")), []);
});

test("o T9624 corre na prévia: as suas describes levam @criticos (decisão do Gerente, #4900)", () => {
  const spec = readFileSync(join(process.cwd(), "tests", "e2e", "specs", "t9624-i55-404-moldura-unica.spec.ts"), "utf8");
  assert.match(spec, /test\.describe\(`T9624 — 404 com a casca uma vez a \$\{largura\} px @criticos`/);
  assert.match(spec, /\[\[390, 844\], \[1280, 900\]\]/, "as duas larguras da especificação");
});
