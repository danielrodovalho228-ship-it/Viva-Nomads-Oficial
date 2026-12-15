import { test, expect, type Page } from "@playwright/test";
import { NO_LABORATORIO, adm, apagarContas, criarConta, entrar, novaSenha, novoSufixo } from "../fixtures/laboratorio";

/*
  T2503 — menu, tela 13 (mockup menu-destinos-celular.html, ramo mockups, aprovado pelo Daniel): Conta › Dados fiscais.
  Uma pessoa física com o CPF gravado vê o tipo, o CPF só com o miolo (nunca inteiro), o endereço do recibo (o do imóvel)
  e o cartão do recibo; o botão leva ao formulário do documento em Meus dados. Uma conta sem documento vê "Por informar"
  com o caminho para preencher. A 390 e a 1280 px, sem estouro horizontal. Unitários:
  src/lib/conta/tela-dados-fiscais.test.ts.
*/
const senha = novaSenha();
const sufixo = novoSufixo();
const comCpf = { email: `fiscal.t2503.${sufixo}@lab.vivanomads.test`, nome: "Paulo Mendes", role: "owner" as const };
const semCpf = { email: `semdoc.t2503.${sufixo}@lab.vivanomads.test`, nome: "Ana Ribeiro", role: "tenant" as const };
const ids: { comCpf?: string; semCpf?: string } = {};
const CAPTURAS = process.env.CAPTURAS_MENU;

/** Um CPF válido e único por corrida (o cpf é único em profiles). */
function cpfDaCorrida(): string {
  const base = Array.from({ length: 9 }, () => Math.floor(Math.random() * 10));
  if (new Set(base).size === 1) base[0] = (base[0] + 1) % 10;
  const dv = (ns: number[]) => {
    const r = (ns.reduce((s, n, i) => s + n * (ns.length + 1 - i), 0) * 10) % 11;
    return r === 10 ? 0 : r;
  };
  const d1 = dv(base);
  return [...base, d1, dv([...base, d1])].join("");
}
const cpf = cpfDaCorrida();

async function semEstouro(p: Page) {
  expect(await p.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1);
}

