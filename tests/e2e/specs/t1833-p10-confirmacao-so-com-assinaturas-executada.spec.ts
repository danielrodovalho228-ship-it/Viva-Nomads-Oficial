import { test, expect } from "@playwright/test";
import { provarP10, ultimaDefinicao, type ProvaP10 } from "../fixtures/prova-p10";
import { NO_LABORATORIO } from "../fixtures/laboratorio";

/*
  T1833 — P10 (E1284; ORDENS-DUET 1608, 1609 e 1625): a garantia por construção que mantém viva a decisão do coordenador
  de não mudar a política de confirmação pelo morador — não pode existir um pagamento por confirmar num contrato sem as
  duas assinaturas. Executada num banco descartável (tests/e2e/fixtures/prova-p10.ts), com as políticas lidas da sua
  ÚLTIMA definição nas migrações do repositório. Laboratório; não é prova ao vivo no site.
*/
const DB = process.env.LAB_DB_URL ?? "postgresql://postgres:postgres@127.0.0.1:54322/postgres";
const RLS = /row-level security/;

test.describe("T1833 — P10: a confirmação pelo morador só encontra contratos assinados @E1284", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório.");
  test.describe.configure({ timeout: 120_000 });

  test("o pagamento só nasce com as duas assinaturas, as assinaturas não se desfazem, e o morador nada confirma sem elas", async () => {
    const politicas = {
      dono: ultimaDefinicao("proprietário registra recebimento").sql,
      morador: ultimaDefinicao("inquilino confirma pagamento").sql,
      contrato: ultimaDefinicao("contrato visível às partes").sql,
    };
    const p: ProvaP10 = await provarP10(DB, politicas);
    expect.soft(p.erroEsquema, "o esquema e as políticas do repositório montam-se").toBeNull();
    expect.soft(p.inserirDono.nenhuma ?? "", "1. sem assinaturas, o dono não regista").toMatch(RLS);
    expect.soft(p.inserirDono.so_dono ?? "", "1. só com a do dono, não regista").toMatch(RLS);
    expect.soft(p.inserirDono.so_morador ?? "", "1. só com a do morador, não regista").toMatch(RLS);
    expect.soft(p.inserirDono.as_duas, "1. com as duas, regista").toBeNull();
    expect.soft(p.inserirMorador ?? "", "1. o morador não regista pagamento").toMatch(RLS);
    expect.soft(p.desfazer.donoLinhas, "2. o dono não apaga a assinatura do morador").toBe(0);
    expect.soft(p.desfazer.moradorLinhas, "2. o morador não apaga as assinaturas").toBe(0);
    expect.soft(p.desfazer.assinaturasDepois.p, "2. a assinatura do dono continua").not.toBeNull();
    expect.soft(p.desfazer.assinaturasDepois.i, "2. a assinatura do morador continua").not.toBeNull();
    expect.soft(p.confirmaveisSemAssinaturas, "3. o morador não encontra nada para confirmar sem as duas assinaturas").toBe(0);
    expect.soft(p.felizInserir, "o caminho feliz: com as duas, o dono regista").toBeNull();
    expect.soft(p.donoConfirma, "o dono não confirma pelo morador").toBe(0);
    expect.soft(p.felizConfirmadas, "o caminho feliz: o morador confirma").toBe(1);
  });
});
