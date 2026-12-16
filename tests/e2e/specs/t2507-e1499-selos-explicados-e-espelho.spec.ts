import { test, expect, type Locator, type Page } from "@playwright/test";
import { NO_LABORATORIO, adm, apagarContas, criarConta, criarImovelPronto, criarLead, entrar, novaSenha, novoSufixo } from "../fixtures/laboratorio";

/*
  T2507 — DEFEITO da prova ao vivo das 06:00 (Gerente, 16/12) sobre o #4815 fundido (E1498/E1499).
   1. Os selos apareciam ao vivo em todas as superfícies SEM a explicação: o "E-mail confirmado" e o "Vínculo
      profissional · <domínio>" saíam sem o toque. A especificação fechada: "só verificações que existem, cada uma com o
      que quer dizer". Trava: em cada superfície (espelho, página pública, os dois cartões do anúncio e a candidatura),
      nenhum selo sem o toque e cada toque abre a frase que começa pelo nome do selo.
   2. O espelho logado mostrava o estado zero honesto mas omitia a resposta e os imóveis que a página pública da mesma
      pessoa mostra. Trava: o espelho e a página pública do Teo (proprietário sem estadia concluída, o caso da prova) têm
      os mesmos fatos (data-fato), com o mesmo texto, e os mesmos selos.
  O Teo: e-mail confirmado, telefone verificado e vínculo com ufg.br, um anúncio ativo e nenhuma estadia concluída.
  A Ana (moradora, e-mail e telefone) candidata-se ao anúncio do Teo. A 390 e a 1280 px.
  Unitários: src/lib/perfil/selos-explicados.test.ts e src/lib/perfil/fatos-do-dono.test.ts.
*/
const senha = novaSenha();
const sufixo = novoSufixo();
const teo = { email: `teo.t2507.${sufixo}@lab.vivanomads.test`, nome: "Teo Ramos", role: "owner" as const };
const ana = { email: `ana.t2507.${sufixo}@lab.vivanomads.test`, nome: "Ana Dias", role: "tenant" as const };
const ids: { teo?: string; ana?: string; imovel?: string } = {};

/** O selo de telefone pede as duas metades (0150). Um número por conta (o auth.users.phone é único). */
async function confirmarTelefone(id: string): Promise<void> {
  const numero = `55629${String(Math.floor(Math.random() * 1e8)).padStart(8, "0")}`;
  const { error: e1 } = await adm().auth.admin.updateUserById(id, { phone: numero, phone_confirm: true });
  if (e1) throw e1;
  const { error: e2 } = await adm().from("telefone_verificacao").upsert({ user_id: id, verificado_em: new Date().toISOString() }, { onConflict: "user_id" });
  if (e2) throw e2;
}

/** Cada selo da linha tem o toque e o toque abre a frase dele (que começa pelo nome do selo). Nenhum selo sem toque. */
async function exigirSelosExplicados(linha: Locator, nomes: string[]): Promise<void> {
  await expect(linha).toBeVisible({ timeout: 30_000 });
  await expect(linha.getByTestId("selo-explicado-simples"), "selo sem explicação").toHaveCount(0);
  const selos = linha.getByTestId("selo-explicado");
  await expect(selos).toHaveCount(nomes.length);
  for (const nome of nomes) {
    const selo = selos.filter({ hasText: nome });
    await expect(selo).toHaveCount(1);
    const botao = selo.getByTestId("selo-explicado-botao");
    await expect(botao).toHaveAttribute("aria-expanded", "false");
    await botao.click();
    await expect(botao).toHaveAttribute("aria-expanded", "true");
    const frase = selo.getByTestId("selo-explicado-frase");
    await expect(frase).toBeVisible();
    expect((await frase.textContent())!.trim().startsWith(`${nome}`), `a frase de "${nome}"`).toBe(true);
  }
}

/** Os fatos de uma superfície: [chave, texto] na ordem em que aparecem. */
async function fatos(p: Page, raiz: Locator): Promise<string[][]> {
  await expect(raiz.locator("[data-fato]").first()).toBeVisible({ timeout: 30_000 });
  return raiz.locator("[data-fato]").evaluateAll((els) => els.map((e) => [e.getAttribute("data-fato") ?? "", (e.textContent ?? "").replace(/\s+/g, " ").trim()]));
}

async function semEstouro(p: Page) {
  expect(await p.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1);
}

const SELOS_TEO = ["E-mail confirmado", "Telefone verificado", "Vínculo profissional · ufg.br"];

