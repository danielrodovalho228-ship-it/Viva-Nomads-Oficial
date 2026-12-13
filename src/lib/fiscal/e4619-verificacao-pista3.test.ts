/*
  Pista 3, mordida do #4619 (E1460 fatia 1). Os testes do PR deixavam vivos:
   - a ordem da leitura por páginas (o banco falso ignora o order): sem a ordem, ou com ela invertida, as páginas do
     range não são estáveis e um pagamento pode cair entre duas páginas;
   - o range com um a mais (a linha da fronteira lida duas vezes), o teto de 40 páginas, os filtros do confirmado e do
     não anulado, e as leituras a mais (a página vazia, a página curta, o limite já cheio);
   - DEFEITO: com mais em falta do que o limite da rodada (200), a verificação tentava os 200 e, gerados, PASSAVA — o
     201.º ficava sem documento com o cadeado verde, contra o próprio comentário do LIMITE ("o resto ... conta como
     falha"). Cura: lê-se um a mais; havendo resto, ok false com foraDaRonda.
  Corre o código REAL pelo harness do PR (./e1460-harness/loader.mjs).
*/
import { register } from "node:module";
import { test } from "node:test";
import assert from "node:assert/strict";

register("./e1460-harness/loader.mjs", import.meta.url);
const { criarBanco } = await import("../testes/banco-falso.ts");
const { pagamentosConfirmadosSemDocumento } = await import("./emitir.ts");
const { verificarDocumentosDosPagamentos, LIMITE_DA_VERIFICACAO } = await import("./verificacao-diaria.ts");

type Linha = Record<string, unknown>;
const AGORA = new Date("2026-12-12T15:00:00Z");
const HORA = 3_600_000;
const ha = (ms: number) => new Date(AGORA.getTime() - ms).toISOString();
const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;

function banco(n: number, comDoc: (i: number) => boolean, extra: (i: number) => Linha = () => ({})) {
  const pagamentos: Linha[] = [];
  const docs: Linha[] = [];
  for (let i = 0; i < n; i++) {
    pagamentos.push({ id: id(i), confirmado_pelo_inquilino: true, anulado_em: null, confirmado_em: ha((n - i + 2) * HORA), ...extra(i) });
    if (comDoc(i)) docs.push({ id: `doc-${i}`, pagamento_id: id(i), tipo: "recibo_aluguel" });
  }
  return criarBanco({ pagamentos_bloco: pagamentos, documentos_fiscais: docs });
}

/** Uma fila que respeita o order (e conta as leituras dos pagamentos); o banco falso da casa ignora o order. */
function filaOrdenada(pagamentos: Linha[], docs: Linha[] = []) {
  const leituras = { pagamentos: 0 };
  const admin = {
    from(tabela: string) {
      if (tabela === "documentos_fiscais") {
        return { select: () => ({ in: async (_c: string, ids: string[]) => ({ data: docs.filter((d) => ids.includes(d.pagamento_id as string)), error: null }) }) };
      }
      leituras.pagamentos++;
      const filtros: ((l: Linha) => boolean)[] = [];
      const ordens: [string, boolean][] = [];
      const q = {
        select: () => q,
        eq: (c: string, v: unknown) => (filtros.push((l) => l[c] === v), q),
        is: (c: string, v: unknown) => (filtros.push((l) => (l[c] ?? null) === v), q),
        lte: (c: string, v: string) => (filtros.push((l) => l[c] != null && (l[c] as string) <= v), q),
        order: (c: string, o: { ascending: boolean }) => (ordens.push([c, o.ascending]), q),
        range: async (a: number, b: number) => {
          const cmp = (x: Linha, y: Linha) => {
            for (const [c, asc] of ordens) {
              if (x[c] === y[c]) continue;
              return ((x[c] as string) < (y[c] as string) ? -1 : 1) * (asc ? 1 : -1);
            }
            return 0;
          };
          const r = pagamentos.filter((l) => filtros.every((f) => f(l))).sort(cmp).slice(a, b + 1);
          return { data: r.map((l) => ({ id: l.id })), error: null };
        },
      };
      return q;
    },
  };
  return { admin, leituras };
}

