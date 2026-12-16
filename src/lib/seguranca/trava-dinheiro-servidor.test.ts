/*
  Cura da Pista 3 no #4720 — a rotina REAL da trava do dinheiro (trava-dinheiro-servidor.ts) com um cliente de serviço
  falso (trava-harness). Com a trava LIGADA (o fluxo de quando a verificação entrar): falha fechada em toda a leitura
  que falha (T1, T2), sem admin (T3), e a conferência da equipe não destrava (T4); a escrita que falha devolve "falhou"
  e regista o erro. Com a trava DESLIGADA (hoje, decisão do Daniel): nenhuma linha nova em travas_dinheiro e nenhum
  efeito de uma linha que exista.
  Roda: node --test --experimental-strip-types src/lib/seguranca/trava-dinheiro-servidor.test.ts
*/
import { test, beforeEach, afterEach } from "node:test";
import assert from "node:assert/strict";
import { register } from "node:module";
import { pathToFileURL } from "node:url";

register(pathToFileURL("src/lib/seguranca/trava-harness/loader.mjs"));

type Trava = { ativa: boolean; desde: string | null };
type Mod = {
  estadoDaTrava(admin: unknown, userId: string, ligada?: boolean): Promise<Trava>;
  dinheiroTravado(userId: string, ligada?: boolean): Promise<boolean>;
  travarDinheiro(admin: unknown, userId: string, alertaId: string | null, ligada?: boolean): Promise<string>;
  travarDinheiroDaSessao(userId: string, ligada?: boolean): Promise<string>;
};
const mod = async () => (await import("./trava-dinheiro-servidor.ts")) as unknown as Mod;
const g = globalThis as unknown as Record<string, unknown>;

const DESDE = "2026-12-13T10:00:00.000Z";
const laudo = (criado: string, ok = true) => ({
  caf_result: { aprovado: ok, simulado: false, document: ok, liveness: ok, identity: ok },
  traffic_light: ok ? "green" : "red",
  valid_until: "2027-12-13T00:00:00.000Z",
  created_at: criado,
});

/** Banco falso: cada tabela devolve { data, error }, ou lança; as escritas ficam registadas. */
function banco(o: { trava?: unknown; travaErro?: boolean; perfil?: unknown; perfilErro?: boolean; laudo?: unknown; laudoErro?: boolean; lanca?: boolean; upsertErro?: boolean; upsertLanca?: boolean } = {}) {
  const escritas: { tabela: string; dados: unknown }[] = [];
  const resp = (tabela: string) => {
    if (o.lanca) throw new Error("rede");
    if (tabela === "travas_dinheiro") return { data: o.trava ?? null, error: o.travaErro ? { message: "x" } : null };
    if (tabela === "profiles") return { data: o.perfil ?? { is_teste: false, is_verified: true }, error: o.perfilErro ? { message: "x" } : null };
    return { data: o.laudo ?? null, error: o.laudoErro ? { message: "x" } : null };
  };
  const consulta = (tabela: string) => {
    const q = { eq: () => q, order: () => q, limit: () => q, maybeSingle: async () => resp(tabela) };
    return q;
  };
  return {
    escritas,
    from(tabela: string) {
      return {
        select: () => consulta(tabela),
        upsert: async (dados: unknown) => {
          escritas.push({ tabela, dados });
          if (o.upsertLanca) throw new Error("rede");
          return { error: o.upsertErro ? { message: "falhou" } : null };
        },
      };
    },
  };
}

let erros: unknown[][] = [];
const original = console.error;
beforeEach(() => {
  erros = [];
  // Só os registos da rotina contam (o Node também escreve avisos pelo console.error).
  console.error = (...a: unknown[]) => void (String(a[0]).startsWith("[trava-dinheiro]") && erros.push(a));
  g.__tdAdmin = undefined;
});
afterEach(() => {
  console.error = original;
});

test("T1 ligada: erro ao ler a trava → ativa (falha fechada) e regista o erro", async () => {
  const m = await mod();
  assert.equal((await m.estadoDaTrava(banco({ travaErro: true }), "u1", true)).ativa, true);
  assert.equal(erros.length, 1, "regista o erro");
});

