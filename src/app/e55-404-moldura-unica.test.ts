import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { dirname, join, relative, sep } from "node:path";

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
const ler = (f: string) => readFileSync(f, "utf8");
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
  const comCasca = dentro.map((f) => [rel(f), importaCasca(ler(f))] as const).filter(([, p]) => p.length > 0);
  assert.deepEqual(comCasca, []);
});

test("o not-found do (public) é o conteúdo da 404, sem casca nem <main> (o layout já os põe)", () => {
  const f = ler(join(APP, "(public)", "not-found.tsx"));
  assert.match(f, /data-testid="publico-nao-encontrado"/);
  assert.match(f, />Página não encontrada</);
  assert.match(f, /<DestaquesDa404 \/>/);
  assert.match(f, /data-testid="nao-encontrada-anunciar"/);
  assert.match(f, /data-testid="nao-encontrada-ajuda"/);
  assert.doesNotMatch(f, /<main\b/, "o layout do (public) já abre o <main id=\"conteudo\">");
  assert.doesNotMatch(f, /PularParaConteudo|AvisoTestes/);
  // E961: sem leitura de dados no servidor (o Next manda o not-found no HTML de toda página do grupo).
  assert.doesNotMatch(f, /async\s+function|\bawait\b|listProperties/);
  assert.match(f, /robots:\s*null/);
});

test("o T9624 corre na prévia: as suas describes levam @criticos (decisão do Gerente, #4900)", () => {
  const spec = readFileSync(join(process.cwd(), "tests", "e2e", "specs", "t9624-i55-404-moldura-unica.spec.ts"), "utf8");
  assert.match(spec, /test\.describe\(`T9624 — 404 com a casca uma vez a \$\{largura\} px @criticos`/);
  assert.match(spec, /\[\[390, 844\], \[1280, 900\]\]/, "as duas larguras da especificação");
});
