import { test, expect, type Browser, type Page } from "@playwright/test";
import { spawn, type ChildProcess } from "node:child_process";
import { createWriteStream, existsSync } from "node:fs";
import { NO_LABORATORIO, adm, apagarContas, criarConta, criarImovelPronto, entrar, novaSenha, novoSufixo } from "../fixtures/laboratorio";
import {
  LINHA_DA_FRONTEIRA,
  MSG_MOTIVO_DA_CONTESTACAO,
  TEXTO_DESCONTO_RETIRADO,
  textoConfirmarRetirada,
  textoConfirmarUltimaRetirada,
  textoRespostaDada,
  textoRespostasComRetirados,
  textoTodosRetiradosNaResposta,
} from "../../../src/lib/caucao/resposta";

/*
  T1816 — E1261 PR 2 (ESPEC-E1261 v18, 4.2, 4.3, 10.1, 10.3, 10.8 e 10.9; PRONTIDAO-E1261-PR2-v6, 5.3): a resposta do morador e
  a retirada do dono, pela TELA, com a chave dos prazos ligada (chave de build: só no job @chave-build).
   1. a resposta item a item: a linha da fronteira; o botão só com todos marcados; o motivo recusado; e o I24 na tela —
      o dono retira um item enquanto o morador responde, e o envio grava os outros, com o primeiro texto do lote 26;
   2. I37 na tela: todos retirados enquanto o morador responde — nada se grava, o segundo texto do lote 26;
   3. a retirada do dono: a confirmação do ponto 2, "Manter" fecha; "Retirar" grava; no último item, a confirmação do
      ponto 3 (I32), e a liberação integral com descontos_retirados.
  As telas leem o dia do corte, que só o 2.º servidor tem (porta 3145, como na t1814); a sessão é a mesma (os cookies de
  localhost valem nas duas portas). Simulação declarada: os contratos, a caução recebida, o parecer e os itens — e as
  retiradas "enquanto o morador responde" — são gravados pelo laboratório. Laboratório; não é prova ao vivo no site.
*/
const PORTA = 3145;
const BASE = `http://localhost:${PORTA}`;
const SEGREDO = `lab-t1816-${Math.random().toString(36).slice(2)}`;
const SAIDA_LOG = "tests/laboratorio/saida";
const senha = novaSenha();
const sufixo = novoSufixo();
const ids: Record<string, string> = {};
let servidor: ChildProcess | null = null;
const hojeBRT = () => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date());
const somar = (d: string, n: number) => new Date(Date.parse(d) + n * 86_400_000).toISOString().slice(0, 10);
const email = (quem: string) => `${quem}.t1816.${sufixo}@lab.vivanomads.test`;