test("T2 ligada: erro ao ler o perfil ou o laudo → ativa; uma exceção também → ativa", async () => {
  const m = await mod();
  const t = { desde: DESDE };
  assert.equal((await m.estadoDaTrava(banco({ trava: t, perfilErro: true, laudo: laudo("2026-12-14T00:00:00.000Z") }), "u1", true)).ativa, true);
  assert.equal((await m.estadoDaTrava(banco({ trava: t, laudoErro: true }), "u1", true)).ativa, true);
  assert.equal((await m.estadoDaTrava(banco({ lanca: true }), "u1", true)).ativa, true);
  assert.equal(erros.length, 3);
});

test("T3 ligada: sem admin → travado; e sem pessoa → travado", async () => {
  const m = await mod();
  g.__tdAdmin = null;
  assert.equal(await m.dinheiroTravado("u1", true), true);
  g.__tdAdmin = banco();
  assert.equal(await m.dinheiroTravado("", true), true);
  assert.equal(erros.length, 2);
});

test("T4 ligada: só a conferência da equipe (is_verified) não destrava; laudo antes da trava não destrava; laudo confirmado depois destrava", async () => {
  const m = await mod();
  const t = { desde: DESDE };
  assert.equal((await m.estadoDaTrava(banco({ trava: t, perfil: { is_teste: false, is_verified: true } }), "u1", true)).ativa, true);
  assert.equal((await m.estadoDaTrava(banco({ trava: t, laudo: laudo("2026-12-12T00:00:00.000Z") }), "u1", true)).ativa, true);
  assert.equal((await m.estadoDaTrava(banco({ trava: t, laudo: laudo("2026-12-14T00:00:00.000Z", false) }), "u1", true)).ativa, true, "laudo depois, reprovado, não destrava");
  assert.equal((await m.estadoDaTrava(banco({ trava: t, laudo: laudo("2026-12-14T00:00:00.000Z") }), "u1", true)).ativa, false);
  assert.equal((await m.estadoDaTrava(banco({ trava: null }), "u1", true)).ativa, false);
});

test("T5 ligada: a escrita da trava que falha devolve 'falhou' e regista; sem pessoa nunca grava com user_id vazio", async () => {
  const m = await mod();
  const b = banco({ upsertErro: true });
  assert.equal(await m.travarDinheiro(b, "u1", null, true), "falhou");
  assert.equal(erros.length, 1, "regista o erro da escrita");
  assert.equal(await m.travarDinheiro(banco({ upsertLanca: true }), "u1", null, true), "falhou", "a escrita que lança também falha");
  assert.equal(erros.length, 2);
  const b2 = banco();
  assert.equal(await m.travarDinheiro(b2, "", null, true), "falhou");
  assert.equal(b2.escritas.length, 0);
  g.__tdAdmin = null;
  assert.equal(await m.travarDinheiroDaSessao("u1", true), "falhou");
  g.__tdAdmin = banco();
  assert.equal(await m.travarDinheiroDaSessao("", true), "falhou");
  const b3 = banco();
  g.__tdAdmin = b3;
  assert.equal(await m.travarDinheiroDaSessao("u1", true), "travado");
  assert.equal(b3.escritas.length, 1);
});

test("T6 desligada (hoje): o Não fui eu não grava trava nenhuma, e uma trava que exista não tem efeito", async () => {
  const m = await mod();
  const b = banco({ trava: { desde: DESDE } });
  g.__tdAdmin = b;
  // Pelo valor da decisão (sem passar ligada): é o caminho das ações reais.
  assert.equal(await m.travarDinheiroDaSessao("u1"), "desligada");
  assert.equal(await m.travarDinheiro(b, "u1", "a1"), "desligada");
  assert.equal(b.escritas.length, 0);
  assert.equal(await m.dinheiroTravado("u1"), false);
  assert.equal((await m.estadoDaTrava(b, "u1")).ativa, false);
  // Mesmo sem admin, desligada não trava (nada a ler).
  g.__tdAdmin = null;
  assert.equal(await m.dinheiroTravado("u1"), false);
});
