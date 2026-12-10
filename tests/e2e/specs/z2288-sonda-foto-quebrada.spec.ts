import { test, expect } from "@playwright/test";
import { NO_LABORATORIO, adm, criarConta, criarImovelPronto, novaSenha, novoSufixo } from "../fixtures/laboratorio";

// Sonda da Pista 3 (ORDEM-DUET-2288): um anúncio real ATIVO cujas fotos deixaram de existir no armazenamento (o que a
// limpeza da t2157 deixa por um instante). O cartão mostra o mosaico com "Foto indisponível" (E323), sem <img>.
test("sonda: anúncio ativo com as fotos apagadas do armazenamento", async ({ page }) => {
  test.skip(!NO_LABORATORIO, "só no laboratório");
  const sufixo = novoSufixo();
  const dono = await criarConta({ email: `sonda.2288.${sufixo}@lab.vivanomads.test`, nome: "Sonda Foto Quebrada", role: "owner" }, novaSenha());
  const id = await criarImovelPronto(dono, `Studio sonda foto quebrada ${sufixo}`, { ativo: true });
  const { data: lista } = await adm().storage.from("property-photos").list(dono);
  await adm().storage.from("property-photos").remove((lista ?? []).map((f) => `${dono}/${f.name}`));
  const { data: p } = await adm().from("properties").select("status, photos").eq("id", id).single();
  console.log(`SONDA2288 imovel status=${p?.status} fotos=${(p?.photos as unknown[] | null)?.length}`);
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/buscar?exemplos=1", { waitUntil: "domcontentloaded" });
  const cartao = page.getByTestId("cartao-imovel").filter({ hasText: `Studio sonda foto quebrada ${sufixo}` });
  await expect(cartao).toHaveCount(1, { timeout: 25_000 });
  await expect(cartao.locator('[data-foto-estado="falhou"]').first()).toBeVisible({ timeout: 25_000 });
  console.log("SONDA2288 cartao " + JSON.stringify(await cartao.evaluate((el) => ({
    img: el.querySelectorAll('[data-testid="cartao-foto"] img').length,
    mosaico: el.querySelector('[data-testid="cartao-mosaico"]')?.getAttribute("data-fotos-mosaico") ?? null,
    estados: [...el.querySelectorAll("[data-foto-estado]")].map((x) => x.getAttribute("data-foto-estado")),
  }))));
});
