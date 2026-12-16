import { test, expect, type Browser, type Page } from "@playwright/test";
import { spawn, type ChildProcess } from "node:child_process";
import { createWriteStream, existsSync } from "node:fs";
import { NO_LABORATORIO, adm, apagarContas, criarConta, criarImovelPronto, entrar, novaSenha, novoSufixo } from "../fixtures/laboratorio";
import { ROTULO_CAUCAO_PENDENTE } from "../../../src/lib/caucao/prazos";

/*
  T1809 — E1248 PR 2 (ESPEC-E1248 v13, secções 3 e 5.3; ORDEM-DUET 1375): os prazos da caução e o bloqueio do DONO, com a
  chave dos prazos ligada (chave de build: só corre no job @chave-build) e o dia do corte passado ao 2.º servidor.
   1. a rotina diária, pela rota /api/cron/caucao-prazos: o contrato com caução recebida, que saiu depois do corte, ganha a
      linha e, passado o dia 30, a pendência;
   2. B1: o rascunho do dono, em Meus imóveis, ganha o passo "Revise e publique" a mais (a leitura da sessão dele);
   3. B2: o morador desse contrato, com um rascunho seu, não herda a pendência;
   4. B5 e P11: o acerto confirmado com a linha sem devolução — a rotina repara-a com a hora da confirmação, e o item sai.
  Contrato do card (E1331 PR2, 05/12; E1425 tela 7, 13/12): o card do rascunho nomeia o PASSO que falta e quantos mais,
  nunca os itens — o rótulo "Regularizar a devolução da caução" mora no Passo 10, não no card (a Pista 3, ronda de 15/12:
  o caso 2 procurava o rótulo no card e os casos 3 e 4 esperavam-no ausente, o que passava sempre). O item da caução é da
  etapa 10; com a chave da matrícula também ligada no mesmo build, o rascunho sem matrícula já tem a etapa 9 por fazer.
  Simulação declarada: o contrato encerrado, a caução recebida e o acerto confirmado do caso 4 são gravados pelo
  laboratório (a escrita pelos quatro caminhos prova-se nas travas unitárias). Laboratório; não é prova ao vivo no site.
*/
const PORTA = 3141;
const SEGREDO = `lab-t1809-${Math.random().toString(36).slice(2)}`;
const SAIDA_LOG = "tests/laboratorio/saida";
const senha = novaSenha();
const sufixo = novoSufixo();
const ids: Record<string, string> = {};
let servidor: ChildProcess | null = null;
const hojeBRT = () => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date());
const somar = (d: string, n: number) => new Date(Date.parse(d) + n * 86_400_000).toISOString().slice(0, 10);
const SAIDA = somar(hojeBRT(), -40);
const CORTE = somar(hojeBRT(), -60);
const CONFIRMADO_EM = `${somar(hojeBRT(), -3)}T15:00:00.000Z`;

async function conta(quem: string, nome: string) {
  const id = await criarConta({ email: `${quem}.t1809.${sufixo}@lab.vivanomads.test`, nome, role: "owner" }, senha);
  ids[`pessoa_${quem}`] = id;
  await adm().from("profiles").update({ is_teste: true }).eq("id", id);
  return id;
}
const rodarRotina = async () => {
  const r = await fetch(`http://localhost:${PORTA}/api/cron/caucao-prazos?agora=${encodeURIComponent(new Date().toISOString())}`, { headers: { authorization: `Bearer ${SEGREDO}` } });
  expect(r.status, await r.clone().text()).toBe(200);
  return (await r.json()) as { ativa?: boolean; reparadas?: number };
};
const linha = async () =>
  (await adm().from("caucao_prazos").select("saida_em, devolvida_em, pendencia_em").eq("contrato_id", ids.contrato).maybeSingle()).data as { saida_em: string; devolvida_em: string | null; pendencia_em: string | null } | null;
