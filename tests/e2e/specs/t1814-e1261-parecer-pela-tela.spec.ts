import { test, expect, type Browser, type Page } from "@playwright/test";
import { spawn, type ChildProcess } from "node:child_process";
import { createWriteStream, existsSync } from "node:fs";
import { NO_LABORATORIO, adm, apagarContas, criarConta, criarImovelPronto, entrar, novaSenha, novoSufixo } from "../fixtures/laboratorio";
import { TEXTO_FOTO_ENTRADA, TEXTO_FOTO_SAIDA, TEXTO_ITEM_SEM_FOTO } from "../../../src/lib/caucao/parecer";

/*
  T1814 — E1261 PR 1 (ESPEC-E1261 v11, secções 3, 4.1, 10.2 e 10.3; ORDEM-DUET 1391): o parecer do dono e os textos das
  conferências, pela TELA, com a chave dos prazos ligada (chave de build: só no job @chave-build).
   1. I15 e I16: o texto da foto na conferência de ENTRADA, às duas partes, quando ainda não há linha da conferência; a
      conferência aberta antes do aviso (sem a marca) não o mostra;
   2. as duas linhas da conferência de SAÍDA, só ao dono, no regime dos itens: acima da lista e no item sem foto;
   3. R13: com a conferência de saída aberta, o cartão do contrato mostra a linha do lote 21, sem "Dar o parecer";
   4. R14 e R1: com ela fechada, "Dar o parecer" aparece; o parecer sem desconto, confirmado, fica gravado.
  O cartão do parecer lê o dia do corte, que só o 2.º servidor tem (porta 3143, como na t1809); a sessão é a mesma (os
  cookies de localhost valem nas duas portas). Simulação declarada: os contratos, as conferências e a caução recebida
  são gravados pelo laboratório. Laboratório; não é prova ao vivo no site.
*/
const PORTA = 3143;
const SEGREDO = `lab-t1814-${Math.random().toString(36).slice(2)}`;
const SAIDA_LOG = "tests/laboratorio/saida";
const senha = novaSenha();
const sufixo = novoSufixo();
const ids: Record<string, string> = {};
let servidor: ChildProcess | null = null;
const hojeBRT = () => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date());
const somar = (d: string, n: number) => new Date(Date.parse(d) + n * 86_400_000).toISOString().slice(0, 10);
const MARCA = new Date(Date.now() - 40 * 86_400_000).toISOString();

async function conta(quem: string, nome: string, role: "owner" | "tenant") {
  const id = await criarConta({ email: `${quem}.t1814.${sufixo}@lab.vivanomads.test`, nome, role }, senha);
  ids[`pessoa_${quem}`] = id;
  await adm().from("profiles").update({ is_teste: true }).eq("id", id);
  return id;
}
/** Um contrato com caução recebida: encerrado (a saída hoje) ou ativo (a entrada há 2 dias). */
async function contrato(chave: string, o: { ativo: boolean }): Promise<string> {
  const imovel = await criarImovelPronto(ids.dono, `Apto ${chave} ${sufixo}`, { ativo: true, preco: 3200 });
  const agora = new Date().toISOString();
  const [inicio, fim] = o.ativo ? [somar(hojeBRT(), -2), somar(hojeBRT(), 58)] : [somar(hojeBRT(), -60), hojeBRT()];
  const { data: c, error } = await adm()
    .from("contratos")
    .insert({ property_id: imovel, tenant_id: ids.morador, owner_plan: "essential", faixa: "media_estadia", prazo_total_dias: 60, aluguel_mensal: 3200, tamanho_bloco_meses: 2, comissao_percent: 0.08, comissao_valor: 512, qtd_ocupantes: 1, capacidade_snapshot: 2, status: o.ativo ? "ativo" : "encerrado_sem_renovacao", garantia: "caucao", assinado_proprietario_em: agora, assinado_inquilino_em: agora })
    .select("id")
    .single();
  if (error) throw error;
  const { data: bl, error: eb } = await adm().from("contrato_blocos").insert({ contrato_id: c.id, numero_bloco: 1, inicio, fim, meses: 2, valor: 6400, caucao: 3200, status: o.ativo ? "ativo" : "encerrado", aceite_proprietario_em: agora, aceite_inquilino_em: agora }).select("id").single();
  if (eb) throw eb;
  const { error: ep } = await adm().from("pagamentos_bloco").insert({ bloco_id: bl!.id, contrato_id: c.id, tipo: "caucao", valor: 3200, data_pagamento: inicio, marcado_por: ids.dono, confirmado_pelo_inquilino: true, confirmado_em: agora });
  if (ep) throw ep;
  ids[`contrato_${chave}`] = c.id as string;
  return c.id as string;
}
async function abrir(browser: Browser, quem: "dono" | "morador", url: string): Promise<Page> {
  const p = await entrar(browser, `${quem}.t1814.${sufixo}@lab.vivanomads.test`, senha);
  await p.setViewportSize({ width: 1280, height: 900 });
  await p.goto(url, { waitUntil: "domcontentloaded" });
  await p.waitForLoadState("networkidle", { timeout: 10_000 }).catch(() => {});
  return p;
}
const cartao = (p: Page, contratoId: string) => p.locator(`[data-contrato="${contratoId}"]`);
/** A regra da 0201 (conferencias_fechamento_completo): a hora do fecho anda com o hash e o motivo. */
const FECHO = () => ({ fechada_em: new Date().toISOString(), fechamento_hash: "a".repeat(64), fechamento_motivo: "janela_encerrada" });
const ok = <T>(r: { data: T; error: { message: string } | null }, o: string): NonNullable<T> => {
  if (r.error || r.data === null || r.data === undefined) throw new Error(`${o}: ${r.error?.message ?? "sem linha"}`);
  return r.data as NonNullable<T>;
};
const feito = (r: { error: { message: string } | null }, o: string) => {
  if (r.error) throw new Error(`${o}: ${r.error.message}`);
};

