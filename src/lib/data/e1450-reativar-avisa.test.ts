/*
  E1450 — a REACTIVAÇÃO de um anúncio pausado segue o MESMO caminho de avisos da publicação: os moradores com pedido
  compatível E os moradores com busca salva (antes: só as buscas salvas; os pedidos ficavam de fora). A acção REAL
  reativarAnuncio (src/lib/data/actions.ts), com o harness e1450-harness/ (só as bordas trocadas; os dois avisos só
  registam a chamada). A guarda dos 30 dias (os dois canais) prova-se em src/lib/notifications/e1450-guarda-30-dias.test.ts.
   R1 reactivação que passa → avisa os pedidos compatíveis E as buscas salvas do anúncio;
   R2 reactivação que o banco recusa → nenhum aviso;
   R3 o aviso dos pedidos falha → as buscas salvas são avisadas na mesma e a reactivação não falha (e vice-versa);
   R4 as três portas chamam a MESMA função de avisos (ASSERÇÃO ALTERADA, Central fatia 1b: o anúncio novo vai ao ar na
      aprovação da Central; as portas são o editar pausado → ativo, o reactivar e a aprovação);
   R5 a função única (avisar-publicacao.ts): a falha de um canal não cala o outro.
  Roda: node --test src/lib/data/e1450-reativar-avisa.test.ts
*/
import { register } from "node:module";
import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

register("./e1450-harness/loader.mjs", import.meta.url);
const { reativarAnuncio } = await import("./actions.ts");

const DONO = "11111111-0000-4000-8000-000000000001";
const IMOVEL = "44444444-0000-4000-8000-000000000004";

type Linha = Record<string, unknown>;
const g = globalThis as unknown as { __e1450Sessao?: unknown; __e1450Admin?: unknown; __e1450Chamadas?: string[]; __e1450Falhar?: string };
let imovel: Linha;
/** O update de properties devolve a linha (a reactivação passou) ou nada (o banco recusou). */
let updatePassa: boolean;

function cliente(): unknown {
  return {
    auth: { getUser: async () => ({ data: { user: { id: DONO } } }) },
    storage: { from: () => ({ getPublicUrl: (p: string) => ({ data: { publicUrl: p } }), remove: async () => ({ data: null, error: null }) }) },
    rpc: async () => ({ data: null, error: null }),
    from(tabela: string) {
      let op = "select";
      const corre = (unico: boolean) => {
        if (op === "update" && tabela === "properties") return { data: updatePassa ? [{ id: IMOVEL }] : [], error: null };
        if (op !== "select") return { data: unico ? null : [], error: null, count: 0 };
        // A prontidão não acha fatos do anúncio (nada falta) e a coerência das fotos não tem veredito.
        if (tabela === "properties") return { data: unico ? { ...imovel } : [], error: null };
        return { data: unico ? null : [], error: null, count: 0 };
      };
      const q: Record<string, unknown> = {};
      const encadear = () => q;
      for (const m of ["select", "order", "limit", "in", "is", "neq", "gte", "lte", "lt", "gt", "not", "or", "match", "filter", "range", "returns", "eq"]) q[m] = encadear;
      for (const m of ["insert", "update", "upsert", "delete"]) q[m] = () => ((op = op === "select" ? m : op), q);
      q.maybeSingle = () => Promise.resolve(corre(true));
      q.single = () => Promise.resolve(corre(true));
      q.then = (ok: (r: unknown) => unknown, ko?: (e: unknown) => unknown) => Promise.resolve(corre(false)).then(ok, ko);
      return q;
    },
  };
}

beforeEach(() => {
  imovel = { id: IMOVEL, owner_id: DONO, status: "paused", pausa_motivo: "dono", city: null, video_url: null, descricao_gerada_por_ia: false };
  updatePassa = true;
  g.__e1450Chamadas = [];
  g.__e1450Falhar = undefined;
  const c = cliente();
  g.__e1450Sessao = c;
  g.__e1450Admin = c;
});

