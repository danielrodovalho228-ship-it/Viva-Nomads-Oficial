/*
  Pista 3 — mordida do #4572 na cabeça 3649ad8e2 (E1436). Mata dois sobreviventes da cura do autor:
   K7 — a trava do ativo julgava todas as fotos pedidas, não as primeiras COERENCIA_MAX_FOTOS (40) da conferência: com
        41 fotos a impressão não batia com o veredito gravado e a recusa sumia;
   K9 — a reativação só recusava porque havia outras faltas: com a coerência como ÚNICA falta, o anúncio voltava a ativo.
  Usa o mesmo Supabase falso do teste do autor (./e1436-publico-harness/loader.mjs).
  Roda: node --import /var/tmp/pgmod/gancho.mjs --test src/lib/data/e1436-pista3.test.ts (ou a suíte inteira)
*/
import { register } from "node:module";
import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";

register("./e1436-publico-harness/loader.mjs", import.meta.url);
const { updateProperty, reativarAnuncio } = await import("./actions.ts");
const { impressaoDoConjunto } = await import("../fotos/coerencia-fluxo.ts");

const DONO = "11111111-0000-4000-8000-000000000001";
const IMOVEL = "44444444-0000-4000-8000-000000000004";
const caminho = (n: number) => `${DONO}/aaaaaaaa-0000-4000-8000-${String(n).padStart(12, "0")}.webp`;
const url = (n: number) => `https://exemplo.supabase.co/storage/v1/object/public/property-photos/${caminho(n)}`;
const FOTOS = [1, 2, 3, 4, 5, 6, 7, 8].map(url);
const IMPRESSAO = impressaoDoConjunto([1, 2, 3, 4, 5, 6, 7, 8].map(caminho));

type Linha = Record<string, unknown>;
interface Estado {
  imovel: Linha;
  gravadas: string[]; // property_photos já gravadas (o que o público vê)
  veredito: Linha | null; // fotos_coerencia da impressão das 8 fotos
  escritas: string[]; // "tabela:operação"
  semFatos?: boolean; // a leitura da prontidão não acha o anúncio: nada falta além da coerência
  impressao?: string; // a impressão com veredito (por omissão, a das 8 fotos)
}
let E: Estado;

function cliente(): unknown {
  return {
    auth: { getUser: async () => ({ data: { user: { id: DONO } } }) },
    storage: { from: () => ({ getPublicUrl: (p: string) => ({ data: { publicUrl: p } }), remove: async () => ({ data: null, error: null }) }) },
    rpc: async () => ({ data: null, error: null }),
    from(tabela: string) {
      const filtros: [string, unknown][] = [];
      let op = "select";
      const corre = (unico: boolean) => {
        if (op !== "select") {
          E.escritas.push(`${tabela}:${op}`);
          return { data: unico ? null : [], error: null, count: 0 };
        }
        const f = Object.fromEntries(filtros);
        if (tabela === "properties") return { data: unico ? { ...E.imovel } : E.semFatos ? [] : [{ ...E.imovel }], error: null };
        if (tabela === "property_photos") return { data: E.gravadas.map((u, i) => ({ url: u, sort_order: i })), error: null };
        if (tabela === "profiles") return { data: { full_name: "Dora Dona Teste", phone: "(34) 99999-0000" }, error: null };
        if (tabela === "qualification_checklists") return { data: [{ id: "q1", document_status: "approved", document_review_reason: null }], error: null };
        if (tabela === "fotos_coerencia") return { data: f.impressao === (E.impressao ?? IMPRESSAO) ? E.veredito : null, error: null };
        return { data: unico ? null : [], error: null, count: 0 };
      };
      const q: Record<string, unknown> = {};
      const encadear = () => q;
      for (const m of ["select", "order", "limit", "in", "is", "neq", "gte", "lte", "lt", "gt", "not", "or", "match", "filter", "range", "returns"]) q[m] = encadear;
      q.eq = (c: string, v: unknown) => (filtros.push([c, v]), q);
      for (const m of ["insert", "update", "upsert", "delete"]) q[m] = () => ((op = op === "select" ? m : op), q);
      q.maybeSingle = () => Promise.resolve(corre(true));
      q.single = () => Promise.resolve(corre(true));
      q.then = (ok: (r: unknown) => unknown, ko?: (e: unknown) => unknown) => Promise.resolve(corre(false)).then(ok, ko);
      return q;
    },
  };
}

const pedido = (asDraft: boolean) => ({
  title: "Apartamento mobiliado perto do centro", description: "Apartamento de teste.", propertyType: "Apartamento",
  city: "Uberlândia", neighborhood: "Centro", bedrooms: 1, bathrooms: 1, areaM2: 40, minPeriodDays: 30, monthlyPrice: 3000,
  readyToLiveScore: 80, photoUrls: FOTOS, asDraft,
});

const MISTURADO = { misturado: true, suspeitas: [3], confirmado_em: null };

beforeEach(() => {
  E = {
    imovel: { id: IMOVEL, owner_id: DONO, status: "active", video_url: null, pausa_motivo: null, city: "Uberlândia", descricao_gerada_por_ia: false },
    gravadas: [1, 2, 3, 4, 5, 6, 7, 9].map(url), // as de antes: já públicas
    veredito: MISTURADO,
    escritas: [],
  };
  const c = cliente();
  (globalThis as Record<string, unknown>).__e1436Sessao = c;
  (globalThis as Record<string, unknown>).__e1436Admin = c;
});


test("P3-K7 ativo com 41 fotos: a trava julga as 40 primeiras (as da conferência) e recusa antes de gravar", async () => {
  const n41 = Array.from({ length: 41 }, (_, i) => i + 1);
  E.impressao = impressaoDoConjunto(n41.slice(0, 40).map(caminho));
  const r = await updateProperty(IMOVEL, { ...pedido(false), photoUrls: n41.map(url) } as never);
  assert.equal(r.ok, false);
  assert.match(String((r as { error?: string }).error), /A Foto 3 parece de outro imóvel\./);
  assert.deepEqual(E.escritas, [], "nenhuma escrita");
});

test("P3-K9 pausado → Reativar com a coerência como ÚNICA falta: recusa, e o anúncio não volta a ativo", async () => {
  E.imovel = { ...E.imovel, status: "paused", pausa_motivo: "dono", city: null };
  E.gravadas = FOTOS;
  E.semFatos = true;
  const r = await reativarAnuncio(IMOVEL);
  const faltas = ((r as { faltas?: { rotulo: string }[] }).faltas ?? []).map((f) => f.rotulo);
  assert.equal(faltas.length, 1, `só a coerência falta: ${JSON.stringify(faltas)}`);
  assert.match(faltas[0], /A Foto 3 parece de outro imóvel\./);
  assert.equal(r.ok, false);
  assert.ok(!E.escritas.includes("properties:update"), "o anúncio não volta a ativo");
});

test("P3-K9 controlo: confirmadas pelo dono e nada mais a faltar, a reativação segue", async () => {
  E.imovel = { ...E.imovel, status: "paused", pausa_motivo: "dono", city: null };
  E.gravadas = FOTOS;
  E.semFatos = true;
  E.veredito = { ...MISTURADO, confirmado_em: "2026-12-11T10:00:00Z" };
  await reativarAnuncio(IMOVEL).catch(() => null);
  assert.ok(E.escritas.includes("properties:update"), `tentou reativar: ${JSON.stringify(E.escritas)}`);
});
