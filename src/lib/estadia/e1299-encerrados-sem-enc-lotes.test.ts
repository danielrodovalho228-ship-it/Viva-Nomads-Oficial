/* Roda: node --test src/lib/estadia/e1299-encerrados-sem-enc-lotes.test.ts
  E1299 (ORDEM-DUET-1717, junto do E1296): o limite de leitura da linha "Contrato encerrado sem ENC" da Central.
  lerEncerradosSemEnc lia TODOS os contratos em encerrado_em_acerto, sem limite, e passava a lista inteira de ids em três
  filtros (pedidos, conferências, ENC). Agora lê em lotes ordenados por encerrado_em (os mais antigos primeiro), com teto
  fixo de 2.000, e fatia cada filtro em blocos de até 200 ids. A trava usa um cliente falso que conta as linhas pedidas
  (cada .range) e o tamanho de cada filtro (.in).
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { register } from "node:module";
import { pathToFileURL } from "node:url";

register(pathToFileURL("src/lib/estadia/e1288-harness/loader.mjs"));
type Servidor = {
  lerEncerradosSemEnc: (admin: never) => Promise<{ id: string; semEnc: boolean; saidaAberta: boolean }[]>;
  TETO_ENCERRADOS_SEM_ENC: number;
  BLOCO_IDS_ENCERRADOS: number;
};
const { lerEncerradosSemEnc, TETO_ENCERRADOS_SEM_ENC, BLOCO_IDS_ENCERRADOS } = (await import("./encerramento-servidor.ts")) as unknown as Servidor;

type Linha = Record<string, unknown>;
type Pedido = { tabela: string; ins: number[]; range: [number, number] | null; ordem: string[] };

/** Cliente falso: filtra (eq/is/in), ordena (order, nulos primeiro quando pedido), corta (range) e regista cada pedido. */
function cliente(bd: Record<string, Linha[]>, falhaNo?: { tabela: string; chamada: number }, embaralhar = false) {
  const pedidos: Pedido[] = [];
  const chamadas: Record<string, number> = {};
  const admin = {
    from(tabela: string) {
      const p: Pedido = { tabela, ins: [], range: null, ordem: [] };
      const filtros: ((l: Linha) => boolean)[] = [];
      const ordens: { c: string; asc: boolean; nulosPrimeiro: boolean }[] = [];
      const q = {
        select: () => q,
        eq: (c: string, v: unknown) => (filtros.push((l) => l[c] === v), q),
        is: (c: string, v: unknown) => (filtros.push((l) => (l[c] ?? null) === v), q),
        in: (c: string, vs: unknown[]) => (p.ins.push(vs.length), filtros.push((l) => vs.includes(l[c])), q),
        order: (c: string, o?: { ascending?: boolean; nullsFirst?: boolean }) => (
          p.ordem.push(c), ordens.push({ c, asc: o?.ascending !== false, nulosPrimeiro: o?.nullsFirst === true }), q
        ),
        range: (a: number, b: number) => ((p.range = [a, b]), q),
        then(res: (r: { data: Linha[] | null; error: { message: string } | null }) => unknown) {
          pedidos.push(p);
          chamadas[tabela] = (chamadas[tabela] ?? 0) + 1;
          if (falhaNo && falhaNo.tabela === tabela && falhaNo.chamada === chamadas[tabela]) return Promise.resolve(res({ data: null, error: { message: "falhou" } }));
          let r = (bd[tabela] ?? []).filter((l) => filtros.every((f) => f(l)));
          // Q4: como o Postgres, sem desempate os empatados podem vir noutra ordem a cada pedido.
          if (embaralhar && r.length) {
            const k = (chamadas[tabela] * 7919) % r.length;
            r = [...r.slice(k), ...r.slice(0, k)];
            if (chamadas[tabela] % 2 === 0) r.reverse();
          }
          r = [...r].sort((x, y) => {
            for (const o of ordens) {
              const a = x[o.c] ?? null, b = y[o.c] ?? null;
              if (a === b) continue;
              if (a === null) return o.nulosPrimeiro ? -1 : 1;
              if (b === null) return o.nulosPrimeiro ? 1 : -1;
              return (String(a) < String(b) ? -1 : 1) * (o.asc ? 1 : -1);
            }
            return 0;
          });
          if (p.range) r = r.slice(p.range[0], p.range[1] + 1);
          return Promise.resolve(res({ data: r, error: null }));
        },
      };
      return q;
    },
  };
  return { admin: admin as never, pedidos };
}

const id = (i: number) => `c-${String(i).padStart(5, "0")}`;
const dia = (i: number) => new Date(Date.UTC(2026, 0, 1) + i * 60_000).toISOString();
function contratos(n: number, encerradoEm: (i: number) => string | null = dia) {
  return Array.from({ length: n }, (_, i) => ({ id: id(i), status: "encerrado_em_acerto", encerrado_em: encerradoEm(i), properties: { title: `Imóvel ${i}`, owner_id: "dono" } }));
}
const daTabela = (ps: Pedido[], t: string) => ps.filter((p) => p.tabela === t);

test("L0 — as constantes da ordem: teto 2.000 e blocos de 200", () => {
  assert.equal(TETO_ENCERRADOS_SEM_ENC, 2000);
  assert.equal(BLOCO_IDS_ENCERRADOS, 200);
});