const pg = (n: number, confirmado: string): Linha => ({ id: id(n), confirmado_pelo_inquilino: true, anulado_em: null, confirmado_em: confirmado });

test("P3-L1 a leitura vem do mais antigo para o mais novo, e no empate pela id (páginas estáveis)", async () => {
  const t1 = ha(9 * HORA);
  const t2 = ha(5 * HORA);
  // inseridos fora de ordem: a ordem do resultado tem de vir do order, não da inserção
  const { admin } = filaOrdenada([pg(5, t2), pg(4, t1), pg(2, t1), pg(9, ha(2 * HORA)), pg(3, t1)]);
  assert.deepEqual(await pagamentosConfirmadosSemDocumento(admin as never, 10), [id(2), id(3), id(4), id(5), id(9)]);
});

test("P3-L2 sem leituras a mais: página curta, página vazia e limite já cheio param a leitura", async () => {
  const linhas = (n: number) => Array.from({ length: n }, (_, i) => pg(i, ha((n - i + 2) * HORA)));
  const docsDe = (n: number, sem: (i: number) => boolean) => Array.from({ length: n }, (_, i) => i).filter((i) => !sem(i)).map((i) => ({ pagamento_id: id(i) }));
  const a = filaOrdenada(linhas(30), docsDe(30, (i) => i < 2));
  assert.equal((await pagamentosConfirmadosSemDocumento(a.admin as never, 50)).length, 2);
  assert.equal(a.leituras.pagamentos, 1, "página curta: uma leitura");
  const b = filaOrdenada(linhas(500), docsDe(500, () => false));
  assert.deepEqual(await pagamentosConfirmadosSemDocumento(b.admin as never, 50), []);
  assert.equal(b.leituras.pagamentos, 2, "página cheia e depois a vazia: duas leituras");
  const c = filaOrdenada(linhas(1200), docsDe(1200, (i) => i < 10));
  assert.equal((await pagamentosConfirmadosSemDocumento(c.admin as never, 5)).length, 5);
  assert.equal(c.leituras.pagamentos, 1, "limite cheio na 1.ª página: não lê mais");
});

test("P3-L3 a linha da fronteira entre páginas conta uma vez só", async () => {
  const db = banco(1002, (i) => i !== 500);
  assert.deepEqual(await pagamentosConfirmadosSemDocumento(db.admin as never, 50), [id(500)]);
});

test("P3-L4 a leitura passa das 1000 linhas (até 40 páginas)", async () => {
  const db = banco(1520, (i) => i < 1500);
  const ids = await pagamentosConfirmadosSemDocumento(db.admin as never, 50);
  assert.equal(ids.length, 20);
  assert.equal(ids[0], id(1500));
});

test("P3-L5 só os confirmados e não anulados contam", async () => {
  const db = banco(4, () => false, (i) => (i === 0 ? { confirmado_pelo_inquilino: false } : i === 1 ? { anulado_em: ha(HORA) } : {}));
  assert.deepEqual(await pagamentosConfirmadosSemDocumento(db.admin as never, 50), [id(2), id(3)]);
});

test("P3-C1 DEFEITO curado: mais em falta do que o limite da rodada → a verificação FALHA, mesmo com os da rodada gerados", async () => {
  assert.equal(LIMITE_DA_VERIFICACAO, 200);
  const tentados: string[] = [];
  const r = await verificarDocumentosDosPagamentos(banco(201, () => false).admin as never, AGORA, async (pid: string) => (tentados.push(pid), { ok: true }));
  assert.equal(tentados.length, 200, "a rodada tenta os 200 mais antigos");
  assert.equal(tentados[0], id(0));
  assert.equal(r.ok, false, "o 201.º fica para o dia seguinte e conta como falha");
  assert.equal(r.foraDaRonda, true);
  assert.equal(r.encontrados, 200);
  assert.equal(r.emitidos, 200);
  // controlo: exactamente o limite, todos gerados → passa, sem resto
  const r2 = await verificarDocumentosDosPagamentos(banco(200, () => false).admin as never, AGORA, async () => ({ ok: true }));
  assert.equal(r2.ok, true);
  assert.equal(r2.foraDaRonda, undefined);
});
