/*
  Adequação silenciosa (cura). O anúncio ATIVO abaixo do padrão mínimo ("em adequação") saía só da /buscar, pelo filtro
  do navegador; nas outras superfícies públicas continuava, e o dono não sabia de nada. Agora há uma função única de
  visibilidade pública (src/lib/anuncio/visibilidade-publica.ts) e cada superfície passa por ela. Um teste por superfície.
  Corre as leituras REAIS com um Supabase em memória (harness ./adequacao-harness/loader.mjs).
  Roda: node --test src/lib/anuncio/adequacao-silenciosa.test.ts
*/
import { register } from "node:module";
import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

register("./adequacao-harness/loader.mjs", import.meta.url);

type Linha = Record<string, unknown>;
interface Banco {
  tabelas: Record<string, Linha[]>;
  rpc: Record<string, Linha[]>;
  escritas: string[];
}
const ADQ = { sb: null as unknown, avisos: [] as Record<string, unknown>[] };
(globalThis as Record<string, unknown>).__ADQ = ADQ;
let B: Banco;

function cliente(): unknown {
  return {
    auth: { getUser: async () => ({ data: { user: null } }), admin: { getUserById: async () => ({ data: { user: null } }) } },
    storage: { from: () => ({ getPublicUrl: (p: string) => ({ data: { publicUrl: p } }), createSignedUrl: async () => ({ data: null }), list: async () => ({ data: [] }) }) },
    rpc: async (nome: string) => ({ data: B.rpc[nome] ?? [], error: null }),
    from(tabela: string) {
      const filtros: ((r: Linha) => boolean)[] = [];
      let op = "select";
      const q: Record<string, unknown> = {};
      const corre = (unico: boolean) => {
        if (op !== "select") {
          B.escritas.push(`${tabela}:${op}`);
          return { data: unico ? { id: "x" } : [], error: null };
        }
        const linhas = (B.tabelas[tabela] ?? []).filter((r) => filtros.every((f) => f(r)));
        return unico ? { data: linhas[0] ?? null, error: null } : { data: linhas, error: null, count: linhas.length };
      };
      for (const m of ["select", "order", "limit", "range", "returns", "neq", "gte", "lte", "lt", "gt", "or", "match", "filter", "not", "is", "contains", "overlaps"]) q[m] = () => q;
      q.eq = (c: string, v: unknown) => (filtros.push((r) => r[c] === v), q);
      q.in = (c: string, v: unknown[]) => (filtros.push((r) => v.includes(r[c])), q);
      q.ilike = (c: string, v: string) => (filtros.push((r) => String(r[c] ?? "").toLowerCase() === v.toLowerCase()), q);
      for (const m of ["insert", "update", "upsert", "delete"]) q[m] = () => ((op = m), q);
      q.maybeSingle = () => Promise.resolve(corre(true));
      q.single = () => Promise.resolve(corre(true));
      q.then = (ok: (r: unknown) => unknown, ko?: (e: unknown) => unknown) => Promise.resolve(corre(false)).then(ok, ko);
      return q;
    },
  };
}

const DONO = "11111111-0000-4000-8000-000000000001";
const OK = "aaaaaaaa-0000-4000-8000-00000000000a"; // conforto
const ADEQ = "bbbbbbbb-0000-4000-8000-00000000000b"; // em adequação
const SEM = "cccccccc-0000-4000-8000-00000000000c"; // sem nível calculado
const imovel = (id: string, titulo: string): Linha => ({
  id, owner_id: DONO, title: titulo, city: "Uberlândia", state: "MG", address: "Centro", status: "active", monthly_price: 3000,
  bedrooms: 1, bathrooms: 1, created_at: "2026-11-01T00:00:00Z", property_type: "apartamento",
});

