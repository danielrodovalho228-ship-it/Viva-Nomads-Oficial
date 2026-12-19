/*
  Cache da /buscar, a ligação (regras do §28). A regra pura está em cache-da-busca.test.ts; aqui prende-se ONDE ela entra:
    - listProperties: a visibilidade (consulta fresca + filtro de teste), as fotos, a ocupação (chave de serviço e a data
      de hoje), a nota fiscal do dono (chave de serviço) e o selo pelo motor (chave de serviço e a hora) ficam FORA da
      cache, a cada visita; só os 9 enriquecimentos públicos (chave anónima) passam por ela;
    - a chave leva o updated_at de cada linha: gravação na linha do anúncio → enriquecimento fresco na visita seguinte;
    - a página /buscar continua a ler a sessão (HTML nunca guardado: Cache-Control privado, provado no laboratório);
    - as ações que já mandavam refazer a /buscar invalidam também a etiqueta.
*/
import { test } from "node:test";
import { execFileSync } from "node:child_process";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const ler = (p: string) => readFileSync(new URL(`../../../${p}`, import.meta.url), "utf8");
const PROPS = ler("src/lib/data/properties.ts");

/** O corpo de uma função de topo (do cabeçalho até à chaveta que fecha na coluna 0). */
function corpo(fonte: string, cabecalho: string): string {
  const i = fonte.indexOf(cabecalho);
  assert.ok(i >= 0, `sem ${cabecalho}`);
  const fim = fonte.indexOf("\n}\n", i);
  return fonte.slice(i, fim + 2);
}

const ENRIQUECIMENTOS = [
  "attachReviewAggregates",
  "attachComodidadesFiltro",
  "attachAcessibilidade",
  "attachPrecoJusto",
  "attachPetsRegras",
  "attachInternet",
  "attachNivel",
  "attachRuido",
  "attachNegociacao",
] as const;

test("só os 9 enriquecimentos públicos entram na cache, na ordem de antes", () => {
  const e = corpo(PROPS, "async function enriquecerPublico(");
  const chamadas = [...e.matchAll(/await (attach\w+)\(supabase, mapped\)/g)].map((m) => m[1]);
  assert.deepEqual(chamadas, [...ENRIQUECIMENTOS]);
  // O selo pelo motor lê com a chave de serviço e depende da hora: nunca dentro da cache.
  assert.match(e, /if \(!PRECO_JUSTO_COMPARADOR\) await attachPrecoJusto\(supabase, mapped\);/);
  for (const fora of ["attachCoverPhotos", "attachBloqueios", "attachNotaDono", "attachPrecoJustoPeloMotor", "semAnunciosDeTeste", "createAdminClient", "createClient("]) {
    assert.ok(!e.includes(fora), `${fora} não pode estar na cache`);
  }
  // E nenhum dos 9 lê com a chave de serviço.
  for (const f of ENRIQUECIMENTOS) {
    const c = corpo(PROPS, `async function ${f}(`);
    assert.doesNotMatch(c, /createAdminClient/, f);
    if (f !== "attachPrecoJusto") assert.doesNotMatch(c, /PeloMotor/, f);
  }
});

test("listProperties: visibilidade, fotos, ocupação, nota do dono e motor frescos; os enriquecimentos pela cache", () => {
  const l = corpo(PROPS, "export async function listProperties(");
  // A consulta fresca leva o updated_at só para a chave (o rowToProperty não o passa ao navegador).
  assert.match(l, /\.select\(`\$\{PROPERTY_PUBLIC_COLUMNS\}, updated_at`\)/);
  assert.doesNotMatch(corpo(PROPS, "function rowToProperty("), /updated_at/);
  const ordem = [
    "semAnunciosDeTesteNaVitrine(",
    "attachCoverPhotos(supabase, mapped)",
    "enriquecerComCache(mapped, {",
    "if (PRECO_JUSTO_COMPARADOR) await attachPrecoJusto(supabase, mapped);",
    "attachBloqueios(supabase, mapped)",
    "attachNotaDono(mapped,",
  ];
  let ultimo = -1;
  for (const passo of ordem) {
    const i = l.indexOf(passo);
    assert.ok(i > ultimo, `fora de ordem ou ausente: ${passo}`);
    ultimo = i;
  }
  assert.match(l, /enriquecerComCache\(mapped, \{ cliente: supabase, enriquecer: enriquecerPublico, guardar: unstable_cache, versao: versaoDasLinhas\(linhas\) \}\)/);
  // Nenhum enriquecimento ficou chamado à mão fora da cache (seria ler duas vezes, ou fresco por engano).
  for (const f of ENRIQUECIMENTOS) {
    if (f === "attachPrecoJusto") continue;
    assert.ok(!l.includes(`await ${f}(`), `${f} fora da cache`);
  }
  assert.match(PROPS, /import \{ unstable_cache \} from "next\/cache";/);
  assert.match(corpo(PROPS, "function versaoDasLinhas("), /`\$\{r\.id\}@\$\{r\.updated_at \?\? ""\}`/);
});

