import { test, expect } from "@playwright/test";
import { readFileSync } from "node:fs";
import { provarA0421, type ProvaDa0421 } from "../fixtures/prova-0421";
import { NO_LABORATORIO } from "../fixtures/laboratorio";

/*
  T2500 — 0421, check-in tela 5 (decisão do coordenador de 15/12, (A); regra da casa: a trava que afirma comportamento é
  EXECUTADA num banco descartável). A própria 0421, o aplicar e o rollback de produção, TAL COMO ESTÃO, corridos num
  banco descartável (tests/e2e/fixtures/prova-0421.ts) sobre a vistoria na forma de ANTES: a de antes fica na Opção B; o
  regime não muda; só o lado confirmador responde, uma vez por item, a item da outra parte, dentro do prazo gravado e
  com a conferência aberta; o item respondido congela; a cascata do contrato passa; o rollback tira tudo o que é da 0421.
  A trava que lê o texto (tests/migracoes/conferencia-respostas-por-item-0421.test.ts) fica como complemento.
  Laboratório; não é prova ao vivo no site.
*/
const DB = process.env.LAB_DB_URL ?? "postgresql://postgres:postgres@127.0.0.1:54322/postgres";
const MIGRACAO = readFileSync("supabase/migrations/0421_conferencia_respostas_por_item.sql", "utf8");
const APLICAR = readFileSync("supabase/producao/aplicar-0421.sql", "utf8");
const ROLLBACK = readFileSync("supabase/producao/rollback/0421_rollback.sql", "utf8");

test.describe("T2500 — 0421 executada: a vistoria respondida item a item", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório.");
  test.describe.configure({ timeout: 120_000 });

  test("a 0421, o aplicar e o rollback corridos de verdade", async () => {
    const p: ProvaDa0421 = await provarA0421(DB, MIGRACAO, APLICAR, ROLLBACK);
    expect.soft(p.migracao.erro, "a 0421 aplica-se sem erro").toBeNull();
    expect.soft(p.migracao.regimeDeAntes, "a conferência de antes fica na Opção B").toBe("opcao_b");
    expect.soft(p.reaplicar.erro, "reaplicada, sem erro").toBeNull();
    expect.soft(p.aplicar.erro1).toBeNull();
    expect.soft(p.aplicar.erro2, "o aplicar reaplica sem erro").toBeNull();
    expect.soft(p.aplicar.registos, "regista-se uma vez").toBe(1);
    expect.soft(p.regime.mudar, "o regime não muda").toMatch(/regime da conferência não muda/);
    expect.soft(p.regime.invalido, "só os dois regimes").toMatch(/conferencias_regime_check/);
    expect.soft(p.regime.nova).toBeNull();
    expect.soft(p.regime.novaRegime, "sem regime, nasce na Opção B").toBe("opcao_b");
    const e = p.entrada;
    expect.soft(e.confere, "entrada: o proprietário confere o item do morador").toBeNull();
    expect.soft(e.contestaComFoto, "contesta com motivo e foto").toBeNull();
    expect.soft(e.dentroDoPrazo, "dentro do prazo gravado").toBeNull();
    expect.soft(e.mudarItemAberto, "o item ainda sem resposta muda").toBeNull();
    expect.soft(e.segundaVez, "uma vez por item").toMatch(/item_id/);
    expect.soft(e.ladoErrado, "o morador não responde na entrada").toMatch(/lado que confere/);
    expect.soft(e.itemDoProprioLado, "só item da outra parte").toMatch(/outra parte/);
    expect.soft(e.itemDeOutraConferencia, "só item desta conferência").toMatch(/não é desta vistoria/);
    expect.soft(e.regimeOpcaoB, "a Opção B não leva resposta por item").toMatch(/não é respondida item a item/);
    expect.soft(e.contestaSemMotivo, "contesta exige motivo").toMatch(/check/);
    expect.soft(e.confereComMotivo, "confere não leva motivo").toMatch(/check/);
    expect.soft(e.fotoForaDaPasta, "a foto fica na pasta de quem enviou").toMatch(/foto_path/);
    expect.soft(e.mudarResposta, "a resposta não muda").toMatch(/não pode ser alterada/);
    expect.soft(e.apagarResposta, "a resposta não some").toMatch(/não pode ser alterada/);
    expect.soft(e.mudarItemRespondido, "o item respondido não muda").toMatch(/já foi respondido/);
    expect.soft(e.apagarItemRespondido, "o item respondido não sai").toMatch(/já foi respondido/);
    expect.soft(e.depoisDoPrazo, "depois do prazo gravado, recusa").toMatch(/prazo desta vistoria encerrou/);
    expect.soft(e.fechada, "a conferência fechada não recebe resposta").toMatch(/Conferência fechada/);
    expect.soft(p.saida.confereMorador, "saída: o morador confere o item do proprietário").toBeNull();
    expect.soft(p.saida.proprietarioNaoResponde, "o proprietário não responde na saída").toMatch(/lado que confere/);
    expect.soft(p.fecho.respostas, "as quatro respostas aceites").toBe(4);
    expect.soft(p.fecho.cascata, "a cascata do contrato passa").toBeNull();
    expect.soft(p.fecho.restam, "e leva as respostas").toBe(0);
    expect.soft(p.rollback.erro, "o rollback corre sem erro").toBeNull();
    expect.soft(p.rollback.tabela, "sai a tabela").toBe(false);
    expect.soft(p.rollback.coluna, "sai a coluna").toBe(false);
    expect.soft(p.rollback.registo, "sai o registo").toBe(0);
    expect.soft(p.rollback.conferencias, "as conferências ficam").toBe(2);
  });
});
