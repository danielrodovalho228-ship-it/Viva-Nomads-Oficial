import { test, expect } from "@playwright/test";
import { NO_LABORATORIO, adm, apagarContas, criarConta, criarImovelPronto, entrar, novaSenha, novoSufixo } from "../fixtures/laboratorio";
import { barraDoPapel, esperarInicioDoPapel, trocarPapelPeloMenu } from "../fixtures/menu-unico";

/*
  T562 — E190: quem é dono e está no modo morador numa tela só de morador (Favoritos) troca para "Modo proprietário"
  com UM toque na Conta (E1427: aberta pelo menu único): cai no Início do proprietário, sem voltar ao morador.
*/
const SAIDA = "tests/laboratorio/saida";
const senha = novaSenha();
const sufixo = novoSufixo();
const dono = { email: `dono.t562.${sufixo}@lab.vivanomads.test`, nome: "Rui Dois Modos", role: "owner" as const };
const ids: Record<string, string> = {};

test.describe("T562 — E190: Modo proprietário em 1 toque", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório.");
  test.describe.configure({ mode: "serial", timeout: 120_000 });

  test.beforeAll(async () => {
    ids.dono = await criarConta(dono, senha);
    ids.imovel = await criarImovelPronto(ids.dono, `Modos t562 ${sufixo}`, { ativo: true });
  });
  test.afterAll(async () => {
    await apagarContas([ids.dono]);
  });

  for (const largura of [1280, 390] as const) {
    test(`${largura} px — de Favoritos (modo morador), um toque em 'Modo proprietário'`, async ({ browser }) => {
      await adm().from("profiles").update({ preferred_mode: "tenant", papel_ativo: "morador" }).eq("id", ids.dono);
      const p = await entrar(browser, dono.email, senha);
      await p.setViewportSize({ width: largura, height: largura === 390 ? 844 : 900 });
      await p.goto("/dashboard/favoritos", { waitUntil: "domcontentloaded" });
      // Asserção alterada (E1427, menu único, 11/12): o menu do avatar saiu, e com ele o "Modo proprietário". A troca é
      // pelo menu (≡ → Conta → Como você usa a Viva → "Usar este"), um toque, nas duas larguras.
      // ASSERÇÃO ALTERADA (E1495, Gerente 14/12 — menu único SEM troca de modo): as abas são as da conta (proprietário,
      // a conta tem imóvel) já em Favoritos, antes da troca; a troca vê-se no Início do dono. Antes: a barra só passava a
      // "proprietario" depois da troca.
      await expect(barraDoPapel(p)).toHaveAttribute("data-papel", "proprietario", { timeout: 30_000 });
      await trocarPapelPeloMenu(p, "proprietario");
      await esperarInicioDoPapel(p, "proprietario");
      await expect(barraDoPapel(p)).toHaveAttribute("data-papel", "proprietario", { timeout: 30_000 });
      // E continua proprietário (a guarda não desfaz a troca).
      await p.waitForTimeout(2_000);
      await esperarInicioDoPapel(p, "proprietario");
      await expect(barraDoPapel(p)).toHaveAttribute("data-papel", "proprietario");
      await p.screenshot({ path: `${SAIDA}/t562-modo-proprietario-${largura}.png` });
      await p.context().close();
    });
  }
});
