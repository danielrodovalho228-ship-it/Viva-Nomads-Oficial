import { test, expect } from "@playwright/test";
import { lerBanco, compararDeriva, estadoEsperado } from "../../../scripts/teste/deriva.mjs";
import { NO_LABORATORIO } from "../fixtures/laboratorio";

/*
  T1826 — E1271 PR 1, o caso A5 EXECUTADO: a guarda de deriva diária, corrida contra o banco do laboratório (o Supabase
  local, com TODAS as migrações do repositório e o alinhamento com produção), dá verde — o mesmo código que, de dia, corre
  contra o banco de testes. Se a leitura do catálogo (prosrc, gatilhos, políticas) e a do repositório não baterem, é aqui
  que se vê, antes de a guarda diária ficar vermelha por um falso alarme. Laboratório.
*/
const DB = process.env.LAB_DB_URL ?? "postgresql://postgres:postgres@127.0.0.1:54322/postgres";

test.describe("T1826 — a guarda de deriva contra o laboratório @E1271", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório.");
  test.describe.configure({ timeout: 180_000 });

  test("A5: o banco do laboratório é igual ao repositório (registo, funções, gatilhos, políticas)", async () => {
    const banco = await lerBanco(DB);
    const diferencas = compararDeriva({ repo: estadoEsperado("."), banco });
    console.log("[t1826]", JSON.stringify({ funcoes: banco.funcoes.length, gatilhos: banco.gatilhos.length, politicas: banco.politicas.length, registos: banco.registos.length, diferencas: diferencas.slice(0, 40) }));
    expect(diferencas).toEqual([]);
  });
});