beforeEach(() => {
  B = {
    tabelas: {
      properties: [imovel(OK, "Studio no nível"), imovel(ADEQ, "Studio em adequação"), imovel(SEM, "Studio sem nível")],
      imovel_nivel: [
        { property_id: OK, nivel: "conforto", nivel_vistoriado_em: null },
        { property_id: ADEQ, nivel: "em_adequacao", nivel_vistoriado_em: null },
      ],
      profiles: [{ id: DONO, email: "dono@exemplo.test", full_name: "Dora Dona", is_teste: false }],
    },
    rpc: {},
    escritas: [],
  };
  ADQ.sb = cliente();
  ADQ.avisos = [];
});

const ler = (p: string) => readFileSync(new URL(`../../../${p}`, import.meta.url), "utf8");
const nossos = (ids: string[]) => ids.filter((id) => [OK, ADEQ, SEM].includes(id)).sort();

// ─── A regra única ────────────────────────────────────────────────────────────────────────────────────────────────────
test("AS-0 a regra única: ativo aparece; em adequação ou fora do ar não; sem nível continua a aparecer", async () => {
  const v = await import("./visibilidade-publica.ts");
  assert.deepEqual(v.visibilidadePublica({ status: "active", nivel: "conforto" }), { visivel: true });
  assert.deepEqual(v.visibilidadePublica({ status: "active", nivel: null }), { visivel: true });
  assert.deepEqual(v.visibilidadePublica({ status: "active", nivel: "em_adequacao" }), { visivel: false, motivo: "em_adequacao" });
  assert.deepEqual(v.visibilidadePublica({ status: "paused", nivel: "premium" }), { visivel: false, motivo: "fora_do_ar" });
  assert.equal(v.motivoForaDaBusca({ status: "paused", nivel: "em_adequacao" }), null, "pausado não é 'fora da busca' por adequação");
  assert.equal(v.saiuDaBuscaAgora("essencial", "em_adequacao"), true);
  assert.equal(v.saiuDaBuscaAgora(null, "em_adequacao"), true);
  assert.equal(v.saiuDaBuscaAgora("em_adequacao", "em_adequacao"), false, "uma notificação só: já estava fora");
  assert.equal(v.saiuDaBuscaAgora("conforto", "essencial"), false);
  assert.equal(v.TEXTO_ANUNCIO_INDISPONIVEL, "Este anúncio não está disponível no momento");
});

// ─── A fonte de todas as listas públicas ──────────────────────────────────────────────────────────────────────────────
test("AS-1 listProperties (a fonte da busca, home, cidades, perto de, comparar, sitemap e API) tira o anúncio em adequação", async () => {
  const { listProperties } = await import("../data/properties.ts");
  const ids = nossos((await listProperties()).map((p) => p.id));
  assert.deepEqual(ids, [OK, SEM].sort());
  const comTeste = nossos((await listProperties({ incluirTeste: true })).map((p) => p.id));
  assert.deepEqual(comTeste, [OK, SEM].sort(), "nem a conta de teste vê o anúncio em adequação");
});

