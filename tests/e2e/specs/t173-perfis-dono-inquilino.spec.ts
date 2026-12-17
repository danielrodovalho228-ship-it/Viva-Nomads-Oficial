import { test, expect } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import { CHAVE_ANON, NO_LABORATORIO, URL_SUPABASE, adm, apagarContas, criarConta, criarImovelPronto, criarLead, entrar, fotosReais, novaSenha, novoSufixo, pngDeTeste } from "../fixtures/laboratorio";

/*
  T173 — Perfis do proprietário e do inquilino (prompt 6, 17/10), a 390 e 1280 px.
  1. Anúncio real: "Sobre o proprietário" com nome curto, cidade, desde, contagens, "Novo na Viva" (menos de 3
     conversas), idiomas, bio, selo REAL (e-mail confirmado) e os botões; página pública /proprietario/[id] certa.
  2. Candidato ANTES do aceite: "Candidato(a)", sem nome, foto ou contato; DEPOIS: nome completo (E427) e foto.
  3. Nenhum selo sem base (telefone/identidade) e nenhum telefone/e-mail na tela.
  4. Anúncio de exemplo: bloco ilustrativo, sempre com o selo "Anúncio de exemplo" (prompt 9; E926: antes "Exemplo ilustrativo"), sem contato.
*/
const senha = novaSenha();
const sufixo = novoSufixo();
const dono = { email: `dono.perfil.${sufixo}@lab.vivanomads.test`, nome: "Túlio Perfildono Sobrenomedono", role: "owner" as const };
const inq = { email: `inq.perfil.${sufixo}@lab.vivanomads.test`, nome: "Iara Perfilinq Sobrenomeoculto", role: "tenant" as const };
const ids: { dono?: string; inq?: string; imovel?: string; lead?: string } = {};
const SAIDA = "tests/laboratorio/saida";

