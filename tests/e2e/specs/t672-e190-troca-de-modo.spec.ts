import { test, expect, type Page } from "@playwright/test";
import { NO_LABORATORIO, adm, apagarContas, criarConta, criarImovelPronto, entrar, novaSenha, novoSufixo, tornarContratoVigente } from "../fixtures/laboratorio";
import { abrirConfiguracoes, abrirConta, barraDoPapel, destinoDoMenu, faixa, painelDoMenu, trocarPapelPeloMenu, INICIO, esperarInicioDoPapel } from "../fixtures/menu-unico";

/*
  T672 — E190, regressão permanente da troca de modo pelo menu do avatar (QA ao vivo do coordenador aprovou em 30/10).
  Conta que é dono (anúncio no ar) E morador (estadia vigente no imóvel de outro dono), a 1280 e 390 px:
   1. O menu do avatar tem exatamente: Minha conta · Modo <outro papel> · Ajuda · Sair.
   2. UM clique em "Modo morador" troca: a barra vira a do morador, com "Estadia" visível e nada do dono.
   3. UM clique em "Modo proprietário" volta: a barra é exatamente Início · Anúncios · Interessados · Contratos · Mensagens.
   4. O papel nunca muda sozinho ao navegar: Mensagens, Conta, Notificações, de volta ao Início e um recarregar — o modo
      escolhido continua (nos dois sentidos).
  A t562 cobre só morador → proprietário saindo de Favoritos; aqui os dois sentidos, o menu e as barras exatas.
  Asserção alterada (E1427, menu único, Daniel 11/12): o menu do avatar (e, no celular, a aba Conta do E1404) saiu. A troca
  de modo é a da Conta, dentro do ≡ da faixa: ≡ → Conta → "Como você usa a Viva" → um clique em "Usar este". A parte da
  pessoa no ≡ é a mesma nos dois modos (Conta · Ajuda, e Sair no fim). A barra de baixo tem só os 5 botões de trabalho, nomes
  inteiros, nas duas larguras (no computador, no DOM e escondida); é ela que diz o papel ativo (data-papel).
*/
const SAIDA = "tests/laboratorio/saida";
const senha = novaSenha();
const sufixo = novoSufixo();
const dupla = { email: `dupla.t672.${sufixo}@lab.vivanomads.test`, nome: "Dora Dois Papéis", role: "owner" as const };
const outro = { email: `outro.t672.${sufixo}@lab.vivanomads.test`, nome: "Otávio Anfitrião", role: "owner" as const };
const ids: Record<string, string> = {};

// Asserção alterada (E1425, a aba do dono chama-se "Meus imóveis", decisão do Gerente de 13/12/2026).
// ASSERÇÃO ALTERADA (E1488, coordenador 14/12: a 2.ª aba do dono chama-se "Anúncios"; "Meus imóveis" só no grupo do menu)
const BARRA_DONO = ["Início", "Anúncios", "Interessados", "Contratos", "Mensagens"];
// Asserção alterada (E1427, menu único, Daniel 11/12): antes (E1404) a barra do celular tinha a 6.ª aba Conta e os nomes
// curtos; agora é a mesma lista de 5, com os nomes inteiros, nas duas larguras.
const COMUNS = ["/dashboard/mensagens", "/dashboard/conta", "/dashboard/notificacoes", "/dashboard"];

type Papel = "proprietario" | "morador";

/** O papel que a casca está mostrando: a barra de baixo leva data-papel (no computador, no DOM e escondida). */
async function papelNaTela(p: Page): Promise<string | null> {
  return barraDoPapel(p).getAttribute("data-papel", { timeout: 20_000 }).catch(() => null);
}

/** Rótulos da barra de navegação do papel (sem contadores de não lidas). */
async function rotulosDaBarra(p: Page, papel: Papel): Promise<string[]> {
  await expect(barraDoPapel(p)).toHaveAttribute("data-papel", papel, { timeout: 20_000 });
  return (await barraDoPapel(p).locator("[data-rotulo]").allTextContents()).map((t) => t.trim());
}

