/*
  E1374, fornada 1 (ordem aprovada pelo Gerente, 09/12): a família ilustrada da Viva (E1370) nas páginas 404 e de erro.
    • dois desenhos novos da família: "caminho" (a placa num caminho: 404) e "reparo" (a casa com a chave: erro / obra);
    • 404 do site, do anúncio, do avaliador e do painel → "caminho"; erro da raiz, do público, do painel e do admin e o
      "Em construção" do painel → "reparo";
    • os desenhos antigos (src/components/illustrations.tsx, outra paleta e com gradiente) saem do site;
    • global-error.tsx fica sem desenho: não carrega o CSS global, e os tokens ilustra-* não valeriam lá;
    • exceção à regra dos estados vazios (Prompt 48), aberta pelo Gerente para a família ilustrada nos termos da dos
      Favoritos: o EmptyState aceita `ilustracao` (só um nome da família); sem ela fica o ícone pequeno, como antes.
  Os desenhos em si (chão, paleta, sem sombra) são cobrados pela trava da E1370, que lê NOMES_ILUSTRACAO.
  Roda: node --test src/lib/e1374-f1-404-erros.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { fonteSemComentarios } from "./fonte-sem-comentarios.ts";
import { NOMES_ILUSTRACAO } from "./ilustracoes/nomes.ts";

const SRC = new URL("../", import.meta.url).pathname;
const ler = (p: string) => fonteSemComentarios(readFileSync(join(SRC, p), "utf8"));
const IMPORT = 'import { IlustracaoViva } from "@/components/ilustracoes/ilustracao-viva";';

/** Página → [desenho, classes de tamanho]. As páginas inteiras levam o desenho grande; os cartões do painel, o menor. */
const PAGINAS: Record<string, [string, string]> = {
  // Asserção alterada (item 55, Pista 3 no #4900): o desenho da 404 do site mora na fonte única do miolo, que a raiz e o
  // (public) desenham (<ConteudoDa404 />); a raiz já não tem o desenho próprio.
  "components/nao-encontrada/conteudo-da-404.tsx": ["caminho", "h-36 w-48"],
  "app/(public)/imoveis/[id]/not-found.tsx": ["caminho", "h-36 w-48"],
  "app/(public)/avaliadores/[numero]/not-found.tsx": ["caminho", "h-36 w-48"],
  "app/(dashboard)/dashboard/not-found.tsx": ["caminho", "mx-auto h-24 w-32"],
  "app/error.tsx": ["reparo", "h-36 w-48"],
  "app/(public)/error.tsx": ["reparo", "h-36 w-48"],
  "app/(dashboard)/dashboard/error.tsx": ["reparo", "mx-auto h-24 w-32"],
  "app/(dashboard)/admin/error.tsx": ["reparo", "mx-auto h-24 w-32"],
};

test("F1-1: a família ganha 'caminho' e 'reparo'", () => {
  assert.ok(NOMES_ILUSTRACAO.includes("caminho" as never));
  assert.ok(NOMES_ILUSTRACAO.includes("reparo" as never));
});

test("F1-2: cada 404 e cada página de erro abre com o seu desenho, antes do título", () => {
  for (const [pagina, [nome, tamanho]] of Object.entries(PAGINAS)) {
    const f = ler(pagina);
    assert.ok(f.includes(IMPORT), `${pagina}: falta o import`);
    const tag = `<IlustracaoViva nome="${nome}" className="${tamanho}" />`;
    assert.equal(f.split(tag).length - 1, 1, `${pagina}: falta ${tag}`);
    assert.ok(f.indexOf(tag) < f.indexOf("<h1"), `${pagina}: o desenho vem antes do título`);
    assert.equal((f.match(/<IlustracaoViva\b/g) ?? []).length, 1, `${pagina}: um desenho só`);
  }
});

test("F1-3: os desenhos antigos saem do site; global-error fica sem desenho", () => {
  assert.equal(existsSync(join(SRC, "components/illustrations.tsx")), false, "components/illustrations.tsx ainda existe");
  const usam: string[] = [];
  const andar = (dir: string) => {
    for (const n of readdirSync(join(SRC, dir))) {
      const rel = join(dir, n);
      if (statSync(join(SRC, rel)).isDirectory()) andar(rel);
      else if (/\.tsx?$/.test(n) && !/\.test\.tsx?$/.test(n) && /@\/components\/illustrations"|Illustration\b/.test(ler(rel))) usam.push(rel);
    }
  };
  andar(".");
  assert.deepEqual(usam, []);
  assert.doesNotMatch(ler("app/global-error.tsx"), /IlustracaoViva|ilustra-/);
});

test("F1-4: EmptyState aceita um desenho da família (exceção ao Prompt 48) e o 'Em construção' usa 'reparo'", () => {
  const p = ler("components/dashboard/primitives.tsx");
  const bloco = p.slice(p.indexOf("export function EmptyState"), p.indexOf("export function FilaVazia"));
  assert.match(bloco, /ilustracao\?: NomeIlustracao;/, "o prop só aceita um nome da família");
  assert.match(bloco, /\{ilustracao \? \(\s*<IlustracaoViva nome=\{ilustracao\} className="h-24 w-32" \/>\s*\) : \(\s*Icon &&/, "com o desenho, sai o ícone");
  assert.match(bloco, /ilustracao \? "flex flex-col items-center text-center" : "flex items-start gap-3"/, "com o desenho, tudo ao centro");
  const em = p.slice(p.indexOf("export function EmConstrucao"), p.indexOf("export function PageTitle"));
  assert.match(em, /<EmptyState\s+ilustracao="reparo"/);
  assert.doesNotMatch(em, /icon=\{HardHat\}/);
});
