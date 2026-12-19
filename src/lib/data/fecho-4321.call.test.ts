/*
  Fecho da Pista 3 (PR 4321, E1298) — o calendário público, CHAMADO de verdade, devolve a ocupação inteira da leitura
  única: os bloqueios manuais (bloqueado), os importados (ocupado) e os contratos ativos (ocupado), iguais aos intervalos
  que a busca usa. As travas O2/E666 conferem só o texto da chamada; um calendário que filtra, esvazia ou desliga os
  contratos depois dela passava (mutantes Z1, Z2 e Z19 da mordida).
  Roda: node --test src/lib/data/fecho-4321.call.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { register } from "node:module";

register("./fecho-4321-harness/loader.mjs", import.meta.url);

type Linha = Record<string, unknown>;
function clienteFalso(tabelas: Record<string, Linha[]>) {
  return {
    from(tabela: string) {
      let linhas = [...(tabelas[tabela] ?? [])];
      const q: Record<string, unknown> = {};
      const reg = (nome: string, f?: (...a: unknown[]) => void) => (q[nome] = (...a: unknown[]) => (f?.(...a), q));
      reg("select");
      reg("order");
      reg("in", (col, vals) => (linhas = linhas.filter((l) => (vals as unknown[]).includes(l[col as string]))));
      reg("eq", (col, v) => (linhas = linhas.filter((l) => l[col as string] === v)));
      reg("gte", (col, v) => (linhas = linhas.filter((l) => String(l[col as string]) >= String(v))));
      reg("not", (col, op, v) => (linhas = linhas.filter((l) => !(op === "is" && v === null && l[col as string] == null))));
      q.then = (ok: (r: unknown) => unknown, ko?: (e: unknown) => unknown) => Promise.resolve({ data: linhas, error: null }).then(ok, ko);
      return q;
    },
  };
}

const P1 = "11111111-1111-1111-1111-111111111111";
const BLOQUEIOS: Linha[] = [
  { property_id: P1, inicio: "2027-01-10", fim: "2027-01-12", origem: "manual" },
  { property_id: P1, inicio: "2027-02-01", fim: "2027-02-03", origem: "importado" },
];
const CONTRATOS: Linha[] = [
  { property_id: P1, status: "ativo", periodo: "[2027-03-01,2027-04-01)" },
  { property_id: P1, status: "cancelado", periodo: "[2027-05-01,2027-06-01)" },
];
const ESPERADO = [
  { inicio: "2027-01-10", fim: "2027-01-12", tipo: "bloqueado" },
  { inicio: "2027-02-01", fim: "2027-02-03", tipo: "ocupado" },
  { inicio: "2027-03-01", fim: "2027-03-31", tipo: "ocupado" },
];

test("fecho-4321: getDatasIndisponiveis (chamado) devolve bloqueado, importado e contrato ativo — e só esses", async () => {
  const G = ((globalThis as Record<string, unknown>).__E1298 = {
    blocos: clienteFalso({ property_blocks: BLOQUEIOS }),
    contratos: clienteFalso({ contratos: CONTRATOS }),
  });
  const { getDatasIndisponiveis } = await import("./blocks-actions.ts");
  assert.deepEqual(await getDatasIndisponiveis(P1), ESPERADO);
  void G;
});

test("fecho-4321: o calendário e a busca dão os mesmos intervalos para as mesmas linhas", async () => {
  (globalThis as Record<string, unknown>).__E1298 = {
    blocos: clienteFalso({ property_blocks: BLOQUEIOS }),
    contratos: clienteFalso({ contratos: CONTRATOS }),
  };
  const { getDatasIndisponiveis } = await import("./blocks-actions.ts");
  const { ocupacaoDaBusca } = await import("./ocupacao.ts");
  const cli = clienteFalso({ property_blocks: BLOQUEIOS, contratos: CONTRATOS });
  const lista: { id: string; bloqueios?: { inicio: string; fim: string }[] }[] = [{ id: P1 }];
  await ocupacaoDaBusca(lista, { blocos: cli, contratos: cli }, { hoje: "2026-12-03" });
  const calendario = (await getDatasIndisponiveis(P1)).map(({ inicio, fim }) => ({ inicio, fim }));
  assert.deepEqual(calendario, lista[0].bloqueios);
  assert.equal(calendario.length, 3);
});

// ── a ocupação EM CURSO: o contrato e o bloqueio que começaram antes de hoje e ainda não acabaram contam na busca ────────
// (mutantes Z3 e Z4: o corte `desde` aplicado ao início em vez do fim tirava da busca o imóvel ocupado hoje).
test("fecho-4321: contrato e bloqueio em curso (começaram antes de hoje) tiram o imóvel da busca; o que já acabou não", async () => {
  const { ocupacaoDaBusca } = await import("./ocupacao.ts");
  const { passaNoPainel, FILTROS_PAINEL_VAZIOS } = await import("../busca/painel-filtros.ts");
  const hoje = "2026-12-03";
  const PC = "55555555-5555-5555-5555-555555555555";
  const PB = "66666666-6666-6666-6666-666666666666";
  const PA = "77777777-7777-7777-7777-777777777777";
  const cli = clienteFalso({
    property_blocks: [
      { property_id: PB, inicio: "2026-11-20", fim: "2026-12-20", origem: "manual" },
      { property_id: PA, inicio: "2026-10-01", fim: "2026-11-30", origem: "manual" },
    ],
    contratos: [
      { property_id: PC, status: "ativo", periodo: "[2026-11-01,2027-01-31)" },
      { property_id: PA, status: "ativo", periodo: "[2026-09-01,2026-12-01)" },
    ],
  });
  const base = { monthlyPrice: 3000, bedrooms: 1, petsAllowed: false, minPeriodDays: 30 };
  const lista = [{ id: PC, ...base }, { id: PB, ...base }, { id: PA, ...base }] as ({ id: string; bloqueios?: { inicio: string; fim: string }[] } & typeof base)[];
  await ocupacaoDaBusca(lista, { blocos: cli, contratos: cli }, { hoje });
  const [pc, pb, pa] = lista;
  assert.deepEqual(pc.bloqueios, [{ inicio: "2026-11-01", fim: "2027-01-30" }], "o contrato em curso entra");
  assert.deepEqual(pb.bloqueios, [{ inicio: "2026-11-20", fim: "2026-12-20" }], "o bloqueio em curso entra");
  assert.equal(pa.bloqueios, undefined, "o que acabou antes de hoje fica de fora");
  const f = { ...FILTROS_PAINEL_VAZIOS, entrada: "2026-12-05" };
  assert.equal(passaNoPainel(pc as never, f), false, "ocupado hoje por contrato → fora da busca");
  assert.equal(passaNoPainel(pb as never, f), false, "ocupado hoje por bloqueio → fora da busca");
  assert.equal(passaNoPainel(pa as never, f), true, "controlo: livre → na busca");
});

// ── o alerta da ocupação nunca vai por e-mail (mutante Z15: a matriz com "email" passava todas as travas) ────────────
test("fecho-4321: alerta_ocupacao_busca na matriz só por push e central, para admins", async () => {
  const { MATRIZ_NOTIFICACOES, ALERTAS_OPERACIONAIS_COM_PUSH } = await import("../../config/matriz-notificacoes.ts");
  const linha = (MATRIZ_NOTIFICACOES as Record<string, { papeis: readonly string[]; canais: readonly string[] }>).alerta_ocupacao_busca;
  assert.deepEqual([...linha.canais].sort(), ["central", "push"]);
  assert.deepEqual([...linha.papeis], ["admin"]);
  assert.ok((ALERTAS_OPERACIONAIS_COM_PUSH as readonly string[]).includes("alerta_ocupacao_busca"));
});

// ── o alerta de busca, CHAMADO: com data de entrada, o imóvel não conferido não vai; sem data, a regra não se aplica ──
// (mutante Z21: apagar a marca antes da guarda mantinha o texto da guarda que a O5d procura, e o imóvel ia por e-mail).
test("fecho-4321: imovelBateComBusca (chamado) recusa o não conferido com entrada e aceita-o sem entrada", async () => {
  const { imovelBateComBusca } = await import("../busca/alerta-busca.ts");
  const imovel = {
    id: "11111111-1111-4111-8111-111111111111", title: "Studio", city: "Uberlândia", neighborhood: "Centro",
    propertyType: "Studio / kitnet", monthlyPrice: 2400, bedrooms: 1, minPeriodDays: 30, maxGuests: 2,
    availableFrom: "2026-11-01", furnished: true, petsAllowed: true, tagHomeOffice: true, readyToLiveBadge: true,
  };
  const agora = new Date("2026-12-03T12:00:00Z");
  const busca = "local=uberlandia&entrada=2027-01-10";
  assert.equal(imovelBateComBusca(busca, { ...imovel, ocupacaoConferida: true }, undefined, agora), true, "controlo: conferido e livre, vai");
  assert.equal(imovelBateComBusca(busca, { ...imovel, ocupacaoConferida: false }, undefined, agora), false, "não conferido, com entrada: não vai");
  assert.equal(imovelBateComBusca("local=uberlandia", { ...imovel, ocupacaoConferida: false }, undefined, agora), true, "sem entrada, a regra não se aplica");
});

// ── a listagem da busca chama a leitura da ocupação (mutante Z18: sem a chamada, nenhuma trava de unidade caía; a t2234
//    no laboratório é a prova no ecrã, esta é a guarda de unidade, fora de comentários e não condicionada) ─────────────
test("fecho-4321: listProperties chama attachBloqueios(supabase, mapped) sem condição, entre os attach da listagem", async () => {
  const { readFileSync } = await import("node:fs");
  const { fonteSemComentarios } = await import("../fonte-sem-comentarios.ts");
  const src = fonteSemComentarios(readFileSync("src/lib/data/properties.ts", "utf8"));
  const linhas = src.split("\n").map((l) => l.replace(/\s\/\/ .*$/, "")).filter((l) => l.includes("attachBloqueios(supabase, mapped)"));
  assert.equal(linhas.length, 1, "uma só chamada");
  assert.match(linhas[0], /^\s*await attachBloqueios\(supabase, mapped\);\s*$/, "a chamada é uma instrução sozinha, sem condição");
  const i = src.indexOf("await attachBloqueios(supabase, mapped);");
  // Asserção alterada (cache da /buscar, 19/12): o attachRuido foi para os enriquecimentos da cache; a ocupação fica
  // fresca, depois deles, no mesmo caminho que devolve a lista.
  assert.ok(i > src.indexOf("await enriquecerComCache(mapped, {") && i < src.indexOf("return withDemos(mapped);", i), "dentro do caminho que devolve a lista");
});