/**
 * Abre o ≡ e a Conta; devolve os rótulos da parte da pessoa e confirma a troca de papel e o Sair.
 * Asserção alterada (E1427 atualizado, Gerente 12/12, mockups sobre os prints do Furnished Finder): antes, a lista pessoal
 * [Conta, Ajuda], "Como você usa a Viva" dentro da Conta e a lista "Sair" à parte. Agora a parte da pessoa é o fim da
 * lista única (Conta · Anuncie o seu imóvel · Fale com a Viva · Avalie o aplicativo · Configurações), "Sair" é o último
 * item da mesma lista e a troca de modo mora em Configurações — provada aí, o mesmo para os dois papéis.
 * Asserção alterada (E1427 produção, Gerente 12/12, mapa dos destinos): Configurações é a tela 17 (sem troca de papel);
 * a troca de modo mora na "Visão geral" de cada grupo de ferramentas — as duas provadas no painel, o mesmo para os dois
 * papéis, e a tela 17 provada aberta.
 */
async function abrirMenu(p: Page): Promise<string[]> {
  await expect(faixa(p)).toBeVisible({ timeout: 20_000 });
  await abrirConta(p);
  const lista = painelDoMenu(p).getByTestId("mu-lista");
  await expect(lista.locator(":scope > li").last().getByTestId("mu-sair")).toHaveText(/Sair/);
  // ASSERÇÃO ALTERADA (E1487, v3.1 de 14/12): a parte da pessoa é Conta · Ajuda (dois grupos) e Sair por fim; as
  // Visões gerais com ?modo= saíram (no topo, o Início único; a troca de papel mora na Conta, E1495).
  const linhas = lista.locator(':scope > li > [data-testid="mu-grupo-conta"], :scope > li > [data-testid="mu-grupo-ajuda"], :scope > li > [data-testid="mu-item"]');
  const todos = await linhas.evaluateAll((els) => els.map((e) => ((e as HTMLElement).innerText || "").split("\n")[0].trim()));
  const nomes = todos.slice(todos.indexOf("Conta"));
  await expect(destinoDoMenu(p, INICIO.href)).toHaveText(/Início/);
  await expect(painelDoMenu(p).locator('[data-href*="modo="]')).toHaveCount(0);
  await p.keyboard.press("Escape");
  await abrirConfiguracoes(p);
  return nomes;
}
// ASSERÇÃO ALTERADA (E1487, v3.1 de 14/12): antes, Conta · Anuncie · Fale · Avalie · Configurações (itens soltos).
const MENU_DA_PESSOA = ["Conta", "Ajuda"];

async function trocarPara(p: Page, largura: number, para: Papel) {
  // Asserção alterada (E1427): antes, o "Modo <papel>" do avatar (ou dos Atalhos da Conta, no celular); agora o "Usar este"
  // da Conta, pelo ≡.
  await trocarPapelPeloMenu(p, para);
  // ASSERÇÃO ALTERADA (E1495, Gerente 14/12 — menu único SEM troca de modo): a troca vê-se no Início que abre; as abas de
  // trabalho são as da CONTA (a Dora tem imóvel: as do proprietário) e não mudam. Antes: a barra passava a levar o papel
  // novo (data-papel = para).
  await esperarInicioDoPapel(p, para);
  expect(await papelNaTela(p), `@${largura}: as abas são as da conta depois da troca para ${para}`).toBe("proprietario");
  // E fica: a guarda de rota não desfaz a troca.
  await p.waitForTimeout(2_000);
  await esperarInicioDoPapel(p, para);
  expect(await papelNaTela(p), `@${largura}: continua com as abas da conta`).toBe("proprietario");
}

async function navegarSemMudarPapel(p: Page, largura: number, papel: Papel) {
  for (const rota of COMUNS) {
    await p.goto(rota, { waitUntil: "domcontentloaded" });
    await p.locator("main").first().waitFor({ timeout: 20_000 }).catch(() => {});
    await p.waitForLoadState("networkidle", { timeout: 10_000 }).catch(() => {});
    expect(await papelNaTela(p), `@${largura}: em ${rota} o papel continua ${papel}`).toBe(papel);
  }
  await p.reload({ waitUntil: "domcontentloaded" });
  await p.waitForLoadState("networkidle", { timeout: 10_000 }).catch(() => {});
  expect(await papelNaTela(p), `@${largura}: depois de recarregar o papel continua ${papel}`).toBe(papel);
}