test("R1 reactivar avisa os pedidos compatíveis E as buscas salvas do anúncio", async () => {
  const r = await reativarAnuncio(IMOVEL);
  assert.equal(r.ok, true, JSON.stringify(r));
  assert.ok(g.__e1450Chamadas!.includes(`pedidos:${IMOVEL}`), `os pedidos compatíveis ficaram de fora: ${JSON.stringify(g.__e1450Chamadas)}`);
  assert.ok(g.__e1450Chamadas!.includes(`buscas:${IMOVEL}`), `as buscas salvas ficaram de fora: ${JSON.stringify(g.__e1450Chamadas)}`);
  assert.equal(g.__e1450Chamadas!.length, 2, "um aviso de cada, uma vez");
});

test("R2 o banco recusa a reactivação: ninguém é avisado", async () => {
  updatePassa = false;
  const r = await reativarAnuncio(IMOVEL);
  assert.equal(r.ok, false);
  assert.deepEqual(g.__e1450Chamadas, []);
});

test("R3 o aviso dos pedidos falha: as buscas salvas são avisadas na mesma e a reactivação não falha", async () => {
  g.__e1450Falhar = "pedidos";
  const r = await reativarAnuncio(IMOVEL);
  assert.equal(r.ok, true);
  assert.ok(g.__e1450Chamadas!.includes(`buscas:${IMOVEL}`), JSON.stringify(g.__e1450Chamadas));
});

test("R3b o aviso das buscas falha: os pedidos são avisados e a reactivação não falha", async () => {
  g.__e1450Falhar = "buscas";
  const r = await reativarAnuncio(IMOVEL);
  assert.equal(r.ok, true);
  assert.ok(g.__e1450Chamadas!.includes(`pedidos:${IMOVEL}`), JSON.stringify(g.__e1450Chamadas));
});

test("R4 editar (pausado → ativo), reactivar e a aprovação da Central chamam a MESMA função de avisos (um caminho só)", () => {
  // ASSERÇÃO ALTERADA (Central, fatia 1b): a função única saiu para o módulo partilhado, porque a aprovação (outro
  // ficheiro de acções) também a chama; e "criar publicado" deixou de ser porta (o anúncio novo vai para a revisão).
  const ler = (p: string) => readFileSync(new URL(p, import.meta.url), "utf8");
  const modulo = ler("./avisar-publicacao.ts");
  const acoes = ler("./actions.ts");
  const central = ler("./revisao-anuncio-actions.ts");
  assert.match(modulo, /export async function avisarPublicacao\(/);
  assert.equal((modulo.match(/avisarPedidosDoImovel\(/g) ?? []).length, 1);
  assert.equal((modulo.match(/avisarBuscasDoImovel\(/g) ?? []).length, 1);
  for (const [nome, src] of [["actions.ts", acoes], ["revisao-anuncio-actions.ts", central]] as const) {
    assert.doesNotMatch(src, /avisarPedidosDoImovel\(|avisarBuscasDoImovel\(/, `${nome}: os avisos só pela função única`);
    assert.match(src, /import \{ avisarPublicacao \} from "@\/lib\/data\/avisar-publicacao";/, `${nome} importa a função única`);
  }
  assert.equal((acoes.match(/await avisarPublicacao\(/g) ?? []).length, 2, "editar (pausado → ativo) e reactivar");
  const reativar = acoes.slice(acoes.indexOf("export async function reativarAnuncio("));
  assert.match(reativar.slice(0, reativar.indexOf("\n}\n")), /await avisarPublicacao\(id\)/);
  const criar = acoes.slice(acoes.indexOf("export async function createProperty("));
  assert.doesNotMatch(criar.slice(0, criar.indexOf("\n}\n")), /avisarPublicacao/, "o anúncio novo não avisa ao criar");
  const aprovar = central.slice(central.indexOf("export async function aprovarAnuncioNaCentral("));
  assert.match(aprovar.slice(0, aprovar.indexOf("\n}\n")), /await avisarPublicacao\(propertyId\);/);
});

test("R5 a função única: a falha de um canal não cala o outro, e não lança", async () => {
  const { avisarPublicacao } = await import("./avisar-publicacao.ts");
  for (const falha of ["pedidos", "buscas"]) {
    g.__e1450Chamadas = [];
    g.__e1450Falhar = falha;
    await avisarPublicacao(IMOVEL);
    assert.deepEqual(g.__e1450Chamadas, [`pedidos:${IMOVEL}`, `buscas:${IMOVEL}`], `falhou ${falha}`);
  }
});
