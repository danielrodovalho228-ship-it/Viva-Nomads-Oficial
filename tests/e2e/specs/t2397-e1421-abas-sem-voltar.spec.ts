import { test, expect, type Browser, type Page } from "@playwright/test";
import { NO_LABORATORIO, adm, apagarContas, criarConta, entrar, novaSenha, novoSufixo } from "../fixtures/laboratorio";
import { faixa } from "../fixtures/menu-unico";

/*
  T2397 — E1421 (ordem 2397) @E1421 — sem @ao-vivo-seguro: precisa de sessão e do laboratório.
  Tela de aba é destino: nenhuma mostra o "← Voltar" do painel (que levava ao /dashboard, a volta em círculo) e, no app,
  o cabeçalho não tem a seta. O nome é um só: o H1 da página é o nome da aba do papel (Minha estadia, Contrato,
  Solicitações, Serviços… — mockup e1421-cabecalhos-estadia) e, no app, o cabeçalho diz o mesmo e a página não repete o
  título (o H1 fica só para o leitor de tela). Morador e proprietário, a 390, 768 e 1280 px, com a captura de cada tela.
  O unitário e1421-abas-sem-voltar-nomes-iguais.test.ts fixa a regra em todas as abas; esta spec prova na tela.
*/
const senha = novaSenha();
const sufixo = novoSufixo();
const contas = {
  morador: { email: `mor.t2397.${sufixo}@lab.vivanomads.test`, nome: "Clara Estadia", role: "tenant" as const },
  dono: { email: `dono.t2397.${sufixo}@lab.vivanomads.test`, nome: "Otávio Abas", role: "owner" as const },
};
const ids: Record<string, string> = {};

const TELAS: Record<keyof typeof contas, [string, string][]> = {
  morador: [
    ["/dashboard/locacoes", "Minha estadia"],
    ["/dashboard/contratos", "Contrato"],
    ["/dashboard/solicitacoes", "Solicitações"],
    ["/dashboard/servicos", "Serviços"],
    ["/dashboard/pedidos", "Pedidos de moradia"],
    ["/dashboard/candidaturas", "Candidaturas"],
    ["/dashboard/propostas", "Propostas"],
    ["/dashboard/visitas", "Visitas"],
    ["/dashboard/favoritos", "Favoritos"],
    ["/dashboard/buscas", "Buscas salvas"],
  ],
  dono: [
    // Asserção alterada (E1425, telas 6 e 7, decisão do Gerente de 13/12/2026): a tela 7 chama-se "Meus imóveis" (e, desde a decisão seguinte do Gerente, a aba também).
    // ASSERÇÃO ALTERADA (E1488, coordenador 14/12: a 2.ª aba do dono chama-se "Anúncios"; "Meus imóveis" só no grupo do menu)
    ["/dashboard/imoveis", "Anúncios"],
    ["/dashboard/leads", "Interessados"],
    ["/dashboard/orcamentos", "Orçamentos"],
    ["/dashboard/pedidos-cidade", "Pedidos na cidade"],
    ["/dashboard/visitas?de=dono", "Visitas"],
    ["/dashboard/contratos", "Contratos"],
    ["/dashboard/ganhos", "Ganhos"],
    ["/dashboard/garantias", "Caução"],
    // ASSERÇÃO ALTERADA (Pista 4, ronda 7: a tela 7 do mockup chama-se "Recibos e documentos"; a subaba diz o nome da tela, E1421).
    ["/dashboard/recibos", "Recibos e documentos"],
  ],
};

async function abrirTela(p: Page, rota: string, nome: string) {
  await expect(async () => {
    await p.goto(rota, { waitUntil: "domcontentloaded" });
    await expect(p.getByRole("heading", { level: 1, name: nome, exact: true })).toBeVisible({ timeout: 20_000 });
  }, `${rota}: o título "${nome}"`).toPass({ timeout: 90_000 });
  await p.waitForLoadState("networkidle", { timeout: 10_000 }).catch(() => {});
}

