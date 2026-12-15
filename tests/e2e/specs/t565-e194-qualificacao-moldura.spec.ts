// Portão pós-#1506/#1507 (Pista C, 29/10): E180 (entrada do anúncio novo, cópia local) e E222-B (renovar = aditivo); roda no lab-crítico deste PR.
import { test, expect } from "@playwright/test";
import { NO_LABORATORIO, adm, apagarContas, criarConta, entrar, novaSenha, novoSufixo } from "../fixtures/laboratorio";

/*
  T565 — E194 (print do Daniel, 25/10): a Qualificação abre DENTRO da moldura do assistente — o mesmo selo "Anunciar
  imóvel" do topo e o mesmo rodapé fixo ("Antes do Passo 1 · Qualificação N de 5", barra contínua, primário). Ao começar
  o cadastro, o Passo 1 segue da barra onde a Qualificação parou (nada recomeça do zero).
  Reconferência pedida pelo Muse (31/10): Anunciar → Qualificação → Passo 1, rodada no lab-crítico sobre a main atual.
*/
const SAIDA = "tests/laboratorio/saida";
const senha = novaSenha();
const sufixo = novoSufixo();
const dono = { email: `dono.t565.${sufixo}@lab.vivanomads.test`, nome: "Mila Moldura", role: "owner" as const };
const ids: Record<string, string> = {};
const barra = (p: import("@playwright/test").Page) => p.getByTestId("assistente-rodape").getByRole("progressbar");

test.describe("T565 — E194: a Qualificação na moldura do assistente", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório.");
  test.describe.configure({ mode: "serial", timeout: 150_000 });

  test.beforeAll(async () => {
    ids.dono = await criarConta(dono, senha);
    await adm().from("profiles").update({ is_teste: true }).eq("id", ids.dono);
  });
  test.afterAll(async () => {
    await apagarContas([ids.dono]);
  });

  for (const largura of [1280, 390] as const) {
    test(`${largura} px — selo, rodapé e barra contínua até o Passo 1`, async ({ browser }) => {
      const p = await entrar(browser, dono.email, senha);
      await p.setViewportSize({ width: largura, height: largura === 390 ? 844 : 900 });
      await p.goto("/dashboard/imoveis/novo", { waitUntil: "domcontentloaded" });
      const comecarOutro = p.getByRole("button", { name: "Começar outro" });
      await expect(p.getByTestId("qualificacao").or(comecarOutro).first()).toBeVisible({ timeout: 30_000 });
      if (await comecarOutro.isVisible()) await comecarOutro.click();
      await expect(p.getByTestId("qualificacao").getByTestId("cadastro-modo")).toHaveText(/Anunciar imóvel/);
      await expect(p.getByTestId("passo-texto")).toHaveText("Antes do Passo 1 · Qualificação 1 de 5");
      let anterior = Number(await barra(p).getAttribute("aria-valuenow"));
      await p.screenshot({ path: `${SAIDA}/t565-qualificacao-1-${largura}.png` });
      for (let n = 2; n <= 5; n++) {
        await p.getByTestId("qualificacao-continuar").click();
        await expect(p.getByTestId("passo-texto")).toHaveText(`Antes do Passo 1 · Qualificação ${n} de 5`);
        const agora = Number(await barra(p).getAttribute("aria-valuenow"));
        expect(agora).toBeGreaterThanOrEqual(anterior);
        anterior = agora;
      }
      await p.getByTestId("qualificacao-continuar").click();
      await expect(p.getByTestId("qualificacao-resultado")).toBeVisible();
      await p.screenshot({ path: `${SAIDA}/t565-resultado-${largura}.png` });
      const fimQualificacao = Number(await barra(p).getAttribute("aria-valuenow"));
      await p.getByTestId("qualificacao-comecar").click();
      // Asserção alterada (E1436 fatia 1, 11/12): o topo diz "Etapa N de 10 · nome" (mockup e1436) e a ordem é a nova: o Tipo é a Etapa 1.
      await expect(p.getByTestId("v2-topo-texto")).toHaveText(/^Etapa 1 de 10 · /, { timeout: 30_000 });
      // E1328 (etapa C), mudança declarada: no Passo 1 a barra é a da moldura nova, o passo (1 de 10), e o selo
      // "Anunciar imóvel" fica só na Qualificação (as capturas aprovadas abrem no título).
      void fimQualificacao;
      await expect(barra(p)).toHaveAttribute("aria-valuenow", "1");
      await expect(p.getByTestId("cadastro-modo")).toHaveCount(0);
      await p.screenshot({ path: `${SAIDA}/t565-passo1-${largura}.png` });
      await p.context().close();
    });
  }
});