test.describe("T173 — perfis do proprietário e do inquilino", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório.");
  test.describe.configure({ mode: "serial" });

  test.beforeAll(async () => {
    ids.dono = await criarConta(dono, senha);
    ids.inq = await criarConta(inq, senha);
    ids.imovel = await criarImovelPronto(ids.dono, `Studio do perfil ${sufixo}`, { ativo: true });
    await fotosReais(ids.imovel, ids.dono);
    const { error } = await adm()
      .from("profiles")
      .update({ bio: "Engenheiro, moro em Uberlândia e cuido pessoalmente dos meus imóveis.", idiomas: ["Português", "Inglês"], cidade: "Uberlândia (MG)" })
      .eq("id", ids.dono);
    expect(error).toBeNull();
    // Foto da inquilina no caminho canônico (só aparece ao dono depois do aceite).
    const caminho = `${ids.inq}/avatar.webp`;
    await adm().storage.from("avatars").upload(caminho, pngDeTeste(7, 200, 200), { contentType: "image/webp", upsert: true });
    await adm().from("profiles").update({ avatar_url: caminho }).eq("id", ids.inq);
    ids.lead = await criarLead(ids.dono, ids.inq, ids.imovel, false);
  });

  test.afterAll(async () => {
    await apagarContas([ids.inq, ids.dono]);
  });

  for (const largura of [390, 1280]) {
    test(`${largura}px — anúncio: Sobre o proprietário e página pública`, async ({ browser }) => {
      const ctx = await browser.newContext({ viewport: { width: largura, height: 900 }, storageState: { cookies: [], origins: [] } });
      const page = await ctx.newPage();
      await page.goto(`/imoveis/${ids.imovel}`, { waitUntil: "domcontentloaded" });
      const card = page.getByTestId("sobre-proprietario");
      await expect(card).toBeVisible({ timeout: 20_000 });
      await expect(card.getByTestId("proprietario-nome")).toHaveText("Túlio S.");
      await expect(card).not.toContainText("Sobrenomedono");
      await expect(card).toContainText("Uberlândia (MG)");
      await expect(card).toContainText(/Na Viva desde \w+ de \d{4}/);
      await expect(card).toContainText("1 imóvel na Viva");
      // Asserção alterada (D-1, definições fechadas do coordenador, ordem do Gerente das 18:08 de 15/12): no arranque a frio
      // não aparece número nenhum, nem zero — o dono sem estadia concluída não mostra "0 estadias concluídas".
      await expect(card).not.toContainText(/estadias? concluídas?/);
      await expect(card.getByTestId("proprietario-resposta")).toHaveText("Novo na Viva");
      await expect(card).toContainText("Fala Português, Inglês");
      await expect(card).toContainText("cuido pessoalmente");
      // Asserção alterada (#4815, E1499 — selos explicados e fatos dos selos, já na main): o imóvel publicado tem o documento
      // conferido pela Viva, e o cartão passa a mostrar esse selo ao lado do e-mail (com a frase ao toque).
      const selosDoDono = card.getByTestId("proprietario-selos").locator(":scope > li");
      await expect(selosDoDono).toHaveCount(2);
      await expect(selosDoDono.nth(0)).toContainText("E-mail confirmado");
      await expect(selosDoDono.nth(1)).toContainText("Documento do imóvel conferido");
      await expect(card).not.toContainText(/Telefone verificado|Identidade verificada/);
      await expect(card).not.toContainText(dono.email);
      await expect(card).not.toContainText("99999");
      await expect(card.getByRole("button", { name: "Enviar mensagem" })).toBeVisible();
      await card.scrollIntoViewIfNeeded();
      await page.screenshot({ path: `${SAIDA}/t173-sobre-proprietario-${largura}.png`, fullPage: false });

      await card.getByRole("link", { name: "Ver perfil completo" }).click();
      await expect(page).toHaveURL(new RegExp(`/proprietario/${ids.dono}$`));
      const perfil = page.getByTestId("pagina-proprietario");
      // Visitante sem aceite: o nome curto de sempre (E427).
      await expect(perfil.getByRole("heading", { level: 1 })).toHaveText("Túlio S.");
      await expect(perfil.getByRole("heading", { level: 1 })).toHaveAttribute("data-nome", "curto");
      await expect(perfil).toContainText(`Studio do perfil ${sufixo}`);
      await expect(perfil).toContainText("Avaliações recebidas");
      await expect(perfil).not.toContainText(dono.email);
      // Com imóvel ativo, a página pode ir para o Google.
      // Depois da navegação pelo cliente o Next pode manter, por um instante, a tag da página anterior e a nova:
      // confere TODAS — nenhuma com noindex e ao menos uma com index.
      await expect
        .poll(() => page.locator('meta[name="robots"]').evaluateAll((ms) => ms.map((m) => m.getAttribute("content") ?? "")))
        .toEqual(expect.arrayContaining([expect.stringMatching(/(^|[ ,])index/)]));
      expect((await page.locator('meta[name="robots"]').evaluateAll((ms) => ms.map((m) => m.getAttribute("content") ?? ""))).some((c) => c.includes("noindex"))).toBe(false);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(1);
      await page.screenshot({ path: `${SAIDA}/t173-pagina-proprietario-${largura}.png`, fullPage: true });
      await ctx.close();
    });
  }

  test("candidato: antes do aceite sem nome, foto ou contato; depois, nome completo e foto (390 e 1280)", async ({ browser }) => {
    test.setTimeout(120_000);
    const page = await entrar(browser, dono.email, senha);
    for (const largura of [390, 1280]) {
      await page.setViewportSize({ width: largura, height: 900 });
      await page.goto("/dashboard/leads", { waitUntil: "networkidle" });
      const cartao = page.getByTestId("cartao-candidato").first();
      await expect(cartao.getByTestId("candidato-nome")).toHaveText("Candidato(a)");
      await expect(cartao.getByTestId("candidato-foto")).toHaveCount(0);
      const corpo = await page.locator("main").innerText();
      expect(corpo).not.toMatch(/Iara|Perfilinq|Sobrenomeoculto/);
      expect(corpo).not.toContain(inq.email);
      await expect(cartao.getByTestId("candidato-sinais")).toContainText("E-mail confirmado");
      await expect(cartao.getByTestId("candidato-sinais")).toContainText(/Na Viva desde/);
      await page.screenshot({ path: `${SAIDA}/t173-candidato-antes-${largura}.png`, fullPage: false });
    }

    const { error } = await adm().from("leads").update({ status: "accepted" }).eq("id", ids.lead!);
    expect(error).toBeNull();
    for (const largura of [390, 1280]) {
      await page.setViewportSize({ width: largura, height: 900 });
      await page.goto("/dashboard/leads", { waitUntil: "networkidle" });
      const cartao = page.getByTestId("cartao-candidato").first();
      await expect(cartao.getByTestId("candidato-nome")).toHaveText("Iara Perfilinq Sobrenomeoculto");
      await expect(cartao.getByTestId("candidato-foto")).toBeVisible();
      const corpo = await page.locator("main").innerText();
      expect(corpo).not.toContain(inq.email);
      expect(corpo).not.toMatch(/Telefone verificado|Identidade verificada/);
      await page.screenshot({ path: `${SAIDA}/t173-candidato-depois-${largura}.png`, fullPage: false });
    }
    await page.context().close();
  });

  test("segurança: a função 0149 só roda no servidor; cada um só altera a PRÓPRIA frase, idiomas e cidade", async () => {
    // Visitante (anon) e usuário logado NÃO executam a função; só o service_role.
    const anon = createClient(URL_SUPABASE!, CHAVE_ANON!, { auth: { persistSession: false } });
    const semLogin = await anon.rpc("perfil_publico_proprietario", { p_dono: ids.dono });
    expect(semLogin.error, "anon não pode executar").not.toBeNull();
    const logada = createClient(URL_SUPABASE!, CHAVE_ANON!, { auth: { persistSession: false } });
    const { error: eLogin } = await logada.auth.signInWithPassword({ email: inq.email, password: senha });
    expect(eLogin).toBeNull();
    const comLogin = await logada.rpc("perfil_publico_proprietario", { p_dono: ids.dono });
    expect(comLogin.error, "usuário logado não pode executar").not.toBeNull();
    const servidor = await adm().rpc("perfil_publico_proprietario", { p_dono: ids.dono });
    expect(servidor.error).toBeNull();
    expect((servidor.data as unknown[]).length).toBe(1);

    // A inquilina tenta mudar a frase, idiomas e cidade do DONO: nada muda.
    const antes = (await adm().from("profiles").select("bio, idiomas, cidade").eq("id", ids.dono!).single()).data!;
    const tentativa = await logada.from("profiles").update({ bio: "invadido", idiomas: ["Alemão"], cidade: "Outra" }).eq("id", ids.dono!).select("id");
    expect(tentativa.data ?? []).toHaveLength(0);
    const depois = (await adm().from("profiles").select("bio, idiomas, cidade").eq("id", ids.dono!).single()).data!;
    expect(depois).toEqual(antes);
    // E a própria inquilina consegue alterar os dela.
    const propria = await logada.from("profiles").update({ cidade: "Uberlândia (MG)" }).eq("id", ids.inq!).select("id");
    expect(propria.error).toBeNull();
    expect(propria.data).toHaveLength(1);
    await logada.auth.signOut();
  });

  test("anúncio de exemplo: bloco completo marcado como 'Anúncio de exemplo' (prompt 9, E926), sem contato (390 e 1280)", async ({ browser }) => {
    for (const largura of [390, 1280]) {
      const ctx = await browser.newContext({ viewport: { width: largura, height: 900 }, storageState: { cookies: [], origins: [] } });
      const page = await ctx.newPage();
      await page.goto("/imoveis/ube-001", { waitUntil: "domcontentloaded" });
      const card = page.getByTestId("sobre-proprietario");
      await expect(card.getByTestId("selo-exemplo")).toHaveText("Anúncio de exemplo", { timeout: 20_000 });
      await expect(card.getByTestId("proprietario-exemplo")).toBeVisible();
      await expect(card.getByTestId("proprietario-nome")).toHaveText(/\(exemplo\)$/);
      // Nunca telefone nem e-mail, nem no exemplo.
      await expect(card).not.toContainText(/\(\d{2}\)\s?9?\d{4}-?\d{4}|@[a-z]/i);
      await expect(card.getByRole("link", { name: "Ver perfil completo" })).toHaveAttribute("href", "/proprietario/exemplo-1");
      await ctx.close();
    }
  });

  test("Conta: 'Complete seu perfil' mostra o progresso e recusa bio com telefone (390 e 1280)", async ({ browser }) => {
    const page = await entrar(browser, inq.email, senha);
    for (const largura of [390, 1280]) {
      await page.setViewportSize({ width: largura, height: 900 });
      // A1: a tela Perfil (no computador também /dashboard/conta).
      await page.goto(largura === 390 ? "/dashboard/conta/perfil" : "/dashboard/conta", { waitUntil: "networkidle" });
      const bloco = page.getByTestId("complete-perfil");
      await expect(bloco).toBeVisible({ timeout: 20_000 });
      await expect(bloco.getByTestId("perfil-progresso")).toContainText("% completo");
      await page.locator("#perfil-bio").fill("me chama no 34 99999-8888");
      await expect(page.locator("#perfil-bio-ajuda")).toContainText("Tire telefone, e-mail, @ ou link da bio");
      // A1 (perfil-01): "Salvar alterações" — preso no fim da tela no celular; no cartão no computador.
      const salvar = page.getByTestId(largura < 1024 ? "perfil-salvar-celular" : "perfil-salvar");
      await expect(salvar).toBeDisabled();
      await page.locator("#perfil-bio").fill("Pesquisadora, organizada e tranquila.");
      // Idiomas atrás do toggle (E56): liga e escolhe.
      const idiomas = page.getByTestId("idiomas-toggle-bloco-toggle");
      if ((await idiomas.getAttribute("aria-checked")) !== "true") await idiomas.click();
      const pt = page.getByRole("group", { name: "Idiomas" }).getByRole("button", { name: "Português" });
      if ((await pt.getAttribute("aria-pressed")) !== "true") await pt.click();
      await page.screenshot({ path: `${SAIDA}/t173-complete-perfil-${largura}.png`, fullPage: false });
      await salvar.click();
      await expect(page.getByTestId("perfil-salvar-msg")).toHaveText("Alterações salvas.");
    }
    const { data } = await adm().from("profiles").select("bio, idiomas").eq("id", ids.inq!).single();
    expect(data?.bio).toBe("Pesquisadora, organizada e tranquila.");
    await page.context().close();
  });
});
