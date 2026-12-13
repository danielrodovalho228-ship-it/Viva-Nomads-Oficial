import { test, expect } from "@playwright/test";
import { NO_LABORATORIO, adm, apagarContas, criarConta, entrar, novaSenha, novoSufixo } from "../fixtures/laboratorio";
import { jpegComGps } from "../fixtures/exif";

/*
  T2469 — Minha conta F4, os pets (E1464; mockup minha-conta, telas 16 e 17). Uma moradora NOVA:
   1. sem pets: o texto da área vazia; cadastra o Thor com 6 kg → "Cão · porte pequeno · 6 kg", e as vacinas aparecem
      como declaração ("segundo a ficha"), nunca como "em dia";
   2. envia a carteira: "Carteira enviada · Validade não informada"; informa a validade daqui a ~1 ano → "Vacinação em
      dia · Carteira válida até …", e o banco guarda peso e validade;
   3. validade daqui a 10 dias → ainda em dia, com o aviso para atualizar a foto; tirar a carteira limpa a validade.
*/
const senha = novaSenha();
const sufixo = novoSufixo();
const morador = { email: `mor.pets.${sufixo}@lab.vivanomads.test`, nome: "Marina Pets", role: "tenant" as const };
const ids: string[] = [];

const isoDaqui = (dias: number) => new Date(Date.now() - 3 * 3_600_000 + dias * 86_400_000).toISOString().slice(0, 10);
// O campo de data da casa (CampoData, E136) recebe o texto em dd/mm/aaaa no computador.
const br = (iso: string) => iso.split("-").reverse().join("/");

test.describe("T2469 — Minha conta F4: os pets", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório.");
  test.describe.configure({ mode: "serial", timeout: 150_000 });
  test.beforeAll(async () => {
    ids.push(await criarConta(morador, senha));
  });
  test.afterAll(async () => {
    await apagarContas(ids);
  });

  test("1. vazio, cadastro com peso e a vacina como declaração", async ({ browser }) => {
    const page = await entrar(browser, morador.email, senha);
    await page.goto("/dashboard/conta/perfil", { waitUntil: "networkidle" });
    await page.getByTestId("pets-toggle-bloco-toggle").click({ timeout: 15_000 });
    await expect(page.getByTestId("pets-vazio")).toContainText("Sem pets? Esta área fica vazia e nada muda para você.");
    const form = page.getByTestId("pets-form");
    await form.getByLabel("Nome").fill("Thor");
    await form.getByLabel("Porte").selectOption("P");
    await form.getByTestId("pets-peso").fill("6");
    await form.getByRole("button", { name: "Adicionar pet" }).click();
    await expect(page.getByTestId("pet-linha-Thor")).toContainText("Cão · porte pequeno · 6 kg", { timeout: 15_000 });
    const vac = page.getByTestId("pet-vacinacao-Thor");
    await expect(vac).toHaveAttribute("data-estado", "declarada");
    await expect(vac).toContainText("Vacinas em dia, segundo a ficha");
    await expect(page.getByTestId("pets-vazio")).toHaveCount(0);
    await page.context().close();
  });

  test("2. a carteira e a validade: só 'em dia' com a validade a valer; o banco guarda", async ({ browser }) => {
    const page = await entrar(browser, morador.email, senha);
    await page.goto("/dashboard/conta/perfil#pets", { waitUntil: "networkidle" });
    const thor = page.getByTestId("pets-lista").locator("li").filter({ hasText: "Thor" });
    await thor.getByLabel("Enviar carteira de vacina de Thor").setInputFiles({ name: "carteira.jpg", mimeType: "image/jpeg", buffer: await jpegComGps(4, 320, 240) });
    await expect(thor.getByText("Carteira de vacina enviada")).toBeVisible({ timeout: 20_000 });
    await expect(page.getByTestId("pet-vacinacao-Thor")).toHaveAttribute("data-estado", "sem_validade");
    const validade = isoDaqui(365);
    await page.getByTestId("pet-validade-Thor").fill(br(validade));
    await expect(page.getByTestId("pet-vacinacao-Thor")).toHaveAttribute("data-estado", "valida", { timeout: 15_000 });
    await expect(page.getByTestId("pet-vacinacao-Thor")).toContainText("Vacinação em dia");
    await expect(page.getByTestId("pet-vacinacao-aviso-Thor")).toHaveCount(0);
    const { data } = await adm().from("pets_inquilino").select("peso_kg, carteira_valida_ate").eq("user_id", ids[0]);
    expect(data?.map((d) => ({ peso: Number(d.peso_kg), validade: d.carteira_valida_ate }))).toEqual([{ peso: 6, validade }]);
    await page.context().close();
  });

  test("3. a validade a chegar ao fim avisa; tirar a carteira limpa a validade", async ({ browser }) => {
    const page = await entrar(browser, morador.email, senha);
    await page.goto("/dashboard/conta/perfil#pets", { waitUntil: "networkidle" });
    await page.getByTestId("pet-validade-Thor").fill(br(isoDaqui(10)));
    await expect(page.getByTestId("pet-vacinacao-Thor")).toHaveAttribute("data-estado", "a_vencer", { timeout: 15_000 });
    await expect(page.getByTestId("pet-vacinacao-aviso-Thor")).toHaveText("A validade da carteira está chegando ao fim. Atualize a foto da carteira.");
    await page.getByRole("button", { name: "Remover carteira de vacina de Thor" }).click();
    await expect(page.getByTestId("pet-vacinacao-Thor")).toHaveAttribute("data-estado", "declarada", { timeout: 15_000 });
    const { data } = await adm().from("pets_inquilino").select("carteira_vacina, carteira_valida_ate").eq("user_id", ids[0]);
    expect(data).toEqual([{ carteira_vacina: null, carteira_valida_ate: null }]);
    await page.context().close();
  });
});
