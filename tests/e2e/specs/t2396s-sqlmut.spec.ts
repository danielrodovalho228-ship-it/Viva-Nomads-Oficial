import { test, expect } from "@playwright/test";
import { readFileSync } from "node:fs";
import { provarA0389, falhasDa0389 } from "../fixtures/prova-0389";
import { NO_LABORATORIO } from "../fixtures/laboratorio";

/* Pista 3 — mordida do #4554 (ORDEM-2396): mutantes SQL da 0389, aplicados ao texto da migração E do aplicar. */
const DB = process.env.LAB_DB_URL ?? "postgresql://postgres:postgres@127.0.0.1:54322/postgres";
const B385 = readFileSync("supabase/migrations/0385_apagar_conta_e1349.sql", "utf8");
const MIG = readFileSync("supabase/migrations/0389_fecho_do_contrato_e1419.sql", "utf8");
const APL = readFileSync("supabase/producao/aplicar-0389.sql", "utf8");
const RB = readFileSync("supabase/producao/rollback/0389_rollback.sql", "utf8");
const M: [string, [string, string][]][] = [
  ["P0-original", []],
  // Passada 1: uma condição de cada vez + a negativa B invertida.
  ["P1-sem-termo", [["and exists (select 1 from public.documentos_registro d", "and (true or exists (select 1 from public.documentos_registro d"], ["d.ref_id = c.id)))", "d.ref_id = c.id))))"]]],
  ["P1-sem-caucao", [["and public.caucao_fechada(c.id)", "and true"]]],
  ["P1-sem-saida", [["and not exists (select 1 from public.conferencias s", "and (true or not exists (select 1 from public.conferencias s"], ["s.fechada_em is null)", "s.fechada_em is null))"]]],
  ["P1-sem-taxas", [["and not exists (select 1 from public.cobrancas_fechamento f", "and (true or not exists (select 1 from public.cobrancas_fechamento f"], ["f.proposta_id is not distinct from c.proposta_id)", "f.proposta_id is not distinct from c.proposta_id))"]]],
  ["P1-negB-aguardando-fecha", [["in ('devolvida_integral', 'desconto_confirmado'))", "in ('devolvida_integral', 'desconto_confirmado', 'aguardando_confirmacao'))"]]],
  // Passada 2.
  ["P2-vencida-nao-bloqueia", [["and c.lead_id is not null and f.lead_id = c.lead_id", "and f.status <> 'vencido' and c.lead_id is not null and f.lead_id = c.lead_id"]]],
  ["P2-sem-estado-nem-filtro", [["select c.status = 'encerrado_em_acerto'", "select true"], ["where id = p_contrato and status = 'encerrado_em_acerto';", "where id = p_contrato;"]]],
  ["P2-dois-pedidos", [["coalesce(array_length(ped.ids, 1), 0) <= 1", "coalesce(array_length(ped.ids, 1), 0) <= 2"]]],
  ["P2-enc-do-contrato-com-pedido", [["(ped.ids is null and d.ref_tabela = 'contratos'", "(true and d.ref_tabela = 'contratos'"]]],
  ["P2-acerto-mais-antigo", [["order by a.created_at desc, a.id desc limit 1", "order by a.created_at asc, a.id asc limit 1"]]],
  ["P2-prazos-nao-mandam", [["(not exists (select 1 from public.caucao_prazos z where z.contrato_id = c.id)", "(true"]]],
  ["P2-seguro-tem-caucao", [["coalesce(c.garantia, 'caucao') <> 'caucao'", "false"]]],
  ["P2-sem-concluido-em", [[", concluido_em = v_agora", ""]]],
  ["P2-evento-sem-data", [["jsonb_build_object('concluido_em', v_agora)", "'{}'::jsonb"]]],
  ["P2-falha-derruba", [["  exception when others then\n    raise warning 'E1419: o fecho do contrato não correu (%): %', tg_table_name, sqlerrm;\n", ""]]],
  ["P2-chamado-impede", [["and public.caucao_fechada(c.id)", "and public.caucao_fechada(c.id) and not exists (select 1 from public.chamados h where h.status not in ('resolvido', 'encerrado'))"]]],
  ["P2-gat-enc-so-update", [["after insert or update of status on public.documentos_registro", "after update of status on public.documentos_registro"]]],
  ["P2-gat-pedido-off", [["after update of status on public.contrato_encerramento_pedidos", "after insert on public.contrato_encerramento_pedidos"]]],
  ["P2-gat-acerto-so-insert", [["after insert or update on public.caucao_acertos", "after insert on public.caucao_acertos"]]],
  ["P2-gat-prazos-so-insert", [["after insert or update of devolvida_em on public.caucao_prazos", "after insert on public.caucao_prazos"]]],
  ["P2-gat-saida-off", [["after insert or update of fechada_em on public.conferencias", "after insert on public.conferencias"]]],
  ["P2-gat-cobranca-off", [["after update of status on public.cobrancas_fechamento", "after insert on public.cobrancas_fechamento"]]],
  ["P2-gat-contrato-off", [["when (new.status = 'encerrado_em_acerto' and old.status is distinct from 'encerrado_em_acerto')", "when (false)"]]],
  ["P2-sem-correcao-presos", [["select public.concluir_contrato_se_pronto(c.id) from public.contratos c where c.status = 'encerrado_em_acerto';", ""]]],
  ["P2-pend-caucao-fechada-conta", [["(m.status = 'encerrado_em_acerto' and not public.caucao_fechada(m.id))", "(m.status = 'encerrado_em_acerto')"]]],
  ["P2-pend-reserva-conta", [["where f.tipo = 'comissao' and f.status in ('pendente', 'vencido') and (l.tenant_id", "where f.status in ('pendente', 'vencido') and (l.tenant_id"]]],
  ["P2-pend-sem-acerto-aberto", [["(a.status = 'aguardando_confirmacao' or (a.status", "(false or (a.status"]]],
];
test.describe("mutantes SQL da 0389", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório.");
  test.describe.configure({ timeout: 1_500_000 });
  test("cada mutante", async () => {
    test.setTimeout(1_500_000);
    const linhas: string[] = [];
    for (const [nome, trocas] of M) {
      const mut = (t: string) => {
        let s = t;
        for (const [a, b] of trocas) {
          if (s.split(a).length !== 2) throw new Error(`${nome}: âncora não única ou ausente: ${a.slice(0, 60)}`);
          s = s.replace(a, b);
        }
        return s;
      };
      let linha: string;
      try {
        const p = await provarA0389(DB, B385, mut(MIG), mut(APL), RB);
        const f = falhasDa0389(p);
        linha = `MUT ${nome} ${f.length === 0 ? "SOBREVIVE" : "MORRE"} (${f.length}) ${f.slice(0, 2).join(" | ")}`;
      } catch (e) {
        linha = `MUT ${nome} MORRE (erro) ${e instanceof Error ? e.message.slice(0, 160) : e}`;
      }
      linhas.push(linha);
      console.log(linha);
    }
    expect(linhas[0]).toContain("SOBREVIVE");
  });
});