test.describe("T2503 — menu tela 13: Dados fiscais", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório.");
  test.describe.configure({ mode: "serial", timeout: 180_000 });

  test.beforeAll(async () => {
    ids.comCpf = await criarConta(comCpf, senha);
    ids.semCpf = await criarConta(semCpf, senha);
    const { error } = await adm().from("profiles").update({ person_type: "pf", cpf }).eq("id", ids.comCpf);
    if (error) throw error;
    const { error: e2 } = await adm().from("profiles").update({ person_type: null, cpf: null, cnpj: null }).eq("id", ids.semCpf);
    if (e2) throw e2;
  });
  test.afterAll(async () => {
    await apagarContas([ids.comCpf, ids.semCpf]);
  });

  for (const largura of [390, 1280] as const) {
    test(`${largura} px — pessoa física: o tipo, o CPF mascarado, o endereço do recibo e o caminho para editar`, async ({ browser }) => {
      const p = await entrar(browser, comCpf.email, senha);
      await p.setViewportSize({ width: largura, height: largura === 390 ? 844 : 900 });
      await p.goto("/dashboard/conta/dados-fiscais");
      await expect(p.getByRole("heading", { level: 1, name: "Dados fiscais" }).filter({ visible: true })).toBeVisible({ timeout: 20_000 });
      // CD-1 (Pista 4): a cabeça do mockup — "← Conta" e o título de 21 px, sem subtítulo à vista.
      await expect(p.getByTestId("conta-voltar-menu").filter({ visible: true })).toHaveText(/Conta/);
      await expect(p.getByRole("heading", { level: 1, name: "Dados fiscais" }).filter({ visible: true })).toHaveCSS("font-size", "21px");
      await expect(p.getByText("Os dados que saem no recibo", { exact: false })).toHaveClass(/\bsr-only\b/);
      await expect(p.getByTestId("dados-fiscais-tipo-valor")).toHaveText("Pessoa física");
      // CD-7: a conta de dono (role owner) lê a apoio do dono.
      await expect(p.getByTestId("dados-fiscais-tipo")).toContainText("como você recebe os aluguéis");
      await expect(p.getByTestId("dados-fiscais-documento")).toContainText("CPF");
      await expect(p.getByTestId("dados-fiscais-documento-valor")).toHaveText(`***.${cpf.slice(3, 6)}.${cpf.slice(6, 9)}-**`);
      await expect(p.getByTestId("dados-fiscais-endereco")).toContainText("o do imóvel alugado, em cada recibo");
      await expect(p.getByTestId("dados-fiscais-recibo")).toContainText("A cada pagamento confirmado");
      expect(await p.locator("body").innerText()).not.toContain(cpf);
      await semEstouro(p);
      if (CAPTURAS) await p.screenshot({ path: `${CAPTURAS}/tela-13-${largura}.png`, fullPage: true, animations: "disabled" });
      await p.getByTestId("dados-fiscais-editar").click();
      await expect(p).toHaveURL(/\/dashboard\/conta\/dados#documento$/);
      await p.context().close();
    });
  }

  test("390 px — sem documento: 'Por informar' com o caminho para preencher", async ({ browser }) => {
    const p = await entrar(browser, semCpf.email, senha);
    await p.setViewportSize({ width: 390, height: 844 });
    await p.goto("/dashboard/conta/dados-fiscais");
    await expect(p.getByRole("heading", { level: 1, name: "Dados fiscais" }).filter({ visible: true })).toBeVisible({ timeout: 20_000 });
    await expect(p.getByTestId("dados-fiscais-tipo")).toHaveAttribute("data-tom", "atencao");
    // CD-7: a conta de morador (role tenant) lê a apoio do morador, nunca a do dono.
    await expect(p.getByTestId("dados-fiscais-tipo")).toContainText("como você aparece no recibo como quem paga");
    await expect(p.getByTestId("dados-fiscais-tipo")).not.toContainText("recebe os aluguéis");
    await expect(p.getByTestId("dados-fiscais-documento-valor")).toHaveText("Por informar ›");
    await expect(p.getByTestId("dados-fiscais-documento-valor")).toHaveAttribute("href", "/dashboard/conta/dados#documento");
    await semEstouro(p);
    await p.context().close();
  });

  // CD-7: a apoio segue o modo da sessão (o mesmo da casca), não só a conta: o dono que passa a usar a conta como
  // morador lê a apoio do morador; de volta a dono, a do dono.
  for (const largura of [390, 1280] as const) {
    test(`${largura} px — CD-7: a apoio do Tipo segue o modo (dono recebe, morador paga)`, async ({ browser }) => {
      const p = await entrar(browser, comCpf.email, senha);
      await p.setViewportSize({ width: largura, height: largura === 390 ? 844 : 900 });
      try {
        const { error } = await adm().from("profiles").update({ preferred_mode: "tenant", papel_ativo: "morador" }).eq("id", ids.comCpf);
        if (error) throw error;
        await p.goto("/dashboard/conta/dados-fiscais");
        const tipo = p.getByTestId("dados-fiscais-tipo");
        await expect(tipo).toContainText("como você aparece no recibo como quem paga", { timeout: 20_000 });
        await expect(tipo).not.toContainText("recebe os aluguéis");
        await expect(p.getByTestId("dados-fiscais-tipo-valor")).toHaveText("Pessoa física");
        await semEstouro(p);
        const { error: e2 } = await adm().from("profiles").update({ preferred_mode: "owner", papel_ativo: "proprietario" }).eq("id", ids.comCpf);
        if (e2) throw e2;
        await p.goto("/dashboard/conta/dados-fiscais");
        await expect(tipo).toContainText("como você recebe os aluguéis", { timeout: 20_000 });
        await expect(tipo).not.toContainText("quem paga");
      } finally {
        await adm().from("profiles").update({ preferred_mode: null, papel_ativo: null }).eq("id", ids.comCpf);
        await p.context().close();
      }
    });
  }
});