test("HTML nunca guardado: a /buscar continua a ler a sessão e não se declara estática", () => {
  const pagina = ler("src/app/(public)/buscar/page.tsx");
  assert.match(pagina, /const incluirTeste = await buscaComAnunciosDeTeste\(\);/);
  assert.match(pagina, /await searchParams;/);
  for (const proibido of [/force-static/, /"use cache"/, /unstable_cache/, /dynamic = "error"/]) assert.doesNotMatch(pagina, proibido, String(proibido));
});

test("as ações que refaziam a /buscar invalidam também a etiqueta (já, sem servir o antigo)", () => {
  // Asserção alterada (nota da Pista 3 no #4902, 19/12): nas Server Actions o guia do Next 16 pede updateTag
  // (node_modules/next/dist/docs/01-app/03-api-reference/04-functions/updateTag.md): a visita seguinte espera pelos
  // dados frescos, sem servir o antigo. Antes: revalidateTag(ETIQUETA_BUSCA_PUBLICA, { expire: 0 }).
  for (const f of ["src/lib/data/conforto-actions.ts", "src/lib/data/estrutura-actions.ts", "src/lib/data/nivel-actions.ts"]) {
    const a = ler(f);
    assert.match(a, /^"use server";/, `${f}: updateTag só vale dentro de Server Actions`);
    assert.match(a, /revalidatePath\("\/buscar"\);\n\s*updateTag\(ETIQUETA_BUSCA_PUBLICA\);/, f);
    assert.doesNotMatch(a, /revalidateTag\(ETIQUETA_BUSCA_PUBLICA/, `${f}: a etiqueta da busca não volta ao revalidateTag`);
    assert.match(a, /import \{[^}]*\bupdateTag\b[^}]*\} from "next\/cache";/, f);
    assert.match(a, /import \{ ETIQUETA_BUSCA_PUBLICA \} from "@\/lib\/busca\/cache-da-busca";/, f);
  }
});

test("o updateTag só corre como Server Action: as funções que lá chegam só se importam em ficheiros de cliente", () => {
  // O guia do Next 16 (updateTag.md): «can only be called from within Server Actions». Uma rota ou um componente do
  // servidor que importasse estas funções e as chamasse diretamente falharia em execução.
  const chegamAoUpdateTag: Record<string, string[]> = {
    "conforto-actions": ["confirmarConforto"],
    "estrutura-actions": ["salvarChecklistEstrutura"],
    "nivel-actions": ["salvarItemNivel", "salvarRuido", "salvarExtras", "analisarFotoNivel"],
    "avaliacoes-resposta-actions": ["decidirRevisaoAvaliacao"],
  };
  const ficheiros = execFileSync("git", ["ls-files", "src/*.ts", "src/*.tsx"], { encoding: "utf8" })
    .split("\n")
    .filter((f) => f && !/\.test\.tsx?$/.test(f));
  let vistos = 0;
  for (const f of ficheiros) {
    const t = ler(f);
    for (const [modulo, funcoes] of Object.entries(chegamAoUpdateTag)) {
      for (const [, nomes] of t.matchAll(new RegExp(`import \\{([^}]*)\\} from "@/lib/data/${modulo}"`, "g"))) {
        const usadas = funcoes.filter((fn) => new RegExp(`\\b${fn}\\b`).test(nomes));
        if (!usadas.length) continue;
        vistos++;
        assert.match(t, /^"use client";/, `${f} importa ${usadas.join(", ")} (updateTag) sem ser ficheiro de cliente`);
      }
    }
  }
  assert.ok(vistos >= 7, `esperava os chamadores de cliente conhecidos, vi ${vistos}`);
});

test("decisão do coordenador (19/12): a avaliação que a equipe tira do ar sai na hora, sem esperar os 60 s", () => {
  // «Um texto escondido ou removido pela equipe sai na hora, pela invalidação da tag no momento da decisão, e nunca
  // espera os 60 s.» O texto vive na página do anúncio (ISR de 60 s); a nota e a contagem, na cache da /buscar.
  const a = ler("src/lib/data/avaliacoes-resposta-actions.ts");
  assert.match(a, /^"use server";/);
  assert.match(a, /import \{[^}]*\bupdateTag\b[^}]*\} from "next\/cache";/);
  assert.match(a, /import \{ ETIQUETA_BUSCA_PUBLICA \} from "@\/lib\/busca\/cache-da-busca";/);
  const inicio = a.indexOf("export async function decidirRevisaoAvaliacao(");
  assert.ok(inicio > 0);
  const corpo = a.slice(inicio, a.indexOf("\n}\n", inicio));
  const removida = corpo.slice(corpo.indexOf('if (decisao === "removida")'));
  const saiuDoAr = removida.indexOf("if (e2)");
  assert.ok(saiuDoAr > 0, "o ramo «removida» confere o erro da gravação");
  const depois = removida.slice(saiuDoAr);
  assert.match(depois, /revalidatePath\(`\/imoveis\/\$\{\w+\}`\);/, "a página do anúncio é refeita já");
  assert.match(depois, /updateTag\(ETIQUETA_BUSCA_PUBLICA\);/, "a nota e a contagem da /buscar saem já");
  assert.match(depois, /\.from\("avaliacoes"\)\s*\.select\("imovel_id"\)/, "o anúncio vem da própria avaliação");
});
