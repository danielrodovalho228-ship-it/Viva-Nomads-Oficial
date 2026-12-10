import fs from "node:fs";
import { test, expect, type Page } from "@playwright/test";
import { authFile } from "../fixtures/auth";

/**
 * T19 — ATENDIMENTO ONLINE (@criticos)
 * Chat da Viva visível (botão "Fale com a Viva" e bloco na /ajuda), "Falar com
 * uma pessoa" vira chamado com a conversa anexada, triagem por fila (Pix por
 * fora = P1 Antifraude) e e-mails em modo de teste (LAB_OUTBOX).
 *
 * Sem chave da IA (laboratório e previews), a Viva responde que está fora do ar
 * e oferece uma pessoa — o caminho do chamado é o mesmo.
 */
const LAB_OUTBOX = process.env.LAB_OUTBOX;
const noLaboratorio = process.env.INTEGRACOES_SIMULADAS === "on";

async function abrirChamadoPeloChat(page: Page, opts: { nome?: string; email?: string; pedido?: string; naPagina?: boolean }) {
  await page.getByRole("button", { name: /Falar com uma pessoa/i }).click();
  // E449: um formulário só (o da Central). Fora da página Fale com a Viva, o chat leva à rota única com a conversa.
  if (!opts.naPagina) await page.waitForURL(/\/ajuda\/fale-com-a-viva\?doChat=1/);
  // E539 (iii): na página Fale com a Viva o formulário de chamado é o da Central, com a conversa anexada.
  const form = page.locator("#abrir-chamado");
  await expect(form.getByTestId("chamado-conversa-anexada")).toBeVisible();
  if (opts.nome) await form.getByLabel("Seu nome").fill(opts.nome);
  if (opts.email) await form.getByLabel("Seu e-mail (para a resposta)").fill(opts.email);
  if (opts.pedido) await form.getByLabel("Quer acrescentar algo? (opcional)").fill(opts.pedido);
  await form.getByRole("button", { name: "Enviar chamado" }).click();
  const aviso = page.getByTestId("central-aviso");
  await expect(aviso).toBeVisible({ timeout: 20_000 });
  const n = (await aviso.innerText()).match(/VN-\d+/)?.[0];
  expect(n, "número do chamado").toBeTruthy();
  return n!;
}

