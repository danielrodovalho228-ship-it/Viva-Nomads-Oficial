import { test, expect } from "@playwright/test";
import { readFileSync } from "node:fs";
import { provarA0375, type ProvaDa0375 } from "../fixtures/prova-0375";
import { NO_LABORATORIO } from "../fixtures/laboratorio";

/*
  T1820 — 0375 @E1261 (PR 4; lote 36, 3; lote 37; lote 38, 1 e 5; a regra da casa: a trava que afirma comportamento é
  EXECUTADA num banco descartável). A 0375, o aplicar e o rollback de produção, TAL COMO ESTÃO, sobre a 0374 de produção.
  Laboratório.
*/
const DB = process.env.LAB_DB_URL ?? "postgresql://postgres:postgres@127.0.0.1:54322/postgres";
const ler = (p: string) => readFileSync(p, "utf8");
const ACESSO = { securityDefiner: true, searchPath: true, anon: false, authenticated: false, servico: true };

test.describe("T1820 — 0375 executada: o aceite fora dos limites, os centavos e o sem efeito @E1261", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório.");
  test.describe.configure({ timeout: 180_000 });

  test("a 0375, o aplicar e o rollback corridos de verdade", async () => {
    const p: ProvaDa0375 = await provarA0375(
      DB,
      ler("supabase/migrations/0372_caucao_parecer_e1261.sql"),
      ler("supabase/migrations/0373_caucao_resposta_e1261.sql"),
      ler("supabase/producao/aplicar-0374.sql"),
      ler("supabase/migrations/0375_caucao_aceite_e_centavos_e1261.sql"),
      ler("supabase/producao/aplicar-0375.sql"),
      ler("supabase/producao/rollback/0375_rollback.sql"),
    );
    expect.soft(p.aplica, "aplica sem erro, reaplica sem mudar, e o registo é um só").toEqual({ erroMigracao: null, erro: null, reaplica: null, registos: 1, nome: "0375_caucao_aceite_e_centavos_e1261" });
    expect.soft(p.acesso, "security definer, search_path fixo, só o serviço").toEqual({ propor: ACESSO, aceitar: ACESSO, resultado: ACESSO });
    expect(p.casos.erro, "os casos correm até ao fim").toBeUndefined();
    expect.soft(p.casos.foraDosLimites, "o aceite fora dos limites deixa a proposta sem efeito, com o piso e a caução, e nada fecha").toEqual({
      r: { ok: false, motivo: "fora_dos_limites", valor: 450, piso: 500, caucao: 1000 },
      proposta: "sem_efeito",
      fim: null,
    });
    expect.soft(p.casos.depoisSemEfeito, "a sem efeito: sem_efeito, separado de ja_respondida").toEqual({ ok: false, motivo: "sem_efeito" });
    expect.soft(p.casos.recusada, "a recusada: ja_respondida").toEqual({ ok: false, motivo: "ja_respondida" });
    expect.soft(p.casos.aceiteNormal.ok, "o aceite dentro dos limites fecha por acordo").toBe(true);
    expect.soft(p.casos.centavos, "R$ 500,005 é 22023 na proposta e no resultado; R$ 500,00 entra").toEqual({ propor: "22023", resultado: "22023", proporCentavoCerto: true, resultadoCentavoCerto: true });
    expect.soft(p.casos.tetoDepoisDaAnulacao.proposta.ok, "L6: a proposta de R$ 900 entra (caução R$ 1.000)").toBe(true);
    expect.soft(
      { r: p.casos.tetoDepoisDaAnulacao.r, status: p.casos.tetoDepoisDaAnulacao.status, fim: p.casos.tetoDepoisDaAnulacao.fim },
      "L6: anulada a parte de R$ 400, a caução desce a R$ 600, abaixo da proposta — fora_dos_limites, sem efeito, e nada fecha",
    ).toEqual({ r: { ok: false, motivo: "fora_dos_limites", valor: 900, piso: 100, caucao: 600 }, status: "sem_efeito", fim: null });
    expect.soft(p.casos.pisoExacto.proposta.ok, "L7: a proposta no piso exacto entra").toBe(true);
    expect.soft(
      { ok: p.casos.pisoExacto.r.ok, status: p.casos.pisoExacto.status, saida: p.casos.pisoExacto.saida, valor: p.casos.pisoExacto.valor },
      "L7: a proposta exactamente igual ao piso (R$ 500) é aceite e fecha por acordo",
    ).toEqual({ ok: true, status: "aceita", saida: "acordo", valor: 500 });
    expect.soft(p.rollback, "o rollback repõe as funções da 0374, letra a letra, tira o registo, e o aplicar corre de novo").toEqual({ erro: null, funcoesDa0374: true, registos: 0, aplicaDeNovo: null });
  });
});
