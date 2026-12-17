import { test, expect } from "@playwright/test";

/*
  T786 — varredura 01/11 (Pista A): /excluir-conta.
  Asserções alteradas (E1349 / ORDEM-DUET-1992, correção 4): o formulário antigo (e-mail + link de confirmação) apagava
  auth.users em cascata e deixa de funcionar com a 0385 (delete_user_account fechada). /excluir-conta — e o link de
  confirmação dos e-mails antigos — passa a levar à página de apagar conta do PAINEL, /dashboard/conta/apagar (ORDEM-DUET-1997,
  decisão 2; asserção alterada: antes era a página pública /privacidade/apagar-conta). Sem sessão, o painel pede a entrada e
  guarda o destino (redirect=/dashboard/conta/apagar). A trava do campo de e-mail
  (alvo de 44 px, 16 px, erro anunciado) sai com o formulário; fica a trava de que o endereço publicado não quebra.
  Asserção alterada (A22, 16/12): /excluir-conta deixa de redirecionar e passa a ser a página PÚBLICA que explica o que
  apagamos, o que fica e o que impede a exclusão (a promessa da Ajuda; o endereço público que a Google Play pede). O botão
  "Apagar minha conta" pede a entrada e guarda o destino (redirect=/dashboard/conta/apagar). O link antigo de confirmação
  continua a levar ao painel.
  390 e 1280.
*/
const SAIDA = "tests/laboratorio/saida";

for (const largura of [390, 1280] as const) {
  test(`T786 — /excluir-conta explica sem sessão e o botão pede a entrada (${largura} px)`, async ({ page }) => {
    await page.setViewportSize({ width: largura, height: largura === 390 ? 844 : 900 });
    const r = await page.goto("/excluir-conta", { waitUntil: "domcontentloaded" });
    expect(r?.status() ?? 0).toBeLessThan(400);
    await expect(page).toHaveURL((u) => u.pathname === "/excluir-conta");
    await expect(page.getByRole("heading", { level: 1, name: "Excluir conta" })).toBeVisible();
    await expect(page.getByTestId("apagar-conta-texto-a24")).toContainText("Você pode excluir a sua conta a qualquer momento.");
    await expect(page.getByRole("heading", { name: "O que impede a exclusão" })).toBeVisible();
    await expect(page.getByTestId("apagar-conta-impede").locator("li")).toHaveCount(5);
    await expect(page.getByTestId("excluir-conta-email")).toHaveCount(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true);
    await page.screenshot({ path: `${SAIDA}/t786-excluir-conta-${largura}.png`, fullPage: true });
    await page.getByTestId("apagar-conta-entrar").click();
    await expect(page).toHaveURL((u) => u.pathname === "/auth" && u.searchParams.get("redirect") === "/dashboard/conta/apagar");
    // O link antigo de confirmação dos e-mails continua a levar ao painel (sem sessão, à entrada).
    await page.goto("/excluir-conta/confirmar?t=antigo", { waitUntil: "domcontentloaded" });
    await expect(page).toHaveURL((u) => u.pathname === "/auth" && u.searchParams.get("redirect") === "/dashboard/conta/apagar");
  });
}