test.describe("T19 — Visitante @criticos", () => {
  test.use({ storageState: { cookies: [], origins: [] } });
  test.skip(!noLaboratorio, "Abre chamados de verdade: só no laboratório (banco local).");

  test("conversa com a Viva no botão flutuante e abre chamado com a conversa", async ({ page }) => {
    await page.goto("/", { waitUntil: "networkidle" });
    await page.getByTestId("fale-com-a-viva").click();
    const chat = page.getByRole("dialog", { name: "Chat com a Viva" });
    await expect(chat).toContainText("assistente virtual da Viva Nomads");
    await chat.getByLabel("Sua mensagem para a Viva").fill("Como funciona a Caução?");
    await chat.getByRole("button", { name: "Enviar" }).click();
    // Com ou sem IA, sempre há resposta e o caminho para uma pessoa.
    await expect(chat.getByTestId("viva-chat-msg-viva").nth(1)).toBeVisible({ timeout: 30_000 });
    const numero = await abrirChamadoPeloChat(page, { nome: "Visitante Teste", email: "visitante.chat@lab.vivanomads.com.br" });
    await expect(page.getByTestId("central-aviso")).toContainText(/confirmação para o seu e-mail/);
    if (LAB_OUTBOX && fs.existsSync(LAB_OUTBOX)) {
      const linhas = fs.readFileSync(LAB_OUTBOX, "utf8");
      expect(linhas, "confirmação do chamado registrada (modo de teste)").toContain(`Recebemos seu chamado (${numero}) · Viva Nomads`);
    }
  });

  test("resposta real da Viva: Caução até 3 vezes o valor mensal e 30 a 180 dias, sem blocos (ordem f581c899)", async ({ page }) => {
    await page.goto("/ajuda/fale-com-a-viva", { waitUntil: "networkidle" });
    const bloco = page.getByTestId("viva-chat-bloco");
    const perguntar = async (texto: string, n: number) => {
      await bloco.getByLabel("Sua mensagem para a Viva").fill(texto);
      await bloco.getByRole("button", { name: "Enviar" }).click();
      const msg = bloco.getByTestId("viva-chat-msg-viva").nth(n);
      await expect(msg).toBeVisible({ timeout: 45_000 });
      return msg.innerText();
    };
    const caucao = await perguntar("Quanto é a Caução?", 1);
    // Sem a chave da IA (laboratório/preview) a Viva avisa que está fora do ar: não há resposta real para provar.
    test.skip(/fora do ar/i.test(caucao), "IA desligada neste ambiente: a prova roda onde a Viva responde de verdade.");
    expect(caucao).toMatch(/3 vezes o valor mensal/i);
    expect(caucao).not.toMatch(/50\s?%|conta vinculada|cada bloco/i);
    const prazo = await perguntar("Por quanto tempo posso ficar?", 2);
    expect(prazo).toMatch(/30 a 180 dias/);
    expect(prazo).not.toMatch(/temporada|art\. ?48/i);
  });

  test("'pediram Pix por fora' = resposta fixa e chamado P1 na fila Antifraude", async ({ page, browser }) => {
    // L-43 (vigia, 24/10): instável por tempo em 4 laboratórios completos de 24/10 (45 s estourados esperando a rede
    // assentar na /ajuda e no atendimento do admin). Espera curta pela rede e o resto pelos elementos; teto de 90 s.
    test.setTimeout(90_000);
    await page.goto("/ajuda/fale-com-a-viva", { waitUntil: "domcontentloaded" });
    await page.waitForLoadState("networkidle", { timeout: 10_000 }).catch(() => {});
    const bloco = page.getByTestId("viva-chat-bloco");
    await bloco.getByLabel("Sua mensagem para a Viva").fill("O dono pediu pra eu pagar o Pix por fora, direto pra ele");
    await bloco.getByRole("button", { name: "Enviar" }).click();
    await expect(bloco).toContainText(/nunca pede Pix/, { timeout: 15_000 });
    const numero = await abrirChamadoPeloChat(page, { nome: "Visitante Pix", email: "visitante.pix@lab.vivanomads.com.br", naPagina: true });

    const ctx = await browser.newContext({ storageState: authFile("admin") });
    const adm = await ctx.newPage();
    await adm.goto("/admin/atendimento?aba=fila&fila=antifraude", { waitUntil: "domcontentloaded" });
    const linha = adm.locator("body");
    await expect(linha).toContainText(numero, { timeout: 20_000 });
    await expect(linha).toContainText("Antifraude (Fernanda)");
    await adm.goto(`/admin/atendimento?aba=fila&fila=antifraude&prioridade=p1`, { waitUntil: "domcontentloaded" });
    await expect(adm.locator("body")).toContainText(numero, { timeout: 20_000 });
    await ctx.close();
  });
});

test.describe("T19 — Logado @criticos", () => {
  test.use({ storageState: authFile("inquilino") });
  test.skip(!noLaboratorio, "Abre chamados de verdade: só no laboratório (banco local).");

  test("abre chamado pelo bloco da /ajuda e acompanha pelo link", async ({ page }) => {
    await page.goto("/ajuda/fale-com-a-viva", { waitUntil: "networkidle" });
    // ASSERÇÃO ALTERADA (E1385, ORDEM-DUET-2258): a frase do assistente sem o "24 h" de atendimento.
    await expect(page.getByTestId("fale-promessa")).toHaveText("O Assistente Viva responde a qualquer hora. Quando o seu caso precisa de uma pessoa da equipe, mostramos o prazo de resposta.");
    await expect(page.locator("body")).not.toContainText("Assistente Viva 24 h");
    await expect(page.locator("body")).not.toContainText(/7h às 22h|Atendimento humano/);
    await expect(page.getByRole("link", { name: /^(contato|suporte)@vivanomads\.com\.br$/ }).first()).toBeVisible();
    const bloco = page.getByTestId("viva-chat-bloco");
    await bloco.getByRole("button", { name: /Falar com uma pessoa/i }).click();
    // E539 (iii): o "Falar com uma pessoa" da página abre o "Abrir chamado" da Central (um formulário só).
    await expect(page.getByTestId("form-pessoa")).toHaveCount(0);
    const form = page.locator("#abrir-chamado");
    await form.getByLabel("O que aconteceu?").fill("Quero ajuda para entender a devolução da caução.");
    await form.getByRole("button", { name: "Enviar chamado" }).click();
    await expect(page).toHaveURL(/\/ajuda\/fale-com-a-viva\?chamado=VN-/); // E84: o atendimento tem página própria
    await expect(page.locator("body")).toContainText("Quero ajuda para entender a devolução da caução.");
  });
});
