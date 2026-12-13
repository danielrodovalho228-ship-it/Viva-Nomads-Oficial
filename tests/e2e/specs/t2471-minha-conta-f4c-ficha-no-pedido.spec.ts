import { test, expect } from "@playwright/test";
import { NO_LABORATORIO, adm, apagarContas, criarConta, criarImovelPronto, entrar, novaSenha, novoSufixo } from "../fixtures/laboratorio";

/*
  T2470/T2471 — Minha conta F4c, a ficha do pet no pedido (E1464). Uma moradora NOVA publica (pelo banco) um pedido em
  Uberlândia com "Vou com pet" e o Thor da ficha da conta escolhido; um dono NOVO, com imóvel ativo na cidade, abre
  "Pedidos na cidade":
   1. o cartão do pedido tem "Ver a ficha do pet"; a ficha mostra o Thor com "Cão · porte pequeno · 6 kg" e a vacina
      como declaração (sem foto da carteira, nunca "Vacinação em dia");
   2. o mesmo pedido sem pets escolhidos não tem o botão.
  A regra de quem pode abrir (só pedido do mural do dono) está nos testes de ligação FPP-1.
*/
const senha = novaSenha();
const sufixo = novoSufixo();
const morador = { email: `mor.fichaped.${sufixo}@lab.vivanomads.test`, nome: "Marina Ficha", role: "tenant" as const };
const dono = { email: `dono.fichaped.${sufixo}@lab.vivanomads.test`, nome: "Paulo Dono", role: "owner" as const };
const ids: { morador?: string; dono?: string; pedido?: string; pet?: string } = {};

test.describe("T2471 — Minha conta F4c: a ficha do pet no pedido", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório.");
  test.describe.configure({ mode: "serial", timeout: 150_000 });
  test.beforeAll(async () => {
    ids.morador = await criarConta(morador, senha);
    ids.dono = await criarConta(dono, senha);
    await criarImovelPronto(ids.dono, `Studio da ficha ${sufixo}`, { ativo: true });
    const { data: pet, error: e1 } = await adm()
      .from("pets_inquilino")
      .insert({ user_id: ids.morador, nome: "Thor", especie: "cao", porte: "P", idade_anos: 3, castrado: true, vacinas_em_dia: true, peso_kg: 6 })
      .select("id")
      .single();
    if (e1) throw e1;
    ids.pet = (pet as { id: string }).id;
    const { data: ped, error: e2 } = await adm()
      .from("pedidos_moradia")
      .insert({
        inquilino_id: ids.morador, cidade: "Uberlândia", uf: "MG", data_inicio: "2027-03-01", prazo_meses: 3, orcamento_mensal: 4000,
        qtd_ocupantes: 1, motivo: "trabalho_remoto", pets: true, porte_pet: "pequeno", pets_ids: [ids.pet],
      })
      .select("id")
      .single();
    if (e2) throw e2;
    ids.pedido = (ped as { id: string }).id;
  });
  test.afterAll(async () => {
    if (ids.morador) await adm().from("pedidos_moradia").delete().eq("inquilino_id", ids.morador);
    await apagarContas([ids.morador, ids.dono]);
  });

  test("1. o dono abre a ficha do Thor dentro do pedido", async ({ browser }) => {
    const page = await entrar(browser, dono.email, senha);
    await page.goto("/dashboard/pedidos-cidade", { waitUntil: "domcontentloaded" });
    const cartao = page.locator(`[data-testid="pedido-dono-cartao"][data-pedido="${ids.pedido}"]`);
    await expect(cartao).toBeVisible({ timeout: 30_000 });
    await cartao.getByTestId("ver-ficha-pet-pedido").click();
    await expect(cartao.getByTestId("ver-ficha-pet-pedido")).toHaveText(/Fechar a ficha do pet/);
    const item = cartao.getByTestId("ficha-pet-pedido-item");
    await expect(item).toHaveCount(1, { timeout: 20_000 });
    await expect(item).toContainText("Thor");
    await expect(item).toContainText("Cão · porte pequeno · 6 kg");
    await expect(cartao.getByTestId("ficha-pet-pedido-vacinacao")).toHaveAttribute("data-estado", "declarada");
    await expect(cartao.getByTestId("ficha-pet-pedido-vacinacao")).not.toContainText("Vacinação em dia");
    await page.context().close();
  });

  test("2. sem pets escolhidos, nenhum botão de ficha", async ({ browser }) => {
    await adm().from("pedidos_moradia").update({ pets_ids: [] }).eq("id", ids.pedido!);
    const page = await entrar(browser, dono.email, senha);
    await page.goto("/dashboard/pedidos-cidade", { waitUntil: "domcontentloaded" });
    const cartao = page.locator(`[data-testid="pedido-dono-cartao"][data-pedido="${ids.pedido}"]`);
    await expect(cartao).toBeVisible({ timeout: 30_000 });
    await expect(cartao.getByTestId("ficha-pet-pedido")).toHaveCount(0);
    await page.context().close();
  });
});