test.describe("T2507 — prova ao vivo: os selos explicados em todas as superfícies e o espelho igual à página pública", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório.");
  // Sem "serial": uma superfície reprovada não esconde as outras (a prova ao vivo quer ver todas). Depois de uma falha o
  // laboratório abre um worker novo, que cria contas novas (o sufixo é deste módulo) e as apaga no fim.
  test.describe.configure({ timeout: 180_000 });

  test.beforeAll(async () => {
    ids.teo = await criarConta(teo, senha);
    ids.ana = await criarConta(ana, senha);
    ids.imovel = await criarImovelPronto(ids.teo, `Studio do Lago ${sufixo}`, { ativo: true, preco: 2800 });
    await confirmarTelefone(ids.teo);
    await confirmarTelefone(ids.ana);
    const agora = new Date().toISOString();
    const { error } = await adm()
      .from("vinculo_profissional")
      .upsert({ user_id: ids.teo, dominio: "ufg.br", codigo_hash: "t2507", expira_em: agora, confirmado_em: agora }, { onConflict: "user_id" });
    if (error) throw error;
    await criarLead(ids.teo, ids.ana, ids.imovel);
  });
  test.afterAll(async () => {
    await apagarContas([ids.teo, ids.ana]);
  });

  for (const largura of [390, 1280] as const) {
    test(`${largura} px — o espelho do Teo e a página pública dele: os mesmos fatos (com a resposta e os imóveis) e os mesmos selos`, async ({ browser }) => {
      const pub = await browser.newPage();
      await pub.setViewportSize({ width: largura, height: 900 });
      await pub.goto(`/proprietario/${ids.teo}`);
      const naPagina = await fatos(pub, pub.getByTestId("pagina-proprietario"));
      const p = await entrar(browser, teo.email, senha);
      await p.setViewportSize({ width: largura, height: 900 });
      await p.goto("/dashboard/conta/perfil");
      const espelho = p.getByTestId("seu-perfil-publico");
      const noEspelho = await fatos(p, espelho);
      // A prova ao vivo: o espelho omitia a resposta e os imóveis. Agora tem exatamente os fatos da página.
      expect(naPagina.map(([c]) => c)).toEqual(expect.arrayContaining(["imoveis", "resposta"]));
      expect(noEspelho).toEqual(naPagina);
      expect(noEspelho.find(([c]) => c === "imoveis")?.[1]).toBe("1 imóvel na Viva");
      expect(noEspelho.find(([c]) => c === "resposta")?.[1]).toBe("Novo na Viva");
      // Sem estadia concluída: o estado zero honesto, nenhum número.
      await expect(espelho.locator('[data-fato="estadias"]')).toHaveCount(0);
      await expect(p.getByTestId("perfil-numeros-arranque")).toBeVisible();
      // Os mesmos selos, cada um com a sua frase.
      await exigirSelosExplicados(espelho.getByTestId("perfil-publico-selos"), SELOS_TEO);
      await exigirSelosExplicados(pub.getByTestId("proprietario-pagina-selos"), SELOS_TEO);
      await semEstouro(p);
      await semEstouro(pub);
      await pub.close();
    });

    test(`${largura} px — o anúncio do Teo: os selos dos dois cartões, todos com a frase`, async ({ browser }) => {
      const p = await browser.newPage();
      await p.setViewportSize({ width: largura, height: 900 });
      await p.goto(`/imoveis/${ids.imovel}`);
      await exigirSelosExplicados(p.getByTestId("sobre-proprietario").getByTestId("proprietario-selos"), [...SELOS_TEO, "Documento do imóvel conferido"]);
      // A faixa curta leva os 3 primeiros.
      await exigirSelosExplicados(p.getByTestId("faixa-selos"), SELOS_TEO);
      await semEstouro(p);
      await p.close();
    });

    test(`${largura} px — a candidatura da Ana: os selos dela, todos com a frase`, async ({ browser }) => {
      const p = await entrar(browser, teo.email, senha);
      await p.setViewportSize({ width: largura, height: 900 });
      await p.goto("/dashboard/leads");
      const cartao = p.locator('section[id^="candidato-"]');
      await expect(cartao).toHaveCount(1, { timeout: 20_000 });
      await exigirSelosExplicados(cartao.getByTestId("candidato-sinais"), ["E-mail confirmado", "Telefone verificado"]);
      await semEstouro(p);
    });
  }
});