test("L1 — 2.300 encerrados: lê no máximo 2.000, sempre com range e ordenado por encerrado_em; nenhum filtro passa de 200 ids", async () => {
  const { admin, pedidos } = cliente({ contratos: contratos(2300) });
  const out = await lerEncerradosSemEnc(admin);
  assert.equal(out.length, 2000, "o teto");
  const esperados = new Set(Array.from({ length: 2000 }, (_, i) => id(i)));
  assert.deepEqual(new Set(out.map((c) => c.id)), esperados, "os 2.000 mais antigos, cada um uma vez (sem repetir o primeiro lote)");
  const cs = daTabela(pedidos, "contratos");
  assert.ok(cs.length >= 1);
  for (const p of cs) {
    assert.ok(p.range, "nenhuma leitura de contratos sem limite");
    assert.equal(p.ordem[0], "encerrado_em", "ordenado por encerrado_em");
  }
  const pedidas = cs.reduce((s, p) => s + (p.range![1] - p.range![0] + 1), 0);
  assert.ok(pedidas <= TETO_ENCERRADOS_SEM_ENC, `linhas pedidas: ${pedidas}`);
  const ins = pedidos.flatMap((p) => p.ins);
  assert.ok(ins.length > 0);
  assert.ok(Math.max(...ins) <= BLOCO_IDS_ENCERRADOS, `maior filtro: ${Math.max(...ins)}`);
});

test("L2 — sob o teto ficam os mais antigos (os sem encerrado_em à frente)", async () => {
  // encerrado_em decrescente com o índice: os mais antigos são os de índice alto; dois sem data.
  const n = 2100;
  const bd = { contratos: contratos(n, (i) => (i === 5 || i === 7 ? null : dia(n - i))) };
  const out = await lerEncerradosSemEnc(cliente(bd).admin);
  const lidos = new Set(out.map((c) => c.id));
  assert.ok(lidos.has(id(5)) && lidos.has(id(7)), "os sem data entram");
  assert.ok(lidos.has(id(n - 1)), "o mais antigo entra");
  assert.ok(!lidos.has(id(0)), "o mais recente fica fora do teto");
});

test("L3 — o resultado é o mesmo através dos blocos: ENC, pedido concluído e saída aberta em blocos diferentes", async () => {
  const cs = contratos(450);
  const bd: Record<string, Linha[]> = {
    contratos: cs,
    contrato_encerramento_pedidos: [
      { id: "p-300", contrato_id: id(300), status: "concluido" },
      { id: "p-10", contrato_id: id(10), status: "concluido" },
    ],
    conferencias: [{ contrato_id: id(449), tipo: "saida", fechada_em: null }],
    documentos_registro: [
      { prefixo: "ENC", status: "valido", ref_tabela: "contratos", ref_id: id(3) },
      { prefixo: "ENC", status: "valido", ref_tabela: "contratos", ref_id: id(250) },
      { prefixo: "ENC", status: "valido", ref_tabela: "contrato_encerramento_pedidos", ref_id: "p-300" },
      { prefixo: "ENC", status: "valido", ref_tabela: "contratos", ref_id: id(10) }, // aponta ao contrato, mas há pedido concluído: não conta
      { prefixo: "ENC", status: "valido", ref_tabela: "contratos", ref_id: id(449) },
    ],
  };
  const { admin, pedidos } = cliente(bd);
  const out = await lerEncerradosSemEnc(admin);
  const por = new Map(out.map((c) => [c.id, c]));
  assert.equal(out.length, 450 - 3, "saem os três com ENC válido e certo (3, 250, 300)");
  for (const i of [3, 250, 300]) assert.ok(!por.has(id(i)), `fora: ${i}`);
  assert.equal(por.get(id(10))?.semEnc, true);
  assert.deepEqual([por.get(id(449))?.semEnc, por.get(id(449))?.saidaAberta], [false, true]);
  assert.ok(Math.max(...pedidos.flatMap((p) => p.ins)) <= BLOCO_IDS_ENCERRADOS);
});

for (const tabela of ["contratos", "contrato_encerramento_pedidos", "conferencias", "documentos_registro"]) {
  test(`L4 — uma leitura que falha num bloco que não é o primeiro LANÇA (${tabela})`, async () => {
    const bd: Record<string, Linha[]> = { contratos: contratos(1200) };
    await assert.rejects(lerEncerradosSemEnc(cliente(bd, { tabela, chamada: 2 }).admin));
  });
}

test("L5 (Q4) — empates em encerrado_em devolvidos noutra ordem a cada pedido: o desempate pela id não repete nem perde ninguém", async () => {
  // 2.300 contratos em três instantes só (muitos empates); o cliente devolve os empatados numa ordem diferente a cada lote.
  const instantes = [null, dia(1), dia(2)];
  const bd = { contratos: contratos(2300, (i) => instantes[i % 3]) };
  const { admin, pedidos } = cliente(bd, undefined, true);
  const out = await lerEncerradosSemEnc(admin);
  const ids = out.map((c) => c.id);
  assert.equal(ids.length, 2000, "o teto");
  assert.equal(new Set(ids).size, 2000, "ninguém repetido entre lotes");
  // A ordem total (encerrado_em com nulos primeiro, depois id) diz exatamente quais 2.000 entram.
  const ordem = bd.contratos
    .map((c) => ({ id: c.id, k: c.encerrado_em === null ? "" : c.encerrado_em }))
    .sort((a, b) => (a.k === b.k ? (a.id < b.id ? -1 : 1) : a.k < b.k ? -1 : 1))
    .slice(0, 2000)
    .map((c) => c.id);
  assert.deepEqual(new Set(ids), new Set(ordem), "os 2.000 primeiros da ordem total, nenhum perdido");
  for (const p of daTabela(pedidos, "contratos")) assert.deepEqual(p.ordem, ["encerrado_em", "id"], "o desempate pela id em cada lote");
});