test.describe("T672 — E190: troca de modo em um clique, barras certas e papel estável", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório.");
  test.describe.configure({ mode: "serial", timeout: 180_000 });
  test.beforeAll(async () => {
    ids.dupla = await criarConta(dupla, senha);
    ids.outro = await criarConta(outro, senha);
    await adm().from("profiles").update({ is_teste: true }).in("id", [ids.dupla, ids.outro]);
    // Dono: um anúncio no ar (habilita "Modo proprietário" no menu do morador).
    await criarImovelPronto(ids.dupla, `Studio da Dora t672 ${sufixo}`, { ativo: true });
    // Morador: estadia vigente no imóvel do outro dono (a aba "Estadia" aparece com contrato).
    const imovel = await criarImovelPronto(ids.outro, `Apartamento do Otávio t672 ${sufixo}`, { ativo: true });
    const t = new Date().toISOString();
    const { data: c, error } = await adm()
      .from("contratos")
      .insert({ property_id: imovel, tenant_id: ids.dupla, owner_plan: "essential", faixa: "media_estadia", prazo_total_dias: 60, aluguel_mensal: 3200, tamanho_bloco_meses: 2, comissao_percent: 0.12, comissao_valor: 768, qtd_ocupantes: 1, garantia: "caucao", status: "ativo", assinado_proprietario_em: t, assinado_inquilino_em: t })
      .select("id")
      .single();
    if (error) throw error;
    ids.contrato = c!.id as string;
    await tornarContratoVigente(ids.contrato, ids.outro);
  });
  test.afterAll(async () => {
    if (ids.contrato) {
      await adm().from("pagamentos_bloco").delete().eq("contrato_id", ids.contrato);
      await adm().from("contrato_blocos").delete().eq("contrato_id", ids.contrato);
      await adm().from("contratos").delete().eq("id", ids.contrato);
    }
    await apagarContas([ids.dupla, ids.outro]);
  });
  test.beforeEach(({}, info) => {
    test.skip(info.project.name !== "chromium", "roda só no projeto chromium (as larguras saem dentro do teste)");
  });

  for (const largura of [1280, 390] as const) {
    test(`${largura} px — proprietário → morador → proprietário, um clique cada, barras certas e papel estável`, async ({ browser }) => {
      await adm().from("profiles").update({ preferred_mode: "owner", papel_ativo: "proprietario" }).eq("id", ids.dupla);
      const p = await entrar(browser, dupla.email, senha);
      await p.setViewportSize({ width: largura, height: largura === 390 ? 844 : 900 });
      await p.goto("/dashboard", { waitUntil: "domcontentloaded" });
      await expect.poll(() => papelNaTela(p), { timeout: 30_000 }).toBe("proprietario");

      // Barra do dono, exata.
      expect(await rotulosDaBarra(p, "proprietario"), `@${largura}: barra do proprietário`).toEqual(BARRA_DONO);
      // Menu do avatar do dono.
      expect(await abrirMenu(p), `@${largura}: a parte da pessoa no ≡ (dono)`).toEqual(MENU_DA_PESSOA);
      await p.screenshot({ path: `${SAIDA}/t672-menu-dono-${largura}.png` });

      // Um clique → morador: o Início é só do morador.
      // ASSERÇÃO ALTERADA (E1495, Gerente 14/12 — menu único SEM troca de modo): a barra continua a da conta (a do
      // proprietário, exata) em todas as páginas. Antes: a barra trocava para a do morador (com "Estadia", sem nada do dono)
      // e ficava a do morador nas páginas comuns.
      await trocarPara(p, largura, "morador");
      await expect(p.getByTestId("inicio-dono")).toHaveCount(0);
      const barraEmMorador = await rotulosDaBarra(p, "proprietario");
      console.log(`t672|${largura}|barra-em-modo-morador|${JSON.stringify(barraEmMorador)}`);
      expect(barraEmMorador, `@${largura}: a barra é a da conta`).toEqual(BARRA_DONO);
      await navegarSemMudarPapel(p, largura, "proprietario");

      // Menu do morador e um clique → proprietário.
      expect(await abrirMenu(p), `@${largura}: a parte da pessoa no ≡ (morador)`).toEqual(MENU_DA_PESSOA);
      await trocarPara(p, largura, "proprietario");
      expect(await rotulosDaBarra(p, "proprietario"), `@${largura}: barra do proprietário depois de voltar`).toEqual(BARRA_DONO);
      await navegarSemMudarPapel(p, largura, "proprietario");
      await p.screenshot({ path: `${SAIDA}/t672-volta-dono-${largura}.png` });
      await p.context().close();
    });
  }
});
