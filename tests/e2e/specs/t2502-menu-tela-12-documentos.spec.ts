import { test, expect, type Page } from "@playwright/test";
import { NO_LABORATORIO, adm, apagarContas, criarConta, criarImovelPronto, entrar, novaSenha, novoSufixo } from "../fixtures/laboratorio";

/*
  T2502 — menu, tela 12 (mockup menu-destinos-celular.html, ramo mockups, aprovado pelo Daniel): Conta › Documentos e
  verificação. Uma conta com três casas: uma com o documento aprovado (Em dia), uma na fila da equipe (Em análise) e um
  rascunho sem documento (Falta enviar). A tela mostra a identidade e as três linhas, o botão leva ao Passo 10 do
  rascunho que falta, e a folha do menu da Conta chega aqui. A 390 e a 1280 px, sem estouro horizontal.
  Unitários: src/lib/conta/documentos-e-verificacao.test.ts.
*/
const senha = novaSenha();
const sufixo = novoSufixo();
const conta = { email: `dono.t2502.${sufixo}@lab.vivanomads.test`, nome: "Paulo Mendes", role: "owner" as const };
const ids: Record<string, string> = {};
const CAPTURAS = process.env.CAPTURAS_MENU;

async function semEstouro(p: Page) {
  expect(await p.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1);
}

test.describe("T2502 — menu tela 12: Documentos", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório.");
  test.describe.configure({ mode: "serial", timeout: 180_000 });

  test.beforeAll(async () => {
    ids.conta = await criarConta(conta, senha);
    ids.emDia = await criarImovelPronto(ids.conta, `Casa do Tibery ${sufixo}`);
    ids.analise = await criarImovelPronto(ids.conta, `Apto do Centro ${sufixo}`, { documentoPendente: conta.nome });
    const { data, error } = await adm()
      .from("properties")
      .insert({ owner_id: ids.conta, title: `Casa de Santa Mônica ${sufixo}`, property_type: "Casa", city: "Uberlândia", state: "MG", monthly_price: 2900, status: "draft" })
      .select("id")
      .single();
    if (error) throw error;
    ids.falta = data.id as string;
  });
  test.afterAll(async () => {
    await apagarContas([ids.conta]);
  });

  for (const largura of [390, 1280] as const) {
    test(`${largura} px — a identidade e cada casa com o estado; o botão leva ao documento que falta`, async ({ browser }) => {
      const p = await entrar(browser, conta.email, senha);
      await p.setViewportSize({ width: largura, height: largura === 390 ? 844 : 900 });
      await p.goto("/dashboard/conta/documentos-e-verificacao");
      await expect(p.getByRole("heading", { level: 1, name: "Documentos" })).toBeVisible({ timeout: 20_000 }); // asserção alterada (§34, PR de textos, 17/12)
      // Asserção alterada (§34, PR de textos, 17/12): a linha da identidade fica escondida até haver fornecedor contratado
      // (chave NEXT_PUBLIC_IDENTIDADE_FORNECEDOR_CONTRATADO, desligada na prévia).
      await expect(p.getByTestId("documentos-identidade")).toHaveCount(0);
      await expect(p.getByText("Envie e acompanhe os seus documentos e os do imóvel. O que a Viva confere vira selo no seu perfil.")).toBeVisible();
      const casa = (t: string) => p.getByTestId("documentos-casa").filter({ hasText: t });
      await expect(casa(`Casa do Tibery ${sufixo}`).getByTestId("documentos-casa-estado")).toHaveText("Em dia");
      await expect(casa(`Apto do Centro ${sufixo}`).getByTestId("documentos-casa-estado")).toHaveText("Em análise");
      await expect(casa(`Casa de Santa Mônica ${sufixo}`).getByTestId("documentos-casa-estado")).toHaveText("Falta enviar");
      // CD-6 (Pista 4): a .pill do mockup — sem ícone, 11,5 px, borda de 1,5 px (contínua na ok, tracejada na de atenção).
      const ok = casa(`Casa do Tibery ${sufixo}`).getByTestId("documentos-casa-estado");
      await expect(ok.locator("svg")).toHaveCount(0);
      await expect(ok).toHaveCSS("font-size", "11.5px");
      // A borda de 1,5 px do mockup vai na classe. Asserção alterada (lab-critico de 01734a227): o Chromium arredonda a
      // largura calculada da borda para 1px (a própria .pill do mockup também dá 1px), por isso não se compara 1.5px.
      await expect(ok).toHaveClass(/(^|\s)border-\[1\.5px\](\s|$)/);
      expect(await ok.evaluate((e) => parseFloat(getComputedStyle(e).borderTopWidth))).toBeGreaterThanOrEqual(1);
      await expect(ok).toHaveCSS("border-top-style", "solid");
      await expect(ok).toHaveCSS("background-color", "rgb(238, 250, 241)");
      const falta = casa(`Casa de Santa Mônica ${sufixo}`).getByTestId("documentos-casa-estado");
      await expect(falta.locator("svg")).toHaveCount(0);
      await expect(falta).toHaveCSS("border-top-style", "dashed");
      await expect(falta).toHaveCSS("background-color", "rgb(253, 246, 227)");
      await expect(p.getByTestId("documentos-por-que")).toContainText("sem ele aprovado, a casa não é publicada");
      // E1492: a frase de volta para a tela 5, pelo destino do menu (a tela 5, /dashboard/verificacoes).
      // Asserção alterada (nota C do coordenador, 17/12, PROPOSTA DE TEXTO): "As minhas verificações" passa a "Minhas verificações".
      await expect(p.getByTestId("documentos-verificacoes")).toHaveText("O telefone, o e-mail e o estado de todas as suas verificações ficam em Minha moradia › Selos do perfil."); // asserção alterada (E1487: o item mora na Minha moradia; §34: "Selos do perfil")
      // Asserção alterada (o #4777 entrou na main, a1a3c326b): o destino do mapa é a tela 5, /dashboard/verificacoes.
      await expect(p.getByTestId("documentos-verificacoes")).toHaveAttribute("href", "/dashboard/verificacoes");
      await expect(p.getByTestId("documentos-enviar")).toHaveAttribute("href", `/dashboard/imoveis/novo?draft=${ids.falta}&etapa=9`);
      // Curas da Pista 4 (TD-1, TD-4, TD-5, TD-6): a cabeça do mockup, o nome da linha do mockup, a casa sem o link que
      // repetia o botão e sem a linha de fechamento.
      await expect(p.getByTestId("conta-voltar-menu")).toHaveText("← Conta");
      await expect(casa(`Casa do Tibery ${sufixo}`)).toContainText(`Documento da casa do Tibery ${sufixo}`);
      await expect(casa(`Casa de Santa Mônica ${sufixo}`)).toContainText(`Documento da casa de Santa Mônica ${sufixo}`);
      await expect(p.getByTestId("documentos-casa-resolver")).toHaveCount(0);
      await expect(p.getByTestId("conta-fechamento")).toHaveCount(0);
      await semEstouro(p);
      if (CAPTURAS) await p.screenshot({ path: `${CAPTURAS}/tela-12-${largura}.png`, fullPage: true, animations: "disabled" });
      await p.context().close();
    });
  }
});
