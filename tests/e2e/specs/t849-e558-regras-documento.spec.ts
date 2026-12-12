import { test, expect } from "@playwright/test";
import { NO_LABORATORIO, adm, apagarContas, criarConta, criarImovelPronto, entrar, novaSenha, novoSufixo } from "../fixtures/laboratorio";

/*
  T849 — E558: o campo do documento do imóvel declara as regras ANTES do envio — um arquivo por imóvel (arquivo já usado
  em outro cadastro é recusado), tamanho mínimo de 10 KB, tipos aceitos e conferência manual em até 48 h. Visível, acima
  do botão de envio, sem rolagem lateral. 1280 e 390.

  MUDANÇA DECLARADA (E1328, Pista 3, t849 caso 15): a spec usava a conta partilhada de proprietário e abria
  "novo?etapa=revisao" sem rascunho. Com outro rascunho no servidor e sem ?draft=, o assistente abre no Passo 1 com a
  oferta de retomar (page.tsx, comportamento anterior à pilha) — o resultado dependia do que as outras specs deixavam
  nessa conta. Agora a spec tem a sua conta e o seu rascunho e abre a Revisão DELE.
*/
const senha = novaSenha();
const sufixo = novoSufixo();
const dono = { email: `dono.t849.${sufixo}@lab.vivanomads.test`, nome: "Dora Documento", role: "owner" as const };
const ids: Record<string, string> = {};

test.describe("T849 — E558", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório.");
  test.describe.configure({ timeout: 240_000 });
  test.beforeAll(async () => {
    ids.dono = await criarConta(dono, senha);
    await adm().from("profiles").update({ is_teste: true }).eq("id", ids.dono);
    ids.rascunho = await criarImovelPronto(ids.dono, `Rascunho t849 ${sufixo}`);
  });
  test.afterAll(async () => {
    await apagarContas([ids.dono]);
  });

  for (const largura of [1280, 390] as const) {
    test(`${largura} px — as 4 regras aparecem junto do campo, antes do botão de envio`, async ({ browser }) => {
      const page = await entrar(browser, dono.email, senha);
      await page.setViewportSize({ width: largura, height: largura === 390 ? 844 : 900 });
      // Asserção alterada (E1436 fatia 1, 12/12): o documento sai do "Antes de publicar" da revisão para a etapa 9,
      // Documentos e confiança (bloco v2-documentos-imovel).
      await page.goto(`/dashboard/imoveis/novo?draft=${ids.rascunho}&etapa=documentos`, { waitUntil: "networkidle" });
      // MUDANÇA DECLARADA (E1328, etapa D — Passo 10, decisão do coordenador de 06/12): o documento mora no bloco "Antes
      // de publicar" (revisao-documento), sempre à vista — sem seção em acordeão a abrir.
      const secao = page.getByTestId("v2-documentos-imovel").getByTestId("revisao-documento");
      await expect(secao).toBeVisible({ timeout: 30_000 });

      const regras = secao.locator('[data-testid="documento-regras"]:visible').first();
      await expect(regras).toBeVisible();
      await expect(regras).toContainText("Um arquivo por imóvel: arquivo já usado em outro cadastro é recusado.");
      await expect(regras).toContainText("Tamanho mínimo de 10 KB.");
      await expect(regras).toContainText("JPG ou PNG");
      await expect(regras).toContainText("PDF");
      await expect(regras).toContainText("conferência manual em até 48 horas");

      const enviar = secao.locator('[data-testid="documento-enviar"]:visible').first();
      const [r, b] = [await regras.boundingBox(), await enviar.boundingBox()];
      expect(r && b && r.y + r.height <= b.y, "regras acima do botão de envio").toBe(true);
      expect(await page.evaluate((l) => document.documentElement.scrollWidth - l, largura)).toBeLessThanOrEqual(1);
      await regras.screenshot({ path: `tests/laboratorio/saida/t849-regras-${largura}.png` });
      await page.context().close();
    });
  }
});
