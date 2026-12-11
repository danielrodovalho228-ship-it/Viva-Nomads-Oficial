import { test, expect } from "@playwright/test";
import { readFileSync } from "node:fs";
import { provarA0388, falhasDa0388 } from "../fixtures/prova-0388";
import { NO_LABORATORIO } from "../fixtures/laboratorio";

/* Pista 3 — mordida do #4549 (ORDEM-2385): mutantes SQL da 0388, aplicados ao texto da migração E do aplicar. */
const DB = process.env.LAB_DB_URL ?? "postgresql://postgres:postgres@127.0.0.1:54322/postgres";
const MIG = readFileSync("supabase/migrations/0388_avisos_do_pedido_e1415.sql", "utf8");
const APL = readFileSync("supabase/producao/aplicar-0388.sql", "utf8");
const RB = readFileSync("supabase/producao/rollback/0388_rollback.sql", "utf8");
const M: [string, string, string][] = [
  ["S0-original", "", ""],
  ["S1-orc-105", "(im.total <= ped.orcamento_mensal) as r4", "(im.total <= ped.orcamento_mensal * 1.05) as r4"],
  ["S2-quase-ate-120", "par.total <= par.orc * 1.10) as q4", "par.total <= par.orc * 1.20) as q4"],
  ["S3-quase-ate-107", "par.total <= par.orc * 1.10) as q4", "par.total <= par.orc * 1.07) as q4"],
  ["S4-total-sem-limpeza", "then round((p_limpeza ->> 'valorMes')::numeric, 2) else 0 end", "then 0 else 0 end"],
  ["S5-pacote-3-por-mes", "in (1, 2, 4)", "in (1, 2, 3, 4)"],
  ["S6-teto-limpeza", "between 0 and 100000", "between 0 and 1000000"],
  ["S7-contas-medidas-entram", "case when p_modo_contas = 'fixed' then coalesce(p_contas, 0) else 0 end", "coalesce(p_contas, 0)"],
  ["S8-ocupacao-sem-contrato", "or exists (select 1 from contratos c", "or false and exists (select 1 from contratos c"],
  ["S9-cancelado-ocupa", "where c.property_id = p_imovel and c.status = 'ativo'", "where c.property_id = p_imovel and c.status in ('ativo', 'cancelado')"],
  ["S10-so-bloqueio-do-dono", "where pb.property_id = p_imovel and pb.inicio", "where pb.property_id = p_imovel and pb.origem is null and pb.inicio"],
  ["S11-dono-apagado-entra", "join profiles po on po.id = pr.owner_id and po.apagada_em is null", "join profiles po on po.id = pr.owner_id"],
  ["S12-morador-apagado-entra", "join profiles pi on pi.id = p.inquilino_id and pi.apagada_em is null", "join profiles pi on pi.id = p.inquilino_id"],
  ["S13-teste-com-real", "and im.dono_teste = ped.ped_teste", ""],
  ["S14-prazo-folga-30", "(ped.dias between im.min_d and im.max_d) as r5", "(ped.dias between im.min_d and im.max_d + 30) as r5"],
  ["S15-max-padrao-210", "coalesce(pr.max_period_days, 180) as max_d", "coalesce(pr.max_period_days, 210) as max_d"],
  ["S16-pausado-entra", "where pr.status = 'active'", "where pr.status in ('active', 'paused')"],
  ["S17-caucao-entra", "pr.limpeza_estadia) as total", "pr.limpeza_estadia) + coalesce(pr.deposit_amount, 0) as total"],
  ["S18-contrato-fim-exclusivo", "daterange(p_inicio, p_fim, '[]')", "daterange(p_inicio, p_fim, '[)')"],
];
test.describe("mutantes SQL da 0388", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório.");
  test.describe.configure({ timeout: 900_000 });
  test("cada mutante", async () => {
    const linhas: string[] = [];
    for (const [nome, a, b] of M) {
      const mut = (t: string) => {
        if (!a) return t;
        if (t.split(a).length !== 2) throw new Error(`${nome}: âncora não única`);
        return t.replace(a, b);
      };
      const p = await provarA0388(DB, mut(MIG), mut(APL), RB);
      const f = falhasDa0388(p);
      linhas.push(`MUT ${nome} ${f.length === 0 ? "SOBREVIVE" : "MORRE"} (${f.length}) ${f.slice(0, 2).join(" | ")}`);
      console.log(linhas[linhas.length - 1]);
    }
    expect(linhas[0]).toContain("SOBREVIVE");
  });
});
