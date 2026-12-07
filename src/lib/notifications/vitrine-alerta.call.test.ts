/* Roda: node --test src/lib/notifications/vitrine-alerta.call.test.ts
   ORDEM-DUET-2045 §2 (PR 4432): a falha da leitura das contas de teste avisa a equipa — alerta operacional aos admins
   (push + Central, padrão E1287), no máximo um por hora, com uma linha crítica procurável no registo. A vitrine, nessa
   falha, fica só com os exemplos (vitrine-falha-fechada.test.ts, F1). */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { register } from "node:module";

register("./vitrine-alerta-harness/loader.mjs", import.meta.url);

type Envio = { event: string; userId: string; email?: string; interno?: boolean; prazoHoje?: boolean };
type Estado = { admin: unknown; admins: { id: string; email: string | null; full_name: string | null }[]; enviados: Envio[] };

/** automacoes_envios com chave única: a segunda gravação da mesma chave devolve 23505; `quebrado` = todo insert falha. */
function bancoFalso(quebrado = false) {
  const chaves = new Set<string>();
  return {
    chaves,
    from(tabela: string) {
      assert.equal(tabela, "automacoes_envios");
      return {
        async insert(l: { chave: string; tipo: string }) {
          if (quebrado) return { error: { code: "PGRST301", message: "Invalid API key" } };
          if (chaves.has(l.chave)) return { error: { code: "23505", message: "duplicate key" } };
          chaves.add(l.chave);
          return { error: null };
        },
      };
    },
  };
}

function preparar(banco: unknown): Estado {
  const g = globalThis as Record<string, unknown>;
  const estado: Estado = {
    admin: banco,
    admins: [
      { id: "adm-1", email: "a1@exemplo.test", full_name: "Admin 1" },
      { id: "adm-2", email: "a2@exemplo.test", full_name: "Admin 2" },
    ],
    enviados: [],
  };
  g.__VITRINE = estado;
  return estado;
}

async function comLog<T>(f: () => Promise<T>): Promise<{ r: T; linhas: string[] }> {
  const linhas: string[] = [];
  const original = console.error;
  console.error = (...a: unknown[]) => void linhas.push(a.map(String).join(" "));
  try {
    return { r: await f(), linhas };
  } finally {
    console.error = original;
  }
}

const LINHA = /^\[ALERTA CRÍTICO vitrine\] /;

test("A1 — três falhas na mesma hora: exatamente um alerta (push + Central a cada admin, sem e-mail) e uma linha crítica", async () => {
  const { alertarFalhaDaVitrine } = await import("./alertas-operacionais.ts");
  const banco = bancoFalso();
  const estado = preparar(banco);
  const hora = new Date("2026-12-06T04:10:00Z");
  const { linhas } = await comLog(async () => {
    await alertarFalhaDaVitrine("sem dados", hora);
    await alertarFalhaDaVitrine("sem dados", new Date("2026-12-06T04:35:00Z"));
    await alertarFalhaDaVitrine("sem dados", new Date("2026-12-06T04:59:59Z"));
  });
  assert.deepEqual([...banco.chaves], ["alerta_vitrine:2026-12-06T04"]);
  assert.equal(estado.enviados.length, 2, "um envio por admin, uma vez");
  for (const e of estado.enviados) {
    assert.equal(e.event, "alerta_vitrine_teste");
    assert.equal(e.email, undefined, "só push + Central");
    assert.equal(e.interno, true);
    assert.equal(e.prazoHoje, true);
  }
  assert.deepEqual(estado.enviados.map((e) => e.userId), ["adm-1", "adm-2"]);
  assert.equal(linhas.filter((l) => LINHA.test(l)).length, 1, "uma linha crítica, na chave nova");
});