const feito = (r: { error: { message: string } | null }, o: string) => {
  if (r.error) throw new Error(`${o}: ${r.error.message}`);
};
async function conta(quem: string, nome: string, role: "owner" | "tenant") {
  const id = await criarConta({ email: email(quem), nome, role }, senha);
  ids[`pessoa_${quem}`] = id;
  await adm().from("profiles").update({ is_teste: true }).eq("id", id);
  return id;
}
/** Um contrato encerrado há 3 dias, com a caução recebida e o parecer com descontos dado há um dia (o aviso 5 enviado). */
async function contratoComDescontos(chave: string, morador: string, valores: number[]): Promise<string[]> {
  const imovel = await criarImovelPronto(ids.dono, `Apto ${chave} ${sufixo}`, { ativo: true, preco: 3200 });
  const agora = new Date().toISOString();
  const [inicio, fim] = [somar(hojeBRT(), -63), somar(hojeBRT(), -3)];
  const { data: c, error } = await adm()
    .from("contratos")
    .insert({ property_id: imovel, tenant_id: morador, owner_plan: "essential", faixa: "media_estadia", prazo_total_dias: 60, aluguel_mensal: 3200, tamanho_bloco_meses: 2, comissao_percent: 0.08, comissao_valor: 512, qtd_ocupantes: 1, capacidade_snapshot: 2, status: "encerrado_sem_renovacao", garantia: "caucao", assinado_proprietario_em: agora, assinado_inquilino_em: agora })
    .select("id")
    .single();
  if (error) throw error;
  const { data: bl, error: eb } = await adm().from("contrato_blocos").insert({ contrato_id: c.id, numero_bloco: 1, inicio, fim, meses: 2, valor: 6400, caucao: 3200, status: "encerrado", aceite_proprietario_em: agora, aceite_inquilino_em: agora }).select("id").single();
  if (eb) throw eb;
  feito(await adm().from("pagamentos_bloco").insert({ bloco_id: bl!.id, contrato_id: c.id, tipo: "caucao", valor: 3200, data_pagamento: inicio, marcado_por: ids.dono, confirmado_pelo_inquilino: true, confirmado_em: agora }), "a caução recebida");
  const aviso = new Date(Date.now() - 24 * 3_600_000).toISOString();
  feito(await adm().from("caucao_prazos").insert({ contrato_id: c.id, saida_em: fim, parecer_em: aviso, aviso_parecer_em: aviso }), "o parecer");
  const itens: string[] = [];
  for (const [k, valor] of valores.entries()) {
    const { data: it, error: ei } = await adm()
      .from("caucao_desconto_itens")
      .insert({ contrato_id: c.id, categoria: "dano", comodo: `Cômodo ${k + 1}`, descricao: "Risco na parede", valor, status: "proposto", foto_entrada_path: `${ids.dono}/1764000000000-e${k}.jpg`, foto_saida_path: `${ids.dono}/1764999999999-s${k}.jpg`, comprovante_path: `${ids.dono}/7c9e6679-7425-40de-944b-e07fc1f90a${String(k).padStart(2, "0")}.pdf` })
      .select("id")
      .single();
    if (ei) throw ei;
    itens.push(it.id as string);
  }
  ids[`contrato_${chave}`] = c.id as string;
  return itens;
}
const retirarPeloBanco = async (itemId: string) => feito(await adm().from("caucao_desconto_itens").update({ status: "retirado", retirado_em: new Date().toISOString(), status_antes_retirada: "proposto" }).eq("id", itemId), "a retirada pelo banco");
async function abrir(browser: Browser, quem: string, caminho: string): Promise<Page> {
  const p = await entrar(browser, email(quem), senha);
  await p.setViewportSize({ width: 1280, height: 900 });
  await p.goto(`${BASE}${caminho}`, { waitUntil: "domcontentloaded" });
  await p.waitForLoadState("networkidle", { timeout: 10_000 }).catch(() => {});
  return p;
}

