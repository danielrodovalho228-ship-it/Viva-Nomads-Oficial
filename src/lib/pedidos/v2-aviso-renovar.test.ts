/*
  V2 da varredura (ordem do Gerente) — o aviso de renovação do pedido ("Ainda procurando? Renove com um clique") marcava
  o pedido como avisado (aviso_renovar_em) mesmo quando o aviso NÃO entrava na fila: getMeusPedidos ignorava a resposta
  de enfileirarProativo. Com a fila a falhar, o morador nunca era avisado neste ciclo e o pedido expirava em silêncio.
  Agora só se marca com prova: o aviso entrou, ou a chave deste ciclo já está na fila (23505 de um aviso anterior).
   R1 entrou na fila → marca;
   R2 a fila falhou → não marca (a próxima abertura tenta de novo);
   R3 a chave do ciclo já existe → marca, sem linha nova;
   R4 a chave já existia mas a leitura que o confirma falha → não marca;
   R5 vários pedidos: cada um decide por si;
   R6 getMeusPedidos usa este caminho e já não marca às cegas.
  Roda: node --test src/lib/pedidos/v2-aviso-renovar.test.ts
*/
import { register } from "node:module";
import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

register("./v2-harness/loader.mjs", import.meta.url);
// O módulo é novo: sem ele (o código de antes), R1–R5 falham.
const mod = (await import("./aviso-renovar-servidor.ts").catch(() => null)) as typeof import("./aviso-renovar-servidor.ts") | null;
const sem = () => assert.fail("o aviso de renovação com prova não existe");
const avisarRenovacaoDosPedidos = mod?.avisarRenovacaoDosPedidos ?? sem;

type Linha = Record<string, unknown>;
const MORADOR = "a0000000-0000-4000-8000-000000000001";
const P1 = "e0000000-0000-4000-8000-000000000001";
const P2 = "e0000000-0000-4000-8000-000000000002";
const EXPIRA = "2026-12-15T12:00:00.000Z";
const chave = (p: string) => `proativo:pedido_expirando:${MORADOR}:${p}:${EXPIRA}`;

let fila: Linha[];
let falharInsercao: boolean;
let falharLeitura: boolean;
let marcados: string[];

function falsoAdmin() {
  return {
    from: (tabela: string) => {
      assert.equal(tabela, "emails_proativos");
      let rows = [...fila];
      const q: Record<string, unknown> = {
        insert: async (v: Linha) => {
          if (falharInsercao) return { error: { code: "XX000", message: "falha" } };
          if (fila.some((r) => r.chave === v.chave)) return { error: { code: "23505", message: "duplicada" } };
          fila.push(v);
          return { error: null };
        },
        select: () => q,
        eq: (c: string, v: unknown) => ((rows = rows.filter((r) => r[c] === v)), q),
        limit: () => q,
        maybeSingle: async () => (falharLeitura ? { data: null, error: { code: "XX000" } } : { data: rows[0] ?? null, error: null }),
      };
      return q;
    },
  };
}
const admin = () => falsoAdmin() as never;
const marcar = async (id: string) => void marcados.push(id);
const pedido = (id: string) => ({ id, expira_em: EXPIRA });

beforeEach(() => {
  fila = [];
  falharInsercao = false;
  falharLeitura = false;
  marcados = [];
});

test("R1 entrou na fila → marca o pedido", async () => {
  assert.equal(await avisarRenovacaoDosPedidos(admin(), MORADOR, [pedido(P1)], marcar), 1);
  assert.deepEqual(marcados, [P1]);
  assert.equal(fila[0].chave, chave(P1));
});

test("R2 a fila falhou → NÃO marca (a próxima abertura tenta de novo)", async () => {
  falharInsercao = true;
  assert.equal(await avisarRenovacaoDosPedidos(admin(), MORADOR, [pedido(P1)], marcar), 0);
  assert.deepEqual(marcados, []);
});

test("R3 a chave deste ciclo já está na fila → marca, sem linha nova", async () => {
  fila.push({ id: "x", chave: chave(P1) });
  assert.equal(await avisarRenovacaoDosPedidos(admin(), MORADOR, [pedido(P1)], marcar), 1);
  assert.deepEqual(marcados, [P1]);
  assert.equal(fila.length, 1);
});

test("R4 a chave já existia mas a leitura que o confirma falha → não marca", async () => {
  fila.push({ id: "x", chave: chave(P1) });
  falharLeitura = true;
  assert.equal(await avisarRenovacaoDosPedidos(admin(), MORADOR, [pedido(P1)], marcar), 0);
  assert.deepEqual(marcados, []);
});

test("R5 vários pedidos: cada um decide por si", async () => {
  fila.push({ id: "x", chave: chave(P2) });
  falharLeitura = true;
  assert.equal(await avisarRenovacaoDosPedidos(admin(), MORADOR, [pedido(P1), pedido(P2)], marcar), 1);
  assert.deepEqual(marcados, [P1], "P1 entrou; P2 sem prova");
});

test("R6 getMeusPedidos passa pelo aviso com prova e não marca às cegas", () => {
  const src = readFileSync("src/lib/data/pedidos-actions.ts", "utf8");
  const f = src.slice(src.indexOf("export async function getMeusPedidos"));
  const corpo = f.slice(0, f.indexOf("\n}\n"));
  assert.match(corpo, /await avisarRenovacaoDosPedidos\(\s*admin,\s*user\.id,/);
  assert.doesNotMatch(corpo, /enfileirarProativo\(/, "o enfileirar sem olhar a resposta saiu daqui");
  assert.doesNotMatch(corpo, /aviso_renovar_em: new Date\(\)/, "a marca só dentro do aviso com prova");
});
