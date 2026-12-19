import { test, expect, type Page } from "@playwright/test";
import { conversationId } from "../../../src/lib/messages/conversation-id";
import { CORPO_PAUSADO, LINHA_PAUSADO, LINHA_RECUSADO, TITULO_PAUSADO, TITULO_RECUSADO } from "../../../src/lib/mensagens/estados-conversa";
import { NO_LABORATORIO, adm, apagarContas, criarConta, criarImovelPronto, entrar, gravarMensagem, novaSenha, novoSufixo } from "../fixtures/laboratorio";

/*
  T2445 (antes t2442: colidia com o #4591) — Mensagens, fatia 3 (mockups mensagens-sequencia-completa, telas 11 e 15): os estados na conversa do morador.
  • Pedido recusado: "Não foi desta vez", sem "recusou" e sem o motivo da recusa (que é só do dono), e "Ver casas
    parecidas" na cidade e nas datas do pedido.
  • Anúncio pausado: a conversa continua na lista do morador COM o título (antes caía em "Suporte", sem título: a RLS
    esconde o imóvel pausado), com "O que muda" e "Ver casas parecidas".
  • O lado do dono não tem cartão de estado.
  390 e 1280.
*/
const senha = novaSenha();
const sufixo = novoSufixo();
const donoA = { email: `donoa.t2445.${sufixo}@lab.vivanomads.test`, nome: "Paulo Recusador", role: "owner" as const };
const donoB = { email: `donob.t2445.${sufixo}@lab.vivanomads.test`, nome: "Ana Pausadora", role: "owner" as const };
const inq = { email: `inq.t2445.${sufixo}@lab.vivanomads.test`, nome: "Marina Estados", role: "tenant" as const };
const ids: Record<string, string> = {};
const TITULO_A = `Casa recusada ${sufixo}`;
const TITULO_B = `Studio pausado ${sufixo}`;
const ENTRADA = "2027-03-10";
const MOTIVO_SECRETO = `motivo só do dono ${sufixo}`;

async function abrir(page: Page, titulo: string) {
  await page.goto("/dashboard/mensagens", { waitUntil: "domcontentloaded" });
  const conversa = page.getByRole("button", { name: new RegExp(titulo) }).first();
  await expect(conversa, `a conversa "${titulo}" está na lista, com o título`).toBeVisible({ timeout: 30_000 });
  await conversa.click();
  await expect(page.getByTestId("mensagem-campo")).toBeVisible();
}

test.describe("T2445 — Mensagens fatia 3: pedido recusado e anúncio pausado na conversa @mensagens-f3", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório.");
  test.describe.configure({ mode: "serial", timeout: 150_000 });

  test.beforeAll(async () => {
    ids.donoA = await criarConta(donoA, senha);
    ids.donoB = await criarConta(donoB, senha);
    ids.inq = await criarConta(inq, senha);
    ids.imovelA = await criarImovelPronto(ids.donoA, TITULO_A, { ativo: true });
    ids.imovelB = await criarImovelPronto(ids.donoB, TITULO_B, { ativo: true });
    const { error: e1 } = await adm()
      .from("leads")
      .insert({ owner_id: ids.donoA, tenant_id: ids.inq, property_id: ids.imovelA, status: "rejected", rejected_at: new Date().toISOString(), reject_reason: MOTIVO_SECRETO, inicio_desejado: ENTRADA });
    if (e1) throw e1;
    await gravarMensagem(ids.inq, ids.donoA, ids.imovelA, "Bom dia, Paulo. Ainda está livre?", conversationId(ids.inq, ids.donoA, ids.imovelA));
    await gravarMensagem(ids.donoA, ids.inq, ids.imovelA, "Marina, agradeço o pedido. Desta vez não vai dar.", conversationId(ids.inq, ids.donoA, ids.imovelA));
    await gravarMensagem(ids.donoB, ids.inq, ids.imovelB, "Marina, vou pausar o anúncio por umas semanas.", conversationId(ids.inq, ids.donoB, ids.imovelB));
    const { error: e2 } = await adm().from("properties").update({ status: "paused", pausa_motivo: "dono" }).eq("id", ids.imovelB);
    if (e2) throw e2;
  });

  test.afterAll(async () => {
    await adm().from("messages").delete().in("property_id", [ids.imovelA ?? "", ids.imovelB ?? ""]);
    await adm().from("leads").delete().eq("tenant_id", ids.inq ?? "");
    await apagarContas([ids.donoA, ids.donoB, ids.inq]);
  });

  for (const largura of [390, 1280] as const) {
    test(`${largura}: pedido recusado — 'Não foi desta vez', sem o motivo, e as casas parecidas nas mesmas datas`, async ({ browser }) => {
      const p = await entrar(browser, inq.email, senha);
      await p.setViewportSize({ width: largura, height: largura === 390 ? 844 : 900 });
      await abrir(p, TITULO_A);
      const estado = p.getByTestId("conversa-estado");
      await expect(estado).toHaveAttribute("data-estado", "pedido_recusado");
      await expect(estado.getByTestId("conversa-estado-linha")).toContainText(LINHA_RECUSADO);
      await expect(estado).toContainText(TITULO_RECUSADO);
      await expect(estado).toContainText("nas mesmas datas");
      await expect(estado).not.toContainText(/recus/i);
      await expect(p.locator("body")).not.toContainText(MOTIVO_SECRETO);
      const parecidas = estado.getByTestId("conversa-estado-parecidas");
      await expect(parecidas).toHaveAttribute("href", `/buscar?local=Uberl%C3%A2ndia&entrada=${ENTRADA}`);
      // A conversa continua aberta: o campo de escrever está lá e editável.
      await expect(p.getByTestId("mensagem-campo")).toBeEditable();
      await p.context().close();
    });

    test(`${largura}: anúncio pausado — a conversa fica na lista com o título, e mostra 'O que muda'`, async ({ browser }) => {
      const p = await entrar(browser, inq.email, senha);
      await p.setViewportSize({ width: largura, height: largura === 390 ? 844 : 900 });
      await abrir(p, TITULO_B);
      const estado = p.getByTestId("conversa-estado");
      await expect(estado).toHaveAttribute("data-estado", "anuncio_pausado");
      await expect(estado.getByTestId("conversa-estado-rotulo")).toHaveText("Anúncio pausado pelo proprietário");
      await expect(estado.getByTestId("conversa-estado-linha")).toHaveText(LINHA_PAUSADO);
      await expect(estado).toContainText(TITULO_PAUSADO);
      await expect(estado).toContainText(CORPO_PAUSADO);
      await expect(estado.getByTestId("conversa-estado-parecidas")).toHaveAttribute("href", "/buscar?local=Uberl%C3%A2ndia");
      await expect(p.getByTestId("mensagem-campo")).toBeEditable();
      await p.context().close();
    });
  }

  test("390: o lado do dono não tem cartão de estado", async ({ browser }) => {
    const p = await entrar(browser, donoA.email, senha);
    await abrir(p, TITULO_A);
    await expect(p.getByText("Desta vez não vai dar.")).toBeVisible();
    await expect(p.getByTestId("conversa-estado")).toHaveCount(0);
    await p.context().close();
  });
});
