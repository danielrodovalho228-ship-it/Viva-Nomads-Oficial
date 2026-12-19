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
  for (const f of ["src/lib/data/conforto-actions.ts", "src/lib/data/estrutura-actions.ts", "src/lib/data/nivel-actions.ts"]) {
    const a = ler(f);
    assert.match(a, /revalidatePath\("\/buscar"\);\n\s*revalidateTag\(ETIQUETA_BUSCA_PUBLICA, \{ expire: 0 \}\);/, f);
    assert.match(a, /import \{ ETIQUETA_BUSCA_PUBLICA \} from "@\/lib\/busca\/cache-da-busca";/, f);
  }
});
