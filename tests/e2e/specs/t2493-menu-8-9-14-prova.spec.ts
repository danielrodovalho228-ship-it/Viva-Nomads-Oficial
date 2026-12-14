import { test, expect } from "@playwright/test";
import { NO_LABORATORIO, adm, apagarContas, criarConta, entrar, novaSenha, novoSufixo } from "../fixtures/laboratorio";

/*
  T2493 — a prova das 18h ao #4691 (Gerente, 14/12): os três pontos das telas 8, 9 e 14 do menu (mockup
  menu-destinos-celular.html), no laboratório, como a pessoa os vê.
   14. o item "Anuncie o seu imóvel" abre a entrada (tela própria no mockup: o Gerente, 14/12, "o que o mockup desenha
       como tela própria é tela própria") e o "Começar o cadastro" dela cai direto no passo 1 (etapa=tipo, sem a Qualificação);
    8. "Voltar à busca" aparece nos favoritos, também sem nenhum favorito ainda;
    9. cada alerta das buscas salvas diz o que faz, ligado e desligado ("Alerta desligado" já não fica sem texto).
  A 390 e a 1280 px.
*/
const senha = novaSenha();
const sufixo = novoSufixo();
const conta = { email: `dono.t2493.${sufixo}@lab.vivanomads.test`, nome: "Paula Menu", role: "owner" as const };
const ids: string[] = [];

test.describe("T2493 — menu telas 8, 9 e 14: o que a prova das 18h não provou @chave-build", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório.");
  test.describe.configure({ mode: "serial", timeout: 180_000 });

  test.beforeAll(async () => {
    const id = await criarConta(conta, senha);
    ids.push(id);
    // Uma busca guardada com o alerta DESLIGADO e outra com ele ligado.
    const { error } = await adm()
      .from("buscas_salvas")
      .insert([
        { usuario_id: id, parametros: "local=uberlandia&quartos=2&preco=3000", resumo: "Uberlândia · Centro", alerta_ativo: false },
        { usuario_id: id, parametros: "local=uberlandia&quartos=3&preco=3800&pet=1", resumo: "Uberlândia · até R$ 3.800", alerta_ativo: true },
      ]);
    if (error) throw error;
  });
  test.afterAll(async () => {
    await apagarContas(ids);
  });

  for (const w of [390, 1280] as const) {
    test(`a ${w} px: 14 entrada e depois o passo 1; 8 com o Voltar à busca; 9 com o alerta explicado`, async ({ browser }) => {
      const p = await entrar(browser, conta.email, senha);
      await p.setViewportSize({ width: w, height: w === 390 ? 844 : 900 });

      // 14 — o item do menu abre a entrada; o "Começar o cadastro" leva ao passo 1, sem a Qualificação.
      await p.goto("/dashboard", { waitUntil: "domcontentloaded" });
      const item = p.locator('[data-testid="mu-item"]', { hasText: "Anuncie o seu imóvel" }).first();
      await expect(item).toHaveCount(1, { timeout: 30_000 });
      expect(await item.getAttribute("data-href"), "o item do menu abre a entrada (tela 14)").toBe("/dashboard/anunciar");
      await p.goto("/dashboard/anunciar", { waitUntil: "domcontentloaded" });
      const comecar = p.getByTestId("anunciar-comecar");
      await expect(comecar).toBeVisible({ timeout: 30_000 });
      await comecar.click();
      await expect(p).toHaveURL(/\/dashboard\/imoveis\/novo\?etapa=tipo$/, { timeout: 40_000 });
      await expect(p.getByTestId("qualificacao")).toHaveCount(0);

      // 8 — sem favoritos ainda, o "Voltar à busca" está lá.
      await p.goto("/dashboard/favoritos", { waitUntil: "domcontentloaded" });
      const voltar = p.getByTestId("favoritos-voltar-busca");
      await expect(voltar).toBeVisible({ timeout: 30_000 });
      await expect(voltar).toHaveText("Voltar à busca");
      await expect(voltar).toHaveAttribute("href", "/buscar");

      // 9 — ligado e desligado, cada alerta com a sua frase.
      await p.goto("/dashboard/buscas", { waitUntil: "domcontentloaded" });
      const itens = p.getByTestId("busca-salva-item");
      await expect(itens).toHaveCount(2, { timeout: 30_000 });
      const desligada = itens.filter({ hasText: "Uberlândia · Centro" });
      const ligada = itens.filter({ hasText: "Uberlândia · até R$ 3.800" });
      await expect(desligada.getByTestId("alerta-busca-explica")).toHaveText(/^Alerta desligado: .+/);
      await expect(ligada.getByTestId("alerta-busca-explica")).toHaveText(/^Alerta ligado: .+/);
      await p.context().close();
    });
  }
});
