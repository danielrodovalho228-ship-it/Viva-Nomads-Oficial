import { test, expect, type Page } from "@playwright/test";
import { NO_LABORATORIO, adm, apagarContas, criarConta, criarImovelPronto, entrar, novaSenha, novoSufixo } from "../fixtures/laboratorio";

/*
  T2347 — E1360 (ORDEM-DUET-2172, CLASSE A) @E1360 — sem @ao-vivo-seguro: precisa de sessão e do laboratório.
  O botão "Usar dados do meu imóvel" do Simulador (/dashboard/simulador) não fazia nada na conta proprietario2, que tem
  um anúncio activo. Causa reproduzida aqui (caso "causa"): o clique lia o anúncio MAIS NOVO de qualquer status; um
  rascunho mais novo tem valor mensal 0 e nada vinha — sem mensagem. O "controle" (só o anúncio activo) mostra que, sem o
  rascunho mais novo, a main preenchia.
  Comportamento certo: 1 anúncio com valor mensal preenche (marcado "do seu anúncio", editável, conta recalcula); vários
  perguntam qual pelo título; nenhum mostra a frase; a falha da leitura mostra a frase e uma linha de diagnóstico.
*/
const senha = novaSenha();
const sufixo = novoSufixo();
const contas = {
  controle: { email: `dono.t2347c.${sufixo}@lab.vivanomads.test`, nome: "Dora Controle", role: "owner" as const },
  causa: { email: `dono.t2347a.${sufixo}@lab.vivanomads.test`, nome: "Dalva Causa", role: "owner" as const },
  varios: { email: `dono.t2347b.${sufixo}@lab.vivanomads.test`, nome: "Dario Varios", role: "owner" as const },
  nenhum: { email: `dono.t2347n.${sufixo}@lab.vivanomads.test`, nome: "Dina Nenhum", role: "owner" as const },
};
const ids: Record<string, string> = {};

async function anuncio(dono: string, titulo: string, o: { preco: number; condo?: number; contas?: number; ativo: boolean }) {
  const id = await criarImovelPronto(dono, titulo, { ativo: o.ativo, preco: o.preco });
  const { error } = await adm().from("properties").update({ condo_fee: o.condo ?? 0, utilities_estimate: o.contas ?? 0, utilities_mode: "fixed" }).eq("id", id);
  if (error) throw error;
  return id;
}

async function abrir(browser: import("@playwright/test").Browser, email: string): Promise<Page> {
  const p = await entrar(browser, email, senha);
  await p.setViewportSize({ width: 390, height: 844 });
  await p.goto("/dashboard/simulador", { waitUntil: "domcontentloaded" });
  await expect(p.getByText("Usar dados do meu imóvel")).toBeVisible({ timeout: 30_000 });
  return p;
}

const mediaMensal = (p: Page) => p.getByText("Média mensal no bolso (sua simulação)").locator("..");