test.describe("T1816 — E1261: a resposta do morador e a retirada do dono pela tela @E1261 @chave-build", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório (chave de serviço e banco local).");
  test.skip(process.env.NEXT_PUBLIC_CAUCAO_PRAZOS_ATIVA !== "on", "Só no job do laboratório com as chaves de build ligadas.");
  test.describe.configure({ mode: "serial", timeout: 240_000 });

  test.beforeAll(async () => {
    test.skip(!existsSync(".next/BUILD_ID"), "Precisa do build do laboratório (next start).");
    ids.dono = await conta("dono", "Teresa Dona Resposta", "owner");
    ids.morador = await conta("morador", "Bruno Morador Resposta", "tenant");
    ids.morador2 = await conta("morador2", "Carla Moradora Retirada", "tenant");
    const [a, b, c] = await contratoComDescontos("resposta", ids.morador, [300, 200, 100]);
    Object.assign(ids, { a, b, c });
    const [x, y] = await contratoComDescontos("todos", ids.morador2, [400, 150]);
    Object.assign(ids, { x, y });
    const log = createWriteStream(`${SAIDA_LOG}/t1816-servidor.log`);
    servidor = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "-p", String(PORTA)], {
      env: { ...process.env, CRON_SECRET: SEGREDO, PORT: String(PORTA), CAUCAO_PRAZOS_CORTE: somar(hojeBRT(), -90) },
      stdio: ["ignore", "pipe", "pipe"],
    });
    servidor.stdout?.pipe(log);
    servidor.stderr?.pipe(log);
    await expect.poll(async () => (await fetch(`${BASE}/api/cron/caucao-prazos`).catch(() => null))?.status ?? 0, { timeout: 90_000 }).toBe(401);
  });

  test.afterAll(async () => {
    servidor?.kill("SIGTERM");
    for (const k of Object.keys(ids).filter((k) => k.startsWith("contrato_"))) {
      for (const t of ["caucao_desconto_itens", "caucao_prazos", "caucao_acertos", "pagamentos_bloco", "contrato_eventos", "contrato_blocos"]) await adm().from(t).delete().eq("contrato_id", ids[k]);
      await adm().from("avisos").delete().eq("ref_id", ids[k]);
      await adm().from("contratos").delete().eq("id", ids[k]);
    }
    const pessoas = Object.keys(ids).filter((k) => k.startsWith("pessoa_")).map((k) => ids[k]);
    await adm().from("emails_teste").delete().in("usuario_id", pessoas);
    await apagarContas(pessoas);
  });

  test("1. a resposta item a item, e o I24 na tela: o dono retira um item enquanto o morador responde", async ({ browser }) => {
    const p = await abrir(browser, "morador", "/dashboard/locacoes");
    const bloco = p.getByTestId("descontos-morador");
    await expect(bloco).toBeVisible({ timeout: 20_000 });
    await expect(bloco.getByTestId("descontos-fronteira")).toHaveText(LINHA_DA_FRONTEIRA);
    const itens = bloco.getByTestId("desconto-item");
    await expect(itens).toHaveCount(3);
    const enviar = bloco.getByTestId("descontos-enviar");
    await expect(enviar, "I22: o botão só abre com todos marcados").toBeDisabled();
    await itens.nth(0).getByTestId("desconto-aceito").click();
    await itens.nth(1).getByTestId("desconto-contesto").click();
    await itens.nth(2).getByTestId("desconto-aceito").click();
    await expect(enviar).toBeEnabled();
    await itens.nth(1).getByTestId("desconto-motivo").fill("abc");
    await enviar.click();
    await expect(bloco, "I21: o motivo curto é recusado").toContainText(MSG_MOTIVO_DA_CONTESTACAO);
    await itens.nth(1).getByTestId("desconto-motivo").fill("A parede já estava riscada na entrada.");
    // O dono retira o terceiro enquanto o morador responde (pelo laboratório).
    await retirarPeloBanco(ids.c);
    await enviar.click();
    await expect(bloco.getByTestId("descontos-feito")).toHaveText(textoRespostasComRetirados({ retirados: [{ valor: 100, tipo: "Dano", comodo: "Cômodo 3" }] }), { timeout: 20_000 });
    const { data } = await adm().from("caucao_desconto_itens").select("id, status, contestacao_texto").in("id", [ids.a, ids.b, ids.c]);
    const por = Object.fromEntries((data ?? []).map((r) => [r.id, r]));
    expect(por[ids.a].status).toBe("aceito");
    expect(por[ids.b].status, "I36: a contestação fica").toBe("contestado");
    expect(por[ids.b].contestacao_texto).toBe("A parede já estava riscada na entrada.");
    expect(por[ids.c].status).toBe("retirado");
    // Lote 34 (dúvida 3): depois do envio, a resposta dada mostra-se com a frase de quem lê.
    await p.reload({ waitUntil: "domcontentloaded" });
    const depois = p.getByTestId("descontos-morador").getByTestId("desconto-item");
    await expect(depois.nth(0).getByTestId("desconto-resposta")).toHaveText(textoRespostaDada({ papel: "morador", status: "aceito" }), { timeout: 20_000 });
    await expect(depois.nth(1).getByTestId("desconto-resposta")).toHaveText(textoRespostaDada({ papel: "morador", status: "contestado", motivo: "A parede já estava riscada na entrada." }));
    await p.close();
  });

  test("2. I37 na tela: todos os itens retirados enquanto o morador responde — nada se grava", async ({ browser }) => {
    const p = await abrir(browser, "morador2", "/dashboard/locacoes");
    const bloco = p.getByTestId("descontos-morador");
    await expect(bloco).toBeVisible({ timeout: 20_000 });
    for (const k of [0, 1]) await bloco.getByTestId("desconto-item").nth(k).getByTestId("desconto-aceito").click();
    await retirarPeloBanco(ids.x);
    await retirarPeloBanco(ids.y);
    await bloco.getByTestId("descontos-enviar").click();
    await expect(bloco.getByTestId("descontos-feito")).toHaveText(textoTodosRetiradosNaResposta({ caucao: 3200 }), { timeout: 20_000 });
    const { data } = await adm().from("caucao_prazos").select("respostas_em").eq("contrato_id", ids.contrato_todos).single();
    expect(data?.respostas_em ?? null).toBeNull();
    await p.close();
  });

  test("3. a retirada do dono: a confirmação do ponto 2, Manter fecha, Retirar grava; no último, a do ponto 3 (I32) e a liberação integral", async ({ browser }) => {
    const p = await abrir(browser, "dono", "/dashboard/contratos");
    const bloco = p.locator(`[data-contrato="${ids.contrato_resposta}"]`).getByTestId("descontos-dono");
    await expect(bloco).toBeVisible({ timeout: 20_000 });
    await expect(bloco.getByTestId("desconto-retirado"), "o item retirado no passo 1, com a data").toHaveCount(1);
    const itens = bloco.getByTestId("desconto-item");
    // Lote 34 (dúvida 3): o dono lê a resposta do morador com a frase dele, e não com o rótulo do botão.
    await expect(itens.nth(0).getByTestId("desconto-resposta")).toHaveText(textoRespostaDada({ papel: "dono", status: "aceito" }));
    await expect(itens.nth(1).getByTestId("desconto-resposta")).toHaveText(textoRespostaDada({ papel: "dono", status: "contestado", motivo: "A parede já estava riscada na entrada." }));
    await itens.nth(0).getByTestId("desconto-retirar").click();
    await expect(itens.nth(0).getByTestId("desconto-confirmacao")).toContainText(textoConfirmarRetirada({ valor: 300, tipo: "Dano", comodo: "Cômodo 1" }));
    await itens.nth(0).getByTestId("desconto-manter").click();
    await expect(itens.nth(0).getByTestId("desconto-confirmacao")).toHaveCount(0);
    await itens.nth(0).getByTestId("desconto-retirar").click();
    await itens.nth(0).getByTestId("desconto-retirar-confirmar").click();
    await expect(bloco.getByTestId("desconto-feito")).toHaveText(TEXTO_DESCONTO_RETIRADO, { timeout: 20_000 });
    await p.reload({ waitUntil: "domcontentloaded" });
    const bloco2 = p.locator(`[data-contrato="${ids.contrato_resposta}"]`).getByTestId("descontos-dono");
    const ultimo = bloco2.getByTestId("desconto-item").nth(1);
    await ultimo.getByTestId("desconto-retirar").click();
    await expect(ultimo.getByTestId("desconto-confirmacao"), "I32: o último").toContainText(textoConfirmarUltimaRetirada({ caucao: 3200 }));
    await ultimo.getByTestId("desconto-retirar-confirmar").click();
    await expect(bloco2.getByTestId("desconto-feito")).toHaveText(TEXTO_DESCONTO_RETIRADO, { timeout: 20_000 });
    const { data } = await adm().from("caucao_prazos").select("liberacao_integral_em, liberacao_motivo").eq("contrato_id", ids.contrato_resposta).single();
    expect(data?.liberacao_motivo).toBe("descontos_retirados");
    expect(data?.liberacao_integral_em).toBeTruthy();
    await p.close();
  });
});