test("A2 — a hora seguinte volta a alertar (um por hora, não um para sempre)", async () => {
  const { alertarFalhaDaVitrine } = await import("./alertas-operacionais.ts");
  const banco = bancoFalso();
  const estado = preparar(banco);
  await comLog(async () => {
    await alertarFalhaDaVitrine("x", new Date("2026-12-06T04:10:00Z"));
    await alertarFalhaDaVitrine("x", new Date("2026-12-06T05:01:00Z"));
  });
  assert.deepEqual([...banco.chaves], ["alerta_vitrine:2026-12-06T04", "alerta_vitrine:2026-12-06T05"]);
  assert.equal(estado.enviados.length, 4);
});

test("A3 — banco sem resposta (a chave de serviço inválida): nada se envia, mas a linha crítica sai sempre", async () => {
  const { alertarFalhaDaVitrine } = await import("./alertas-operacionais.ts");
  const estado = preparar(bancoFalso(true));
  const { linhas } = await comLog(async () => {
    await alertarFalhaDaVitrine("Invalid API key", new Date("2026-12-06T04:10:00Z"));
    await alertarFalhaDaVitrine("Invalid API key", new Date("2026-12-06T04:20:00Z"));
  });
  assert.equal(estado.enviados.length, 0);
  assert.equal(linhas.filter((l) => LINHA.test(l)).length, 2);
  assert.ok(linhas.every((l) => !LINHA.test(l) || l.includes("Invalid API key")), "a linha leva o motivo");
});

test("A4 — sem cliente de serviço (chave ausente): a linha crítica sai e nada lança", async () => {
  const { alertarFalhaDaVitrine } = await import("./alertas-operacionais.ts");
  const estado = preparar(null);
  const { linhas } = await comLog(() => alertarFalhaDaVitrine("sem a chave de serviço", new Date("2026-12-06T04:10:00Z")));
  assert.equal(estado.enviados.length, 0);
  assert.equal(linhas.filter((l) => LINHA.test(l)).length, 1);
});

test("A5 — a leitura das contas de teste chama o alerta nos três ramos de falha, e só neles", () => {
  const s = readFileSync(new URL("../data/properties.ts", import.meta.url), "utf8");
  const i = s.indexOf("async function donosDeTeste(");
  const corpo = s.slice(i, s.indexOf("\n}\n", i));
  assert.equal((corpo.match(/await alertarFalhaDaVitrine\(/g) ?? []).length, 3);
  assert.match(corpo, /if \(!admin\) \{[^}]*await alertarFalhaDaVitrine\("sem a chave de serviço"\);[^}]*return null;/);
  assert.match(corpo, /if \(error \|\| !data\) \{[^}]*await alertarFalhaDaVitrine\([^)]*\);[^}]*return null;/);
  assert.match(corpo, /catch \(e\) \{[^}]*await alertarFalhaDaVitrine\([^)]*\);[^}]*return null;/);
  assert.match(s, /import \{[^}]*alertarFalhaDaVitrine[^}]*\} from "@\/lib\/notifications\/alertas-operacionais";/);
});

test("A6 — o evento é só da equipa, na matriz só push + Central para admins", async () => {
  const { MATRIZ_NOTIFICACOES, ALERTAS_OPERACIONAIS_COM_PUSH } = await import("../../config/matriz-notificacoes.ts");
  const linha = (MATRIZ_NOTIFICACOES as Record<string, { papeis: readonly string[]; canais: readonly string[] }>).alerta_vitrine_teste;
  assert.ok(linha, "na matriz");
  assert.deepEqual([...linha.canais].sort(), ["central", "push"]);
  assert.deepEqual([...linha.papeis], ["admin"]);
  assert.ok((ALERTAS_OPERACIONAIS_COM_PUSH as readonly string[]).includes("alerta_vitrine_teste"));
  const ler = (p: string) => readFileSync(new URL(p, import.meta.url), "utf8");
  assert.match(ler("./catalogo-emails.ts"), /EVENTOS_SO_EQUIPE[^\n]*"alerta_vitrine_teste"/);
  assert.match(ler("./index.ts"), /EVENTOS_INTERNOS[^\n]*"alerta_vitrine_teste"/);
  assert.match(ler("./alertas-operacionais.ts"), /SEM_EMAIL[^\n]*"alerta_vitrine_teste"/);
});