// O que o card do rascunho diz, com e sem a caução pendente (E1425: o título exato da etapa; a matrícula é da etapa 9).
const MATRICULA_LIGADA = process.env.NEXT_PUBLIC_MATRICULA_OBRIGATORIA === "on";
const CARTAO_COM_CAUCAO = MATRICULA_LIGADA
  ? "Faltam o passo dos documentos e confiança e mais 1 passo para publicar."
  : "Falta o passo Revise e publique para publicar.";
const CARTAO_SEM_CAUCAO = MATRICULA_LIGADA ? "Falta o passo dos documentos e confiança para publicar." : "Pronto para publicar.";
const cartao = (p: Page, id: string) => p.locator(`[data-testid="meu-anuncio"][data-imovel="${id}"]`).getByTestId("cartao-faltam");
async function meusImoveis(browser: Browser, quem: string): Promise<Page> {
  const p = await entrar(browser, `${quem}.t1809.${sufixo}@lab.vivanomads.test`, senha);
  await p.setViewportSize({ width: 1280, height: 900 });
  await p.goto("/dashboard/imoveis", { waitUntil: "domcontentloaded" });
  await p.waitForLoadState("networkidle", { timeout: 10_000 }).catch(() => {});
  return p;
}

test.describe("T1809 — E1248: os prazos da caução e o bloqueio do dono @E1248 @chave-build", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório (chave de serviço e banco local).");
  test.skip(process.env.NEXT_PUBLIC_CAUCAO_PRAZOS_ATIVA !== "on", "Só no job do laboratório com as chaves de build ligadas.");
  test.describe.configure({ mode: "serial", timeout: 240_000 });

  test.beforeAll(async () => {
    test.skip(!existsSync(".next/BUILD_ID"), "Precisa do build do laboratório (next start).");
    const dono = await conta("dono", "Vera Dona Prazo");
    const morador = await conta("morador", "Caio Morador Prazo");
    const x = await criarImovelPronto(dono, `Apto X do dono ${sufixo}`, { ativo: true, preco: 3200 });
    ids.rascunhoDono = await criarImovelPronto(dono, `Rascunho Y do dono ${sufixo}`, { preco: 3200 });
    ids.rascunhoMorador = await criarImovelPronto(morador, `Rascunho Z do morador ${sufixo}`, { preco: 3200 });
    const agora = new Date().toISOString();
    const { data: c, error } = await adm()
      .from("contratos")
      .insert({ property_id: x, tenant_id: morador, owner_plan: "essential", faixa: "media_estadia", prazo_total_dias: 60, aluguel_mensal: 3200, tamanho_bloco_meses: 2, comissao_percent: 0.08, comissao_valor: 512, qtd_ocupantes: 1, capacidade_snapshot: 2, status: "encerrado_sem_renovacao", encerrado_em: `${somar(SAIDA, 1)}T03:00:00Z`, garantia: "caucao", assinado_proprietario_em: agora, assinado_inquilino_em: agora })
      .select("id")
      .single();
    if (error) throw error;
    ids.contrato = c.id as string;
    const { data: bl, error: eb } = await adm().from("contrato_blocos").insert({ contrato_id: ids.contrato, numero_bloco: 1, inicio: somar(SAIDA, -59), fim: SAIDA, meses: 2, valor: 6400, caucao: 3200, status: "encerrado", aceite_proprietario_em: agora, aceite_inquilino_em: agora }).select("id").single();
    if (eb) throw eb;
    const { error: ep } = await adm().from("pagamentos_bloco").insert({ bloco_id: bl!.id, contrato_id: ids.contrato, tipo: "caucao", valor: 3200, data_pagamento: somar(SAIDA, -59), marcado_por: dono, confirmado_pelo_inquilino: true, confirmado_em: agora });
    if (ep) throw ep;
    ids.dono = dono;

    const log = createWriteStream(`${SAIDA_LOG}/t1809-servidor-cron.log`);
    servidor = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "-p", String(PORTA)], {
      env: { ...process.env, CRON_SECRET: SEGREDO, PORT: String(PORTA), CAUCAO_PRAZOS_CORTE: CORTE },
      stdio: ["ignore", "pipe", "pipe"],
    });
    servidor.stdout?.pipe(log);
    servidor.stderr?.pipe(log);
    await expect.poll(async () => (await fetch(`http://localhost:${PORTA}/api/cron/caucao-prazos`).catch(() => null))?.status ?? 0, { timeout: 90_000 }).toBe(401);
  });

  test.afterAll(async () => {
    servidor?.kill("SIGTERM");
    if (ids.contrato) {
      for (const t of ["caucao_prazos", "caucao_acertos", "pagamentos_bloco", "contrato_eventos", "contrato_blocos"]) await adm().from(t).delete().eq("contrato_id", ids.contrato);
      await adm().from("contratos").delete().eq("id", ids.contrato);
    }
    const pessoas = Object.keys(ids).filter((k) => k.startsWith("pessoa_")).map((k) => ids[k]);
    await adm().from("emails_teste").delete().in("usuario_id", pessoas);
    await apagarContas(pessoas);
  });

  test("1. a rotina diária: o contrato com caução recebida, que saiu depois do corte, ganha a linha e, passado o dia 30, a pendência", async () => {
    expect((await rodarRotina()).ativa, "o build tem a chave dos prazos ligada").toBe(true);
    const l = await linha();
    expect(l?.saida_em, "o dia do check-out").toBe(SAIDA);
    expect(l?.pendencia_em, "passou do dia 30 sem devolução").not.toBeNull();
    expect(l?.devolvida_em ?? null).toBeNull();
  });

  test("2. B1: o rascunho do dono mostra o item da caução em Meus imóveis", async ({ browser }) => {
    const p = await meusImoveis(browser, "dono");
    await expect(p.getByText(`Rascunho Y do dono ${sufixo}`).first()).toBeVisible();
    await expect(cartao(p, ids.rascunhoDono), "a caução pendente põe o passo Revise e publique a mais").toHaveText(CARTAO_COM_CAUCAO, { timeout: 30_000 });
    // O rótulo do item mora no Passo 10 (E1425), não no card.
    await expect(p.getByText(ROTULO_CAUCAO_PENDENTE)).toHaveCount(0);
    await p.context().close();
  });

  test("3. B2: o morador desse contrato, com um rascunho seu, não herda a pendência", async ({ browser }) => {
    const p = await meusImoveis(browser, "morador");
    await expect(p.getByText(`Rascunho Z do morador ${sufixo}`).first()).toBeVisible();
    await expect(cartao(p, ids.rascunhoMorador), "o morador não herda o passo a mais").toHaveText(CARTAO_SEM_CAUCAO, { timeout: 30_000 });
    await p.context().close();
  });

  test("4. B5 e P11: o acerto confirmado com a linha sem devolução — a rotina repara-a com a hora da confirmação, e o item sai", async ({ browser }) => {
    const pendencia = (await linha())?.pendencia_em;
    const { error } = await adm().from("caucao_acertos").insert({ contrato_id: ids.contrato, tipo: "devolucao_integral", caucao_total: 3200, valor_devolvido: 3200, data_devolucao: somar(hojeBRT(), -4), meio: "pix", status: "devolvida_integral", registrado_por: ids.dono, aviso_em: `${somar(hojeBRT(), -4)}T15:00:00.000Z`, confirmado_em: CONFIRMADO_EM, confirmacao_via: "morador" });
    if (error) throw error;
    expect((await rodarRotina()).reparadas ?? 0, "a rotina reparou a linha").toBeGreaterThanOrEqual(1);
    const l = await linha();
    expect(new Date(l!.devolvida_em!).toISOString(), "a hora da confirmação do acerto").toBe(CONFIRMADO_EM);
    expect(l?.pendencia_em, "a pendência fica como histórico").toBe(pendencia);
    const p = await meusImoveis(browser, "dono");
    await expect(p.getByText(`Rascunho Y do dono ${sufixo}`).first()).toBeVisible();
    await expect(cartao(p, ids.rascunhoDono), "com o acerto confirmado, o passo a mais sai").toHaveText(CARTAO_SEM_CAUCAO, { timeout: 30_000 });
    await p.context().close();
  });
});
