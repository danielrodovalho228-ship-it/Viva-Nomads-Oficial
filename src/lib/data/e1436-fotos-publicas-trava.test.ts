/*
  #4572 (E1436), mordida da Pista 3 — DEFEITO de produto: num anúncio ATIVO, updateProperty gravava as fotos (property_photos,
  público) ANTES da trava de coerência; a recusa chegava com as fotos misturadas já públicas. E dois caminhos não passavam
  pela trava: o "Salvar sem publicar" da edição (que não despublica o ativo) e a reativação do anúncio pausado.
  Corre as acções REAIS com um Supabase falso que regista cada escrita (harness ./e1436-publico-harness/loader.mjs):
   1. ativo + Publicar, fotos misturadas: recusa e NENHUMA escrita (nem fotos, nem anúncio);
   2. ativo + Salvar sem publicar, fotos misturadas: o mesmo;
   3. pausado → Reativar, fotos gravadas misturadas: recusa na lista do que falta, sem mudar o estado;
   4. controlo: confirmadas pelo dono (ou sem veredito), a edição do ativo grava as fotos como antes.
*/
import { register } from "node:module";
import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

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
        if (tabela === "properties") return { data: unico ? { ...E.imovel } : [{ ...E.imovel }], error: null };
        if (tabela === "property_photos") return { data: E.gravadas.map((u, i) => ({ url: u, sort_order: i })), error: null };
        if (tabela === "profiles") return { data: { full_name: "Dora Dona Teste", phone: "(34) 99999-0000" }, error: null };
        if (tabela === "qualification_checklists") return { data: [{ id: "q1", document_status: "approved", document_review_reason: null }], error: null };
        if (tabela === "fotos_coerencia") return { data: f.impressao === IMPRESSAO ? E.veredito : null, error: null };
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

for (const asDraft of [false, true]) {
  const caminhoUI = asDraft ? "Salvar sem publicar" : "Publicar";
  test(`T1 anúncio ativo, "${caminhoUI}" com fotos misturadas: recusa ANTES de gravar — nenhuma foto fica pública`, async () => {
    const r = await updateProperty(IMOVEL, pedido(asDraft) as never);
    assert.equal(r.ok, false);
    assert.match(String((r as { error?: string }).error), /A Foto 3 parece de outro imóvel\./);
    assert.match(String((r as { error?: string }).error), /Nada foi alterado: o anúncio continua com as fotos de antes\./);
    assert.deepEqual(E.escritas, [], "nenhuma escrita: nem property_photos, nem o anúncio");
  });
}

test("T2 pausado → Reativar com as fotos gravadas misturadas: a recusa entra no que falta e o estado não muda", async () => {
  E.imovel = { ...E.imovel, status: "paused", pausa_motivo: "dono" };
  E.gravadas = FOTOS;
  const r = await reativarAnuncio(IMOVEL);
  assert.equal(r.ok, false);
  const faltas = ((r as { faltas?: { rotulo: string }[] }).faltas ?? []).map((f) => f.rotulo);
  assert.ok(faltas.some((f) => /A Foto 3 parece de outro imóvel\./.test(f)), `a coerência está no que falta: ${JSON.stringify(faltas)}`);
  assert.ok(!E.escritas.includes("properties:update"), "o anúncio não volta a ativo");
});

test("T3 controlo: confirmadas pelo dono, a edição do ativo grava as fotos (a trava não bloqueia o legítimo)", async () => {
  E.veredito = { ...MISTURADO, confirmado_em: "2026-12-11T10:00:00Z" };
  await updateProperty(IMOVEL, pedido(true) as never).catch(() => null);
  assert.ok(E.escritas.some((w) => w.startsWith("property_photos:")), `gravou as fotos: ${JSON.stringify(E.escritas)}`);
});

test("T3b controlo: sem veredito para o conjunto pedido, a edição do ativo segue", async () => {
  E.veredito = null;
  await updateProperty(IMOVEL, pedido(false) as never).catch(() => null);
  assert.ok(E.escritas.some((w) => w.startsWith("property_photos:")));
});

test("T4 a trava do ativo fica ANTES da primeira gravação de fotos, e não depende de Publicar", () => {
  const a = readFileSync(new URL("./actions.ts", import.meta.url), "utf8");
  const i = a.indexOf("export async function updateProperty(");
  const corpo = a.slice(i, a.indexOf("\n}\n", i));
  const trava = corpo.indexOf("recusaDeCoerenciaDasFotos(createAdminClient(), id, user.id, input.photoUrls ?? [])");
  const sync = corpo.indexOf("await sincronizarFotos(");
  assert.ok(trava > 0 && sync > trava, "a trava vem antes de sincronizarFotos");
  assert.match(corpo.slice(trava - 120, trava), /if \(antes\?\.status === "active"\) \{/);
});
