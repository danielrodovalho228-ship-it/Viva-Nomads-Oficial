import { test, expect, type Page } from "@playwright/test";
import { NO_LABORATORIO, adm, apagarContas, criarConta, criarImovelPronto, entrar, novaSenha, novoSufixo } from "../fixtures/laboratorio";
import { barraDoPapel, esperarInicioDoPapel, trocarPapelPeloMenu } from "../fixtures/menu-unico";

// Regressão dos merges #1472–#1479 (Pista C, 29/10): a suíte completa estoura o tempo antes de chegar aqui; roda no portão do PR.
/*
  T603 — E190 (fila da vigia 29/10): a troca de papel acontece num clique só, nos DOIS sentidos, a partir da home
  (/dashboard) — o QA viu o 1º clique só recarregar a home do morador. Dois formatos de conta: dono com anúncio ativo e
  cadastro de morador com um rascunho (o formato da conta do QA). Cada troca é UM clique no "Usar este" da Conta (E1427:
  aberta pelo menu único), e o
  papel novo se mantém (a leitura do perfil e a guarda não desfazem a troca).
*/
const SAIDA = "tests/laboratorio/saida";
const senha = novaSenha();
const sufixo = novoSufixo();
const contas = {
  dono: { email: `dono.t603.${sufixo}@lab.vivanomads.test`, nome: "Rui Troca", role: "owner" as const },
  morador: { email: `mor.t603.${sufixo}@lab.vivanomads.test`, nome: "Lia Troca", role: "tenant" as const },
};
const ids: Record<string, string> = {};

type Papel = "morador" | "dono";
const NO_DOM: Record<Papel, string> = { morador: "morador", dono: "proprietario" };

/**
 * Asserção alterada (E1427, menu único, 11/12): o topo de abas do computador e o menu do avatar saíram. O papel visível é
 * o da barra de baixo (data-papel, no DOM em todas as larguras); a troca é pelo menu (≡ → Conta → Como você usa a Viva).
 */
async function esperarPapel(p: Page, papel: Papel) {
  // ASSERÇÃO ALTERADA (E1495, Gerente 14/12 — menu único SEM troca de modo): o papel em uso vê-se no Início que abre; as
  // abas de trabalho são as da CONTA e ficam as do proprietário nos dois formatos (as duas contas têm imóvel: anúncio ou
  // rascunho). Antes: a barra de baixo levava o papel em uso (data-papel "morador" ou "proprietario").
  await esperarInicioDoPapel(p, NO_DOM[papel] as "morador" | "proprietario");
  await expect(barraDoPapel(p)).toHaveAttribute("data-papel", "proprietario", { timeout: 30_000 });
  // Continua no papel novo (a leitura do perfil e a guarda chegam depois do recarregamento).
  await p.waitForTimeout(2_500);
  await esperarInicioDoPapel(p, NO_DOM[papel] as "morador" | "proprietario");
  await expect(barraDoPapel(p)).toHaveAttribute("data-papel", "proprietario");
}

/** UM clique no "Usar este" da Conta (aberta pelo menu). */
async function trocarUmClique(p: Page, para: Papel) {
  await trocarPapelPeloMenu(p, NO_DOM[para] as "morador" | "proprietario");
}

test.describe("T603 — E190: troca de papel num clique, nos dois sentidos", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório.");
  test.describe.configure({ mode: "serial", timeout: 150_000 });

  test.beforeAll(async () => {
    ids.dono = await criarConta(contas.dono, senha);
    ids.morador = await criarConta(contas.morador, senha);
    await criarImovelPronto(ids.dono, `Troca dono t603 ${sufixo}`, { ativo: true });
    await criarImovelPronto(ids.morador, `Troca rascunho t603 ${sufixo}`, { ativo: false });
  });
  test.afterAll(async () => {
    await apagarContas([ids.dono, ids.morador]);
  });

  for (const conta of ["dono", "morador"] as const) {
    for (const largura of [1280, 390] as const) {
      test(`${largura} px — ${conta === "dono" ? "dono com anúncio" : "morador com rascunho"}: home do morador → proprietário → morador, um clique cada`, async ({ browser }) => {
        await adm().from("profiles").update({ preferred_mode: "tenant", papel_ativo: "morador" }).eq("id", ids[conta]);
        const p = await entrar(browser, contas[conta].email, senha);
        await p.setViewportSize({ width: largura, height: largura === 390 ? 844 : 900 });
        await p.goto("/dashboard", { waitUntil: "domcontentloaded" });
        await esperarPapel(p, "morador");

        await trocarUmClique(p, "dono");
        await esperarPapel(p, "dono");
        await p.screenshot({ path: `${SAIDA}/t603-${conta}-proprietario-${largura}.png` });
        expect((await adm().from("profiles").select("papel_ativo").eq("id", ids[conta]).single()).data?.papel_ativo).toBe("proprietario");

        await trocarUmClique(p, "morador");
        await esperarPapel(p, "morador");
        await p.screenshot({ path: `${SAIDA}/t603-${conta}-morador-${largura}.png` });
        expect((await adm().from("profiles").select("papel_ativo").eq("id", ids[conta]).single()).data?.papel_ativo).toBe("morador");
        await p.context().close();
      });
    }
  }
});