test.describe("T1814 — E1261: o parecer do dono e os textos das conferências pela tela @E1261 @chave-build @chave-build", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório (chave de serviço e banco local).");
  test.skip(process.env.NEXT_PUBLIC_CAUCAO_PRAZOS_ATIVA !== "on", "Só no job do laboratório com as chaves de build ligadas.");
  test.describe.configure({ mode: "serial", timeout: 240_000 });

  test.beforeAll(async () => {
    test.skip(!existsSync(".next/BUILD_ID"), "Precisa do build do laboratório (next start).");
    ids.dono = await conta("dono", "Teresa Dona Parecer", "owner");
    ids.morador = await conta("morador", "Bruno Morador Parecer", "tenant");
    // 1. Ativo, sem conferência de entrada (o texto aparece); 2. ativo, com a conferência de entrada aberta antes do aviso.
    await contrato("semlinha", { ativo: true });
    const antigo = await contrato("antigo", { ativo: true });
    feito(await adm().from("conferencias").insert({ contrato_id: antigo, tipo: "entrada", aberta_por: ids.dono }), "a entrada antiga");
    // 3. Encerrado hoje, no regime dos itens: a entrada com a marca e um item com foto (gravado antes do fecho: a trava da
    // conferência fechada não deixa gravar itens depois); a saída aberta, com um item sem foto.
    const enc = await contrato("encerrado", { ativo: false });
    const ce = ok(await adm().from("conferencias").insert({ contrato_id: enc, tipo: "entrada", aberta_por: ids.dono, aviso_foto_em: MARCA }).select("id").single(), "a entrada marcada");
    feito(await adm().from("conferencia_itens").insert({ conferencia_id: ce.id, parte: "proprietario", comodo: "Sala", descricao: "Sofá inteiro", foto_path: `${ids.dono}/1764000000000-sala.jpg` }), "o item de entrada");
    feito(await adm().from("conferencias").update(FECHO()).eq("id", ce.id), "o fecho da entrada");
    const cs = ok(await adm().from("conferencias").insert({ contrato_id: enc, tipo: "saida", aberta_por: ids.dono }).select("id").single(), "a saída");
    ids.saida = cs.id as string;
    feito(await adm().from("conferencia_itens").insert({ conferencia_id: cs.id, parte: "proprietario", comodo: "Quarto", descricao: "Parede riscada", foto_path: null }), "o item de saída");

    const log = createWriteStream(`${SAIDA_LOG}/t1814-servidor.log`);
    servidor = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "-p", String(PORTA)], {
      env: { ...process.env, CRON_SECRET: SEGREDO, PORT: String(PORTA), CAUCAO_PRAZOS_CORTE: somar(hojeBRT(), -90) },
      stdio: ["ignore", "pipe", "pipe"],
    });
    servidor.stdout?.pipe(log);
    servidor.stderr?.pipe(log);
    await expect.poll(async () => (await fetch(`http://localhost:${PORTA}/api/cron/caucao-prazos`).catch(() => null))?.status ?? 0, { timeout: 90_000 }).toBe(401);
  });

  test.afterAll(async () => {
    servidor?.kill("SIGTERM");
    for (const k of Object.keys(ids).filter((k) => k.startsWith("contrato_"))) {
      for (const t of ["caucao_desconto_itens", "caucao_prazos", "caucao_acertos", "pagamentos_bloco", "contrato_eventos", "contrato_blocos"]) await adm().from(t).delete().eq("contrato_id", ids[k]);
      await adm().from("avisos").delete().eq("ref_id", ids[k]);
      await adm().from("conferencias").delete().eq("contrato_id", ids[k]);
      await adm().from("contratos").delete().eq("id", ids[k]);
    }
    const pessoas = Object.keys(ids).filter((k) => k.startsWith("pessoa_")).map((k) => ids[k]);
    await adm().from("emails_teste").delete().in("usuario_id", pessoas);
    await apagarContas(pessoas);
  });

  test("1. I15 e I16: o texto da foto na entrada, às duas partes, sem linha da conferência; a aberta antes do aviso não o mostra", async ({ browser }) => {
    for (const [quem, url] of [["dono", `/dashboard/contratos/${ids.contrato_semlinha}`], ["morador", `/dashboard/estadia/${ids.contrato_semlinha}/contrato`]] as const) {
      const p = await abrir(browser, quem, url);
      await expect(p.getByTestId("conferencia-aviso-foto").first(), quem).toHaveText(TEXTO_FOTO_ENTRADA, { timeout: 20_000 });
      await p.context().close();
    }
    const p = await abrir(browser, "dono", `/dashboard/contratos/${ids.contrato_antigo}`);
    await expect(p.getByTestId("conferencia-entrada")).toBeVisible({ timeout: 20_000 });
    await expect(p.getByTestId("conferencia-aviso-foto")).toHaveCount(0);
    await p.context().close();
  });

  test("2. as duas linhas da conferência de saída: ao dono, no regime dos itens; nunca ao morador", async ({ browser }) => {
    const dono = await abrir(browser, "dono", `/dashboard/contratos/${ids.contrato_encerrado}`);
    await expect(dono.getByTestId("conferencia-aviso-foto-saida")).toHaveText(TEXTO_FOTO_SAIDA, { timeout: 20_000 });
    await expect(dono.getByTestId("item-sem-foto").first()).toHaveText(TEXTO_ITEM_SEM_FOTO);
    await dono.context().close();
    const morador = await abrir(browser, "morador", `/dashboard/estadia/${ids.contrato_encerrado}/contrato`);
    await expect(morador.getByTestId("conferencia-saida")).toBeVisible({ timeout: 20_000 });
    await expect(morador.getByTestId("conferencia-aviso-foto-saida")).toHaveCount(0);
    await expect(morador.getByTestId("item-sem-foto")).toHaveCount(0);
    await morador.context().close();
  });

  test("3. R13: com a conferência de saída aberta, o cartão mostra a linha do lote 21, sem \"Dar o parecer\"", async ({ browser }) => {
    const p = await abrir(browser, "dono", `http://localhost:${PORTA}/dashboard/contratos`);
    const c = cartao(p, ids.contrato_encerrado);
    await expect(c.getByTestId("parecer-linha-abre-em")).toContainText("O parecer abre quando a vistoria da saída fechar, no máximo em", { timeout: 30_000 });
    await expect(c.getByTestId("parecer-dar")).toHaveCount(0);
    await p.context().close();
  });

  test("4. R14 e R1: a conferência de saída fecha — \"Dar o parecer\" aparece; o parecer sem desconto, confirmado, fica gravado", async ({ browser }) => {
    test.info().annotations.push({ type: "simulação", description: "o fecho da conferência gravado pelo laboratório (a rotina das automações prova-se nas suas specs)" });
    feito(await adm().from("conferencias").update(FECHO()).eq("id", ids.saida), "o fecho da saída");
    const p = await abrir(browser, "dono", `http://localhost:${PORTA}/dashboard/contratos`);
    const c = cartao(p, ids.contrato_encerrado);
    await expect(c.getByTestId("parecer-linha-abre-em")).toHaveCount(0, { timeout: 30_000 });
    await c.getByTestId("parecer-dar").click();
    await c.getByTestId("parecer-sem-desconto").click();
    await expect(c.getByTestId("parecer-confirmar-sem-desconto")).toContainText("Confirmar o parecer sem desconto? A caução de R$ 3.200,00 fica liberada por inteiro, e isso não se desfaz.");
    await c.getByTestId("parecer-confirmar").click();
    await expect
      .poll(async () => (await adm().from("caucao_prazos").select("parecer_em, liberacao_motivo").eq("contrato_id", ids.contrato_encerrado).maybeSingle()).data, { timeout: 30_000, message: "o parecer gravado" })
      .toMatchObject({ liberacao_motivo: "parecer_sem_desconto" });
    await p.context().close();
  });
});
