import { test, expect, type Browser, type Page } from "@playwright/test";
import { spawn, type ChildProcess } from "node:child_process";
import { createWriteStream, existsSync } from "node:fs";
import { NO_LABORATORIO, adm, apagarContas, criarConta, criarImovelPronto, entrar, novaSenha, novoSufixo } from "../fixtures/laboratorio";
import { urlDoDono } from "../../../src/lib/caucao/devolucao-maquina";

/*
  T1812 — E1247 passo 2, PR 3 (ESPEC-E1247-PASSO-2, 6; PRONTIDAO-E1247-PR3-v3; ORDEM-DUET 1372, decisão 4): os avisos da
  caução com os eventos próprios, pela TELA, com a chave dos prazos ligada (chave de build: só no job @chave-build) e o
  dia do corte passado ao 2.º servidor (o da rotina).
   1. K14: o aviso do atraso ("caucao_devolucao_atrasada", crítico) chega à faixa do dono com o botão "Registrar a
      devolução" e leva ao CARTÃO do contrato, na lista, onde está o formulário do registo;
   2. K9: a devolução confirmada antes do dia 30 — o aviso do atraso nunca nasce, mesmo passado o dia 30.
  O endereço do morador (Minhas locações) prova-se na trava unitária K1: o aviso dele é o da devolução devida, que hoje
  não nasce para ninguém (o regime antigo, ORDEM-1379).
  Simulação declarada: os contratos encerrados, a caução recebida e o acerto confirmado do caso 2 são gravados pelo
  laboratório; a rotina corre pela rota, com ?agora= no caso 2. Laboratório; não é prova ao vivo no site.
*/
const PORTA = 3142;
const SEGREDO = `lab-t1812-${Math.random().toString(36).slice(2)}`;
const SAIDA_LOG = "tests/laboratorio/saida";
const senha = novaSenha();
const sufixo = novoSufixo();
const ids: Record<string, string> = {};
let servidor: ChildProcess | null = null;
const hojeBRT = () => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date());
const somar = (d: string, n: number) => new Date(Date.parse(d) + n * 86_400_000).toISOString().slice(0, 10);
const CORTE = somar(hojeBRT(), -60);
const ATRASADA = "caucao_devolucao_atrasada";

async function conta(quem: string, nome: string, role: "owner" | "tenant") {
  const id = await criarConta({ email: `${quem}.t1812.${sufixo}@lab.vivanomads.test`, nome, role }, senha);
  ids[`pessoa_${quem}`] = id;
  await adm().from("profiles").update({ is_teste: true }).eq("id", id);
  return id;
}
async function contratoEncerrado(chave: string, dono: string, morador: string, diasAtras: number): Promise<string> {
  const imovel = await criarImovelPronto(dono, `Apto ${chave} ${sufixo}`, { ativo: true, preco: 3200 });
  const agora = new Date().toISOString();
  const fim = somar(hojeBRT(), -diasAtras);
  const { data: c, error } = await adm()
    .from("contratos")
    .insert({ property_id: imovel, tenant_id: morador, owner_plan: "essential", faixa: "media_estadia", prazo_total_dias: 60, aluguel_mensal: 3200, tamanho_bloco_meses: 2, comissao_percent: 0.08, comissao_valor: 512, qtd_ocupantes: 1, capacidade_snapshot: 2, status: "encerrado_sem_renovacao", encerrado_em: `${somar(fim, 1)}T03:00:00Z`, garantia: "caucao", assinado_proprietario_em: agora, assinado_inquilino_em: agora })
    .select("id")
    .single();
  if (error) throw error;
  const { data: bl, error: eb } = await adm().from("contrato_blocos").insert({ contrato_id: c.id, numero_bloco: 1, inicio: somar(fim, -59), fim, meses: 2, valor: 6400, caucao: 3200, status: "encerrado", aceite_proprietario_em: agora, aceite_inquilino_em: agora }).select("id").single();
  if (eb) throw eb;
  const { error: ep } = await adm().from("pagamentos_bloco").insert({ bloco_id: bl!.id, contrato_id: c.id, tipo: "caucao", valor: 3200, data_pagamento: somar(fim, -59), marcado_por: dono, confirmado_pelo_inquilino: true, confirmado_em: agora });
  if (ep) throw ep;
  ids[`contrato_${chave}`] = c.id as string;
  return c.id as string;
}
const rodarRotina = async (agora = new Date()) => {
  const r = await fetch(`http://localhost:${PORTA}/api/cron/caucao-prazos?agora=${encodeURIComponent(agora.toISOString())}`, { headers: { authorization: `Bearer ${SEGREDO}` } });
  expect(r.status, await r.clone().text()).toBe(200);
  return (await r.json()) as { ativa?: boolean };
};
const avisosDoAtraso = async (contratoId: string) => ((await adm().from("avisos").select("usuario_id, prioridade, url, resolvido_em").eq("evento", ATRASADA).eq("ref_id", contratoId)).data ?? []) as { usuario_id: string; prioridade: string; url: string; resolvido_em: string | null }[];
async function abrir(browser: Browser, quem: string, caminho: string): Promise<Page> {
  const p = await entrar(browser, `${quem}.t1812.${sufixo}@lab.vivanomads.test`, senha);
  await p.setViewportSize({ width: 1280, height: 900 });
  await p.goto(caminho, { waitUntil: "domcontentloaded" });
  await p.waitForLoadState("networkidle", { timeout: 10_000 }).catch(() => {});
  return p;
}

