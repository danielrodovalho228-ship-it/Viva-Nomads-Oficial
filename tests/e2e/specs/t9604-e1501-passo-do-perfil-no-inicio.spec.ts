import { test, expect, type Page } from "@playwright/test";
import { NO_LABORATORIO, adm, apagarContas, criarConta, criarImovelPronto, entrar, novaSenha, novoSufixo } from "../fixtures/laboratorio";

/*
  T9604 — E1501 (classe C do Início, decisão do coordenador de 15/12): os passos do perfil vivem no Perfil, e o Início tem
  um só cartão de próximo passo. Quando o passo mais urgente É um passo do perfil que trava uma porta real — aqui, o
  telefone por verificar a travar o pedido de moradia, com a chave SMS_ATIVO ligada —, é esse que o cartão mostra, com o
  link para o passo no Perfil (/dashboard/conta/dados#celular), à frente das ofertas sem prazo. Com a chave desligada,
  a porta abre e a decisão some (o cartão lê a mesma fonte da porta).
*/
const senha = novaSenha();
const sufixo = novoSufixo();
const morador = { email: `mor.t9604.${sufixo}@lab.vivanomads.test`, nome: "Nina Passo Porta", role: "tenant" as const };
const dono = { email: `don.t9604.${sufixo}@lab.vivanomads.test`, nome: "Davi Passo Porta", role: "owner" as const };
const ids: Record<string, string | undefined> = {};
const dia = (n: number) => new Date(Date.now() - 3 * 3_600_000 + n * 86_400_000).toISOString().slice(0, 10);

async function chaveSms(ligada: boolean) {
  await adm().from("chaves_plataforma").upsert({ chave: "SMS_ATIVO", ligada, ligada_em: ligada ? new Date().toISOString() : null });
}

async function inicioCom(p: Page, largura: number, estado: (p: Page) => Promise<void>) {
  await p.setViewportSize({ width: largura, height: largura === 390 ? 844 : 800 });
  await expect(async () => {
    await p.goto("/dashboard", { waitUntil: "domcontentloaded" });
    await expect(p.getByTestId("inicio-secao-carregando")).toHaveCount(0, { timeout: 45_000 });
    await estado(p);
  }).toPass({ timeout: 150_000 });
}

test.describe("T9604 — E1501: o passo do perfil que trava o pedido é o próximo passo do Início", () => {
  test.describe.configure({ mode: "serial", timeout: 240_000 });
  test.skip(!NO_LABORATORIO, "Só no laboratório (banco local + chave de serviço).");

  let pagina: Page;

  test.beforeAll(async ({ browser }) => {
    ids.morador = await criarConta(morador, senha);
    ids.dono = await criarConta(dono, senha);
    ids.imovel = await criarImovelPronto(ids.dono, `Studio Passo T9604 ${sufixo}`, { ativo: true, preco: 3200 });
    // O pedido no ar, publicado ANTES de a chave ligar (fica na graça dos 7 dias), e uma oferta recebida sem prazo.
    const { data, error } = await adm()
      .from("pedidos_moradia")
      .insert({ inquilino_id: ids.morador, cidade: "Uberlândia", uf: "MG", data_inicio: dia(20), prazo_meses: 3, orcamento_mensal: 3500, qtd_ocupantes: 1, motivo: "trabalho_remoto", motivos: ["trabalho_remoto"], motivos_partilhados: true, criado_em: new Date(Date.now() - 3_600_000).toISOString(), expira_em: new Date(Date.now() + 30 * 86_400_000).toISOString() })
      .select("id")
      .single();
    if (error) throw error;
    ids.pedido = data!.id as string;
    await adm().from("respostas_pedido").insert({ pedido_id: ids.pedido, proprietario_id: ids.dono, imovel_id: ids.imovel, mensagem: "Tenho um imóvel.", status: "enviada" });
    await chaveSms(true);
    pagina = await entrar(browser, morador.email, senha);
  });

  test.afterAll(async () => {
    await chaveSms(false);
    if (ids.morador) await adm().from("pedidos_moradia").delete().eq("inquilino_id", ids.morador);
    await apagarContas([ids.morador, ids.dono]);
  });

  for (const largura of [390, 1280]) {
    test(`telefone por verificar com a chave ligada: o cartão abre no passo do Perfil, a ${largura}`, async () => {
      await inicioCom(pagina, largura, async (p) => {
        await expect(p.getByTestId("inicio-cartao-decisao").locator('[data-testid="decisao"][data-tipo="perfil"]')).toHaveCount(1, { timeout: 5_000 });
      });
      const cartao = pagina.getByTestId("inicio-cartao-decisao");
      const primeira = cartao.locator('[data-testid="decisao"]').first();
      await expect(primeira).toHaveAttribute("data-tipo", "perfil");
      await expect(primeira).toHaveAttribute("data-urgente", "1");
      await expect(primeira).toHaveAttribute("href", "/dashboard/conta/dados#celular");
      await expect(primeira).toContainText("Falta confirmar seu telefone.");
      await expect(primeira).toContainText(/Até /);
      // Os passos continuam a viver no Perfil: o Início não ganha a peça dos passos.
      await expect(pagina.getByTestId("degraus-perfil")).toHaveCount(0);
    });
  }

  test("o link leva ao passo no Perfil (Meus dados, o celular)", async () => {
    await pagina.setViewportSize({ width: 390, height: 844 });
    await pagina.getByTestId("inicio-cartao-decisao").locator('[data-testid="decisao"][data-tipo="perfil"]').click();
    await expect(pagina).toHaveURL(/\/dashboard\/conta\/dados#celular$/);
  });

  test("com a chave desligada a porta abre e o passo sai do cartão (a mesma fonte)", async () => {
    await chaveSms(false);
    await inicioCom(pagina, 1280, async (p) => {
      await expect(p.getByTestId("lista-decisoes").getByText("para o seu pedido de moradia")).toHaveCount(1, { timeout: 5_000 });
      await expect(p.locator('[data-testid="decisao"][data-tipo="perfil"]')).toHaveCount(0, { timeout: 5_000 });
    });
  });
});