/** A mesma sessão, aberta como o app (o marcador "VivaNomadsApp" do user-agent liga o cabeçalho curto). */
async function comoApp(browser: Browser, p: Page): Promise<Page> {
  const estado = await p.context().storageState();
  const ctx = await browser.newContext({ storageState: estado, viewport: { width: 390, height: 844 }, userAgent: "Mozilla/5.0 (Linux; Android 14; Pixel 7) Mobile VivaNomadsApp/1.0 (expo)" });
  return ctx.newPage();
}

test.describe("T2397 — E1421: tela de aba sem voltar, um nome só @E1421", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório (precisa de sessão e da chave de serviço).");
  test.describe.configure({ mode: "serial", timeout: 420_000 });
  test.beforeAll(async () => {
    ids.morador = await criarConta(contas.morador, senha);
    ids.dono = await criarConta(contas.dono, senha);
    await adm().from("profiles").update({ preferred_mode: "tenant", papel_ativo: "morador" }).eq("id", ids.morador);
    await adm().from("profiles").update({ preferred_mode: "owner", papel_ativo: "proprietario" }).eq("id", ids.dono);
  });
  test.afterAll(async () => {
    await apagarContas(Object.values(ids));
  });

  for (const papel of ["morador", "dono"] as const) {
    for (const largura of [390, 768, 1280]) {
      test(`${papel} ${largura} px — cada tela de aba: o H1 é o nome da aba e não há "← Voltar"`, async ({ browser }, info) => {
        const p = await entrar(browser, contas[papel].email, senha);
        await p.setViewportSize({ width: largura, height: largura === 768 ? 1024 : largura === 390 ? 844 : 900 });
        for (const [rota, nome] of TELAS[papel]) {
          await abrirTela(p, rota, nome);
          await expect(p.getByTestId("voltar-painel"), `${rota}: sem o "← Voltar" do painel`).toHaveCount(0);
          await info.attach(`${papel}-${largura}-${rota.replace(/[/?=]+/g, "-")}.png`, { body: await p.screenshot({ fullPage: true }), contentType: "image/png" });
        }
        await p.context().close();
      });
    }

    test(`${papel} 390 px no app — o cabeçalho diz o nome da aba, sem a seta de voltar`, async ({ browser }, info) => {
      const site = await entrar(browser, contas[papel].email, senha);
      const p = await comoApp(browser, site);
      await site.context().close();
      for (const [rota, nome] of TELAS[papel]) {
        await abrirTela(p, rota, nome);
        await expect(p.locator("html")).toHaveAttribute("data-app", "1");
        // Cura portada (E1427, #4618): com sessão, fora do /admin, a casca troca o AppHeader (header.app-only-flex) pela faixa
        // do menu único (mu-faixa, dashboard-shell: `menuUnico ?? <AppHeader…>`), com o nome da tela no meio. O localizador
        // é o da ajuda das specs (fixtures/menu-unico); a regra da E1421 (o nome da aba, sem seta) é a mesma.
        const cabecalho = faixa(p);
        await expect(cabecalho, `${rota}: o cabeçalho do app diz "${nome}"`).toContainText(nome);
        await expect(cabecalho.getByRole("button", { name: "Voltar" }), `${rota}: sem a seta no cabeçalho`).toHaveCount(0);
        // A página abre direto no conteúdo: o H1 fica para o leitor de tela, fora da vista (mockup e1421).
        const caixa = await p.getByRole("heading", { level: 1, name: nome, exact: true }).boundingBox();
        expect(caixa && caixa.width <= 1 && caixa.height <= 1, `${rota}: o título não se repete debaixo do cabeçalho`).toBe(true);
        await expect(p.getByTestId("voltar-painel"), `${rota}: sem o "← Voltar" do painel`).toHaveCount(0);
        await info.attach(`${papel}-app-390-${rota.replace(/[/?=]+/g, "-")}.png`, { body: await p.screenshot(), contentType: "image/png" });
      }
      await p.context().close();
    });
  }
});