const SUPERFICIES: [string, string, RegExp][] = [
  ["AS-2 busca", "src/app/(public)/buscar/page.tsx", /listProperties\(/],
  ["AS-3 home", "src/app/(public)/page.tsx", /listProperties\(/],
  ["AS-4 páginas de cidade", "src/app/(public)/cidades/[cidade]/page.tsx", /listPropertiesByCity\(/],
  ["AS-4b lista de cidades", "src/app/(public)/cidades/page.tsx", /listPropertiesByCity\(/],
  ["AS-4c bairro/polo da cidade", "src/app/(public)/cidades/[cidade]/[polo]/page.tsx", /listPropertiesByCity\(/],
  ["AS-5 perto de", "src/app/(public)/imoveis-perto-de/[slug]/page.tsx", /listProperties\(/],
  ["AS-6 comparar", "src/app/(public)/comparar/page.tsx", /listProperties\(/],
  ["AS-7 sitemap", "src/app/sitemap.ts", /listProperties\(/],
  ["AS-8 API pública", "src/app/api/properties/route.ts", /listProperties\(/],
];
for (const [nome, arquivo, fonte] of SUPERFICIES) {
  test(`${nome}: lê só da lista pública filtrada (${arquivo}), nunca direto do banco`, () => {
    const s = ler(arquivo);
    assert.match(s, fonte);
    assert.doesNotMatch(s, /from\("properties"\)/, "sem consulta própria que fuja da regra");
  });
}

test("AS-4d listPropertiesByCity herda o filtro (lê de listProperties)", async () => {
  const { listPropertiesByCity } = await import("../data/properties.ts");
  assert.deepEqual(nossos((await listPropertiesByCity("Uberlândia")).map((p) => p.id)), [OK, SEM].sort());
});

test("AS-2b a busca no navegador usa a MESMA regra (não uma cópia)", () => {
  const s = ler("src/app/(public)/buscar/search-client.tsx");
  assert.match(s, /if \(!cumpreGarantiaMinima\(p\)\) return false;/);
  assert.doesNotMatch(s, /nivel === "em_adequacao"/, "sem cópia da regra no navegador");
  assert.match(ler("src/lib/busca/garantia-minima.ts"), /return visivelPublicamente\(\{ nivel: p\.nivel \}\);/, "a garantia mínima delega na regra única");
});

// ─── Página direta ────────────────────────────────────────────────────────────────────────────────────────────────────
test("AS-9 página direta: getProperty traz o nível e a página mostra 'não disponível' (sem 404) ao anúncio em adequação", async () => {
  const { getProperty } = await import("../data/properties.ts");
  const p = await getProperty(ADEQ);
  assert.equal(p?.nivel, "em_adequacao", "getProperty traz o nível");
  const pg = ler("src/app/(public)/imoveis/[id]/page.tsx");
  assert.match(pg, /if \(motivoForaDaBusca\(property\)\) return <AnuncioIndisponivel titulo=\{property\.title\} cidade=\{property\.city\} \/>;/);
  assert.ok(pg.indexOf("motivoForaDaBusca(property)") < pg.indexOf("listProperties(),"), "antes de montar o anúncio");
  const comp = ler("src/components/anuncio/anuncio-indisponivel.tsx");
  assert.match(comp, /TEXTO_ANUNCIO_INDISPONIVEL/);
  assert.doesNotMatch(comp, /monthly|preço|price|photos/i, "sem preço, sem fotos");
  assert.doesNotMatch(ler("src/app/(public)/imoveis/[id]/layout.tsx"), /motivoForaDaBusca/, "o layout não o manda para 404");
});

// ─── Painel do dono ───────────────────────────────────────────────────────────────────────────────────────────────────
test("AS-10 painel: 'Fora da busca' com o motivo e a ligação para resolver", async () => {
  const v = await import("./visibilidade-publica.ts");
  const f = v.foraDaBuscaNoPainel({ id: ADEQ, status: "active", nivel: "em_adequacao" });
  assert.deepEqual(f, {
    rotulo: "Fora da busca",
    motivo: "O anúncio está abaixo do padrão mínimo Viva: falta comprovar itens obrigatórios.",
    acao: "Completar o padrão mínimo",
    href: `/dashboard/imoveis/${ADEQ}/editar#secao-nivel`,
  });
  assert.equal(v.foraDaBuscaNoPainel({ id: OK, status: "active", nivel: "conforto" }), null);
  assert.equal(v.foraDaBuscaNoPainel({ id: ADEQ, status: "draft", nivel: "em_adequacao" }), null, "rascunho não está na busca de qualquer forma");
  const c = ler("src/app/(dashboard)/dashboard/imoveis/imoveis-client.tsx");
  assert.match(c, /foraDaBuscaNoPainel\(\{ id: p\.id, status: p\.status, nivel: p\.nivel \}\)/);
  assert.match(c, /data-testid="fora-da-busca"/);
  assert.match(c, /data-testid="fora-da-busca-resolver"/);
});

// ─── Correspondência de pedidos ───────────────────────────────────────────────────────────────────────────────────────
test("AS-11 correspondência de pedidos: o par com imóvel em adequação não conta (nem aviso ao dono, nem tela)", async () => {
  const par = (imovelId: string) => ({ pedido_id: "p1", imovel_id: imovelId, dono_id: DONO, titulo: "t", situacao: "compativel", nota: 80, total_mensal: 3000, orcamento: 3500, ocupantes: 1, prazo_dias: 60, min_dias: 30, max_dias: 365, entrada: "2027-01-10" });
  B.rpc.compatibilidade_pedidos = [par(OK), par(ADEQ), par(SEM)];
  const { paresCompat } = await import("../data/pedidos-compat.ts");
  const pares = await paresCompat(ADQ.sb as never, { pedido: "p1" });
  assert.deepEqual(pares.map((p) => p.imovel_id).sort(), [OK, SEM].sort());
  const pv = ler("src/lib/notifications/proativos-servidor.ts");
  assert.match(pv, /const foraDaBusca = await imoveisForaDaBusca\(admin, linhasPares\.map\(\(x\) => x\.imovel_id\)\);/, "o cartão do pedido compatível lê a regra");
  assert.match(pv, /\.filter\(\(x\) => x\.situacao === "compativel" && !foraDaBusca\.has\(x\.imovel_id\)\)/, "e tira o imóvel em adequação do cartão");
});

// ─── Alertas de buscas guardadas ──────────────────────────────────────────────────────────────────────────────────────
test("AS-12 alertas de buscas guardadas: o anúncio em adequação não dispara alerta, nem sai no e-mail", async () => {
  B.tabelas.buscas_salvas = [{ id: "b1", usuario_id: "22222222-0000-4000-8000-000000000002", parametros: "cidade=Uberl%C3%A2ndia", alerta_ativo: true }];
  const { avisarBuscasDoImovel } = await import("../data/alerta-busca-servidor.ts");
  const r = await avisarBuscasDoImovel(ADEQ);
  assert.deepEqual(r, { combinam: 0, enviados: 0 });
  assert.deepEqual(B.escritas, [], "nada registado em alertas_busca_envios");
  const pv = ler("src/lib/notifications/proativos-servidor.ts");
  const lote = pv.slice(pv.indexOf("async function itensDoLote"), pv.indexOf("tipo: \"imovel\""));
  assert.match(lote, /visivelPublicamente\(\{ status: r\.status as string, nivel: niveis\.get\(l\.ref_id\) \?\? null \}\)/, "o lote descarta o imóvel em adequação");
});

// ─── A notificação única ──────────────────────────────────────────────────────────────────────────────────────────────
test("AS-13 notificação: uma só (sino e e-mail), com o motivo e a ligação para resolver; pausado não recebe", async () => {
  const { avisarForaDaBusca } = await import("../niveis/avisos.ts");
  await avisarForaDaBusca(ADQ.sb as never, ADEQ);
  assert.equal(ADQ.avisos.length, 1, "uma notificação");
  const a = ADQ.avisos[0];
  assert.equal(a.userId, DONO, "sino");
  assert.equal(a.email, "dono@exemplo.test", "e-mail");
  assert.equal(a.pushUrl, `/dashboard/imoveis/${ADEQ}/editar#secao-nivel`);
  assert.equal(a.ctaLabel, "Completar o padrão mínimo");
  const corpo = (a.body as (n: string) => string)("Dora");
  assert.match(corpo, /saiu da busca/);
  assert.match(corpo, /abaixo do padrão mínimo/);
  ADQ.avisos = [];
  (B.tabelas.properties.find((p) => p.id === ADEQ) as Linha).status = "paused";
  await avisarForaDaBusca(ADQ.sb as never, ADEQ);
  assert.equal(ADQ.avisos.length, 0, "pausado não está na busca: nada a avisar");
  const s = ler("src/lib/niveis/servidor.ts");
  assert.match(s, /if \(antesLido && saiuDaBuscaAgora\(antes, resultado\.nivel\)\) await avisarForaDaBusca\(admin, propertyId\)\.catch\(\(\) => null\);/);
  assert.match(s, /const antesLido = antes !== null \|\| \(await nivelGravado\(admin, propertyId\)\.then\(\(\) => true, \(\) => false\)\);/, "leitura falhada não é transição");
});
