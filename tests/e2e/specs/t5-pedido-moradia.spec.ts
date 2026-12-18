import { test, expect } from "@playwright/test";
import { authFile } from "../fixtures/auth";
import { PROD_HOST } from "../fixtures/accounts";
import { NO_LABORATORIO, liberarLimitePedidos } from "../fixtures/laboratorio";
import { marcadorPedido, preencherPedido, publicarPreenchido, encerrarPedido } from "../fixtures/pedido";

// Trecho estável do aviso de contato (lib/pedidos/pedidos.ts → CONTATO_AVISO).
const CONTATO_AVISO_RE = /o contato acontece pela plataforma/i;

/**
 * T5 — PEDIDO DE MORADIA. Bloqueio de contato na apresentação + publicação
 * limpa (idempotente: o pedido criado é encerrado ao final).
 *
 * Segurança do banco: se o alvo for a PRODUÇÃO, os testes que ESCREVEM são
 * pulados por padrão (rode contra o preview, ou libere com
 * TESTES_ALLOW_PROD_WRITES=1). O teste de bloqueio não escreve nada.
 */
const baseHost = (() => {
  try {
    return new URL(process.env.TESTES_BASE_URL || "http://localhost:3000").host;
  } catch {
    return "localhost";
  }
})();
const isProd = baseHost.includes(PROD_HOST);
const podeEscrever = !isProd || process.env.TESTES_ALLOW_PROD_WRITES === "1";

test.describe("T5 — Pedido de moradia", () => {
  test.use({ storageState: authFile("inquilino") });

  // Laboratório: a conta fixa do inquilino publica pedidos em vários specs; o limite de 3 por dia estourava aqui.
  test.beforeAll(async () => {
    if (NO_LABORATORIO) await liberarLimitePedidos();
  });

  test("telefone na apresentação → bloqueio visível e publicação impedida", async ({ page }) => {
    await preencherPedido(page, {
      apresentacao: "Oi, me chama no 34 99999-8888 pra combinar a visita.",
    });
    // Aviso de contato visível…
    await expect(page.locator("body")).toContainText(CONTATO_AVISO_RE);
    // …e a publicação fica impedida. Asserção alterada (E1418 F1, formulário em passos aprovado a 12/12/2026): o
    // "Continuar" do passo 2 não avança com contacto na apresentação, logo a revisão (e o botão de publicar) nunca chega.
    await expect(page.getByTestId("pedido-formulario")).toHaveAttribute("data-passo", "2");
    await expect(page.getByTestId("pedido-erro")).toContainText(CONTATO_AVISO_RE);
    await expect(page.getByTestId("pedido-publicar")).toHaveCount(0);
  });

  test("sem contato → publica com sucesso e é encerrado ao final", async ({ page }) => {
    test.skip(!podeEscrever, "Alvo é produção; escrita pulada (rode contra o preview).");
    const marcador = marcadorPedido();
    try {
      await preencherPedido(page, {
        apresentacao: `Profissional em mudança de cidade, perfil tranquilo, sem pets. ${marcador}`,
      });
      // Sucesso: "Pedido no ar" → O meu pedido → lista de pedidos com o recém-criado.
      await publicarPreenchido(page);
      await expect(page.locator("section", { hasText: marcador })).toBeVisible();
    } finally {
      await encerrarPedido(page, marcador); // limpeza idempotente
    }
  });
});
