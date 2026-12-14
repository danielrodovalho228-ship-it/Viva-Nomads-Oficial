import { test, expect, type Browser, type Page } from "@playwright/test";
import { NO_LABORATORIO, adm, apagarContas, criarConta, criarImovelPronto, entrar, novaSenha, novoSufixo } from "../fixtures/laboratorio";

/**
 * T2466 — Menu, telas 2 e 3 (mockup menu-destinos-celular, aprovado a 12/12/2026): os Pedidos de moradia do proprietário.
 *  1. O mural: o filtro "Combinam comigo / Todos" com as contagens; cada cartão tem "Ver o pedido".
 *  2. O detalhe: a cidade com o estado, o período, o orçamento, os motivos partilhados, a casa que combina, o contacto só
 *     dentro da Viva e "Convidar para conversar", que abre a oferta de sempre com a casa escolhida.
 *  3. Um pedido que não é do mural deste dono abre 404.
 */
const senha = novaSenha();
const sufixo = novoSufixo();
const dono = { email: `dono.menu.${sufixo}@lab.vivanomads.test`, nome: "Paulo Menu", role: "owner" as const };
const inq = { email: `inq.menu.${sufixo}@lab.vivanomads.test`, nome: "Marina Menu", role: "tenant" as const };
const ids: { dono?: string; inq?: string; imovel?: string; pedido?: string } = {};
const ENTRADA = new Date(Date.now() + 30 * 86_400_000).toISOString().slice(0, 10);

test.describe("T2466 — Menu: os Pedidos de moradia do proprietário", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório.");
  test.describe.configure({ mode: "serial", timeout: 180_000 });
  let proprietario: Page;

  test.beforeAll(async ({ browser }: { browser: Browser }) => {
    await adm().from("chaves_plataforma").upsert({ chave: "SMS_ATIVO", ligada: false, ligada_em: null });
    ids.dono = await criarConta(dono, senha);
    ids.inq = await criarConta(inq, senha);
    ids.imovel = await criarImovelPronto(ids.dono, `Casa Menu T2466 ${sufixo}`, { ativo: true, preco: 3200 });
    const { data, error } = await adm()
      .from("pedidos_moradia")
      .insert({ inquilino_id: ids.inq, cidade: "Uberlândia", uf: "MG", data_inicio: ENTRADA, prazo_meses: 3, orcamento_mensal: 3800, qtd_ocupantes: 2, motivos: ["trabalho_remoto"], motivos_partilhados: true, motivo: "trabalho_remoto" })
      .select("id")
      .single();
    if (error) throw error;
    ids.pedido = data.id as string;
    proprietario = await entrar(browser, dono.email, senha);
  });

  test.afterAll(async () => {
    if (ids.inq) await adm().from("pedidos_moradia").delete().eq("inquilino_id", ids.inq);
    await apagarContas([ids.dono, ids.inq]);
  });

  test("1. o mural: o filtro com as contagens e a porta do detalhe", async () => {
    const p = proprietario;
    await p.goto("/dashboard/pedidos-cidade", { waitUntil: "domcontentloaded" });
    await expect(p.getByTestId("filtro-todos")).toHaveAttribute("aria-pressed", "true", { timeout: 30_000 });
    await expect(p.getByTestId("filtro-combinam")).toContainText("Combinam comigo");
    const cartao = p.locator(`[data-testid="pedido-dono-cartao"][data-pedido="${ids.pedido}"]`);
    await expect(cartao).toBeVisible();
    await cartao.getByTestId("pedido-dono-abrir").click();
    await expect(p).toHaveURL(new RegExp(`/dashboard/pedidos-cidade/${ids.pedido}$`));
  });

  test("2. o detalhe: o que procura, sem contactos, e o convite à oferta de sempre", async () => {
    const p = proprietario;
    await p.goto(`/dashboard/pedidos-cidade/${ids.pedido}`, { waitUntil: "domcontentloaded" });
    const d = p.getByTestId("pedido-dono-detalhe");
    await expect(d).toBeVisible({ timeout: 30_000 });
    await expect(d.locator('[data-rotulo="Onde"]')).toContainText("Uberlândia · MG");
    await expect(d.locator('[data-rotulo="Quanto tempo"]')).toContainText("3 meses");
    await expect(d.locator('[data-rotulo="Orçamento por mês, tudo incluído"]')).toContainText("até R$ 3.800");
    await expect(d.locator('[data-rotulo="Motivos partilhados"]')).toContainText("Trabalho remoto");
    await expect(p.getByTestId("pedido-dono-detalhe-contacto")).toContainText("Contacto só dentro da Viva");
    await expect(d).not.toContainText(inq.email);
    await p.getByTestId("pedido-dono-convidar").click();
    await expect(p).toHaveURL(new RegExp(`/dashboard/pedidos-cidade\\?pedido=${ids.pedido}`));
    await expect(p.getByTestId("oferta-form")).toBeVisible({ timeout: 30_000 });
  });

  test("3. um pedido fora do mural deste dono é 404", async () => {
    const r = await proprietario.goto("/dashboard/pedidos-cidade/00000000-0000-4000-8000-000000000000", { waitUntil: "domcontentloaded" });
    expect(r?.status()).toBe(404);
  });
});