test.describe("T2347 — E1360: 'Usar dados do meu imóvel' tem sempre um resultado visível @E1360", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório (precisa de sessão e da chave de serviço).");
  test.describe.configure({ mode: "serial", timeout: 180_000 });
  test.beforeAll(async () => {
    for (const [k, c] of Object.entries(contas)) {
      ids[k] = await criarConta(c, senha);
      await adm().from("profiles").update({ preferred_mode: "owner", papel_ativo: "proprietario" }).eq("id", ids[k]);
    }
    await anuncio(ids.controle, "Studio Controle", { preco: 3200, condo: 450, contas: 280, ativo: true });
    // A causa: o anúncio activo e, DEPOIS dele, um rascunho com valor mensal 0 (o que o assistente grava sem preço).
    await anuncio(ids.causa, "Studio Ativo da Dalva", { preco: 3200, condo: 450, contas: 280, ativo: true });
    await anuncio(ids.causa, "Rascunho da Dalva", { preco: 0, ativo: false });
    await anuncio(ids.varios, "Apartamento Antigo do Dario", { preco: 2700, condo: 380, ativo: true });
    await anuncio(ids.varios, "Loft Novo do Dario", { preco: 4100, condo: 600, contas: 150, ativo: true });
    await anuncio(ids.nenhum, "Rascunho da Dina", { preco: 0, ativo: false });
  });
  test.afterAll(async () => {
    await apagarContas(Object.values(ids));
  });

  test("controle — só o anúncio activo: o clique preenche o valor mensal", async ({ browser }) => {
    const p = await abrir(browser, contas.controle.email);
    await p.getByText("Usar dados do meu imóvel").click();
    await expect(p.getByTestId("sim-valor-mensal")).toHaveValue("3.200");
    await p.context().close();
  });

  test("causa / 1 anúncio — rascunho mais novo sem preço: preenche com o activo, marcado e editável, a conta recalcula", async ({ browser }) => {
    const p = await abrir(browser, contas.causa.email);
    await p.getByTestId("sim-meses").fill("10");
    await p.getByText("Usar dados do meu imóvel").click();
    await expect(p.getByTestId("sim-valor-mensal")).toHaveValue("3.200");
    await expect(p.getByTestId("sim-condo")).toHaveValue("450");
    await expect(p.getByTestId("sim-contas")).toHaveValue("280");
    for (const campo of ["valorMensal", "condoIptu", "contas"]) {
      await expect(p.getByTestId(`marca-do-anuncio-${campo}`)).toHaveText("do seu anúncio");
    }
    await expect(p.getByTestId("sim-anuncio-aviso")).toContainText("Studio Ativo da Dalva");
    const antes = await mediaMensal(p).innerText();
    expect(antes).not.toContain("—");
    // Editável: o dono muda o valor; a marca sai desse campo, fica nos outros, e a conta muda na hora.
    await p.getByTestId("sim-valor-mensal").fill("3500");
    await expect(p.getByTestId("sim-valor-mensal")).toHaveValue("3.500");
    await expect(p.getByTestId("marca-do-anuncio-valorMensal")).toHaveCount(0);
    await expect(p.getByTestId("marca-do-anuncio-condoIptu")).toBeVisible();
    await expect(mediaMensal(p)).not.toHaveText(antes);
    await p.context().close();
  });

  test("vários anúncios — pergunta qual pelo título e preenche com o escolhido", async ({ browser }) => {
    const p = await abrir(browser, contas.varios.email);
    await p.getByText("Usar dados do meu imóvel").click();
    const escolha = p.getByTestId("sim-anuncio-escolha");
    await expect(escolha).toBeVisible();
    await expect(escolha.getByTestId("sim-anuncio-opcao")).toHaveCount(2);
    await expect(escolha).toContainText("Loft Novo do Dario");
    await expect(escolha).toContainText("Apartamento Antigo do Dario");
    // Asserção alterada (E1361, perna de desenho — Gerente 09/12/2026): a tela abre com o exemplo (R$ 4.320); até à
    // escolha, o valor é o do exemplo (antes: vazio).
    await expect(p.getByTestId("sim-valor-mensal")).toHaveValue("4.320");
    await escolha.getByRole("button", { name: /Apartamento Antigo do Dario/ }).click();
    await expect(p.getByTestId("sim-valor-mensal")).toHaveValue("2.700");
    await expect(p.getByTestId("sim-condo")).toHaveValue("380");
    await expect(p.getByTestId("sim-contas")).toHaveValue("");
    await expect(p.getByTestId("marca-do-anuncio-valorMensal")).toHaveText("do seu anúncio");
    await expect(p.getByTestId("marca-do-anuncio-contas")).toHaveCount(0);
    // E1361 (a2 — Gerente 09/12/2026): o anúncio troca só os campos dele; os outros seguem "do exemplo", e o aviso também.
    await expect(p.getByTestId("marca-do-exemplo-valorMensal")).toHaveCount(0);
    await expect(p.getByTestId("marca-do-exemplo-investimentoMobilia")).toHaveText("do exemplo");
    await expect(p.getByTestId("sim-exemplo-aviso")).toBeVisible();
    await expect(escolha).toHaveCount(0);
    await p.context().close();
  });

  test("nenhum anúncio com valor mensal — a frase, nada preenchido", async ({ browser }) => {
    const p = await abrir(browser, contas.nenhum.email);
    await p.getByText("Usar dados do meu imóvel").click();
    await expect(p.getByTestId("sim-anuncio-aviso")).toHaveText("Você ainda não tem um anúncio com valor mensal. Preencha os números abaixo.");
    // Asserção alterada (E1361, desenho): nada vem do anúncio — fica o exemplo com que a tela abre (antes: vazio).
    await expect(p.getByTestId("sim-valor-mensal")).toHaveValue("4.320");
    await expect(p.getByTestId("sim-exemplo-aviso")).toBeVisible();
    await expect(p.locator("[data-testid^=marca-do-anuncio-]")).toHaveCount(0);
    await p.context().close();
  });

  test("a leitura falha — a frase e a linha de diagnóstico; nada preenchido", async ({ browser }) => {
    const p = await abrir(browser, contas.causa.email);
    await p.route("**/api/properties/mine?exigir=1", (r) => r.fulfill({ status: 500, contentType: "application/json", body: JSON.stringify({ erro: "Não foi possível carregar os seus imóveis agora." }) }));
    await p.getByText("Usar dados do meu imóvel").click();
    await expect(p.getByTestId("sim-anuncio-aviso")).toHaveText("Não conseguimos ler o seu anúncio agora. Tente de novo ou preencha os números abaixo.");
    await expect(p.getByTestId("sim-anuncio-diagnostico")).toContainText("500");
    // Asserção alterada (E1361, desenho): nada vem do anúncio — fica o exemplo com que a tela abre (antes: vazio).
    await expect(p.getByTestId("sim-valor-mensal")).toHaveValue("4.320");
    await expect(p.getByTestId("sim-exemplo-aviso")).toBeVisible();
    await p.context().close();
  });
});