test.describe("T1812 — E1247 PR 3: os avisos da caução com os eventos próprios @E1247 @chave-build", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório (chave de serviço e banco local).");
  test.skip(process.env.NEXT_PUBLIC_CAUCAO_PRAZOS_ATIVA !== "on", "Só no job do laboratório com as chaves de build ligadas.");
  test.describe.configure({ mode: "serial", timeout: 240_000 });

  test.beforeAll(async () => {
    test.skip(!existsSync(".next/BUILD_ID"), "Precisa do build do laboratório (next start).");
    ids.dono = await conta("dono", "Irene Dona Aviso", "owner");
    ids.morador = await conta("morador", "Luís Morador Aviso", "tenant");
    ids.dono9 = await conta("dono9", "Olívia Dona Devolveu", "owner");
    ids.morador9 = await conta("morador9", "Rui Morador Recebeu", "tenant");
    await contratoEncerrado("atraso", ids.dono, ids.morador, 40);
    await contratoEncerrado("k9", ids.dono9, ids.morador9, 20);
    const log = createWriteStream(`${SAIDA_LOG}/t1812-servidor-cron.log`);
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
    for (const k of Object.keys(ids).filter((k) => k.startsWith("contrato_"))) {
      for (const t of ["caucao_prazos", "caucao_acertos", "pagamentos_bloco", "contrato_eventos", "contrato_blocos"]) await adm().from(t).delete().eq("contrato_id", ids[k]);
      await adm().from("avisos").delete().eq("ref_id", ids[k]);
      await adm().from("contratos").delete().eq("id", ids[k]);
    }
    const pessoas = Object.keys(ids).filter((k) => k.startsWith("pessoa_")).map((k) => ids[k]);
    await adm().from("emails_teste").delete().in("usuario_id", pessoas);
    await apagarContas(pessoas);
  });

  test("1. K14: o aviso do atraso, crítico, leva o dono da faixa ao cartão do contrato com o formulário do registo", async ({ browser }) => {
    expect((await rodarRotina()).ativa, "o build tem a chave dos prazos ligada").toBe(true);
    const contrato = ids.contrato_atraso;
    await expect.poll(async () => (await avisosDoAtraso(contrato)).length, { timeout: 30_000, message: "o aviso do atraso nasceu" }).toBe(1);
    const [a] = await avisosDoAtraso(contrato);
    expect(a.usuario_id, "ao dono").toBe(ids.dono);
    expect(a.prioridade).toBe("critico");
    expect(a.url, "o endereço do formulário (o mesmo do E1248)").toBe(urlDoDono(contrato));
    const p = await abrir(browser, "dono", "/dashboard");
    const botao = p.getByTestId("faixa-critico-acao");
    await expect(botao).toHaveText("Registrar a devolução", { timeout: 20_000 });
    await botao.click();
    await expect(p).toHaveURL(new RegExp(`/dashboard/contratos#contrato-${contrato}$`), { timeout: 20_000 });
    const caixa = p.locator(`[data-contrato="${contrato}"]`).getByTestId("devolucao-caucao");
    await expect(caixa.getByRole("button", { name: "Registrar devolução da caução" })).toBeVisible({ timeout: 20_000 });
    await p.context().close();
  });

  test("2. K9: a devolução confirmada antes do dia 30 — o aviso do atraso nunca nasce, mesmo passado o dia 30", async () => {
    test.info().annotations.push({ type: "simulação", description: "o acerto confirmado gravado pelo laboratório; a rotina repara a linha (P11) e corre de novo com ?agora= no dia 35" });
    const contrato = ids.contrato_k9;
    await rodarRotina();
    const confirmadoEm = `${somar(hojeBRT(), -2)}T15:00:00.000Z`;
    const { error } = await adm().from("caucao_acertos").insert({ contrato_id: contrato, tipo: "devolucao_integral", caucao_total: 3200, valor_devolvido: 3200, data_devolucao: somar(hojeBRT(), -3), meio: "pix", status: "devolvida_integral", registrado_por: ids.dono9, aviso_em: `${somar(hojeBRT(), -3)}T15:00:00.000Z`, confirmado_em: confirmadoEm, confirmacao_via: "morador" });
    if (error) throw error;
    await rodarRotina();
    const { data: l } = await adm().from("caucao_prazos").select("devolvida_em, pendencia_em").eq("contrato_id", contrato).maybeSingle();
    expect(l?.devolvida_em, "a devolução chegou aos prazos").not.toBeNull();
    await rodarRotina(new Date(Date.now() + 15 * 86_400_000));
    expect(await avisosDoAtraso(contrato), "o aviso do atraso nunca nasce").toHaveLength(0);
    const { data: l2 } = await adm().from("caucao_prazos").select("pendencia_em").eq("contrato_id", contrato).maybeSingle();
    expect(l2?.pendencia_em ?? null, "nem a pendência").toBeNull();
  });
});
