import { test, expect, type Page } from "@playwright/test";
import { NO_LABORATORIO, adm, apagarContas, criarConta, entrar, novaSenha, novoSufixo } from "../fixtures/laboratorio";
import { abrirPasso, prepararRascunho } from "../fixtures/rascunho-cadastro";

/*
  T706 — E271 (QA, 30/10), nas duas larguras (1280 e 390):
   1. Passo 10: com "Declarações do imóvel" e "Documento do imóvel" pendentes, cada uma aparece UMA vez na tela. E1328
      (decisão de 06/12): é o item do grupo do Passo 10 da lista do que falta; os blocos onde o dono resolve
      ("Declarações" e o documento no "Antes de publicar") não repetem a pendência; o motivo do botão só conta, sem nomear.
   2. Passo 1: o alt das fotos de tipo é neutro, sem "ilustrativa" (E1328: a foto é decorativa, alt="", e o nome do tipo
      está ao lado; antes, "Foto de uma casa").
*/
const SAIDA = "tests/laboratorio/saida";
const senha = novaSenha();
const sufixo = novoSufixo();
const dono = { email: `dono.t706.${sufixo}@lab.vivanomads.test`, nome: "Uma Vez", role: "owner" as const };
const ids: { dono?: string; rascunho: Record<number, string> } = { rascunho: {} };
const LARGURAS = [1280, 390] as const;

/** Quantas vezes um trecho aparece no texto VISÍVEL da página inteira. */
const vezes = (p: Page, trecho: string) => p.evaluate((t) => document.body.innerText.split(t).length - 1, trecho);

test.describe("T706 — E271: Passo 10 sem pendência repetida; alt neutro no Passo 1", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório.");
  test.describe.configure({ mode: "serial", timeout: 180_000 });
  test.use({ actionTimeout: 15_000, navigationTimeout: 30_000 });

  test.beforeAll(async () => {
    ids.dono = await criarConta(dono, senha);
    for (const l of LARGURAS) {
      ids.rascunho[l] = await prepararRascunho(ids.dono, `Studio t706 ${l} ${sufixo}`);
      // Sem o documento do imóvel (o laboratório já cria um aprovado): a seção "Documento do imóvel" fica pendente.
      const { error } = await adm().from("qualification_checklists").delete().eq("property_id", ids.rascunho[l]);
      expect(error).toBeNull();
    }
  });
  test.afterAll(async () => {
    await apagarContas([ids.dono!]);
  });

  for (const largura of LARGURAS) {
    test(`(1) ${largura} px: declarações e documento aparecem uma vez cada, como itens da lista`, async ({ browser }) => {
      // Asserção alterada (E1436 fatia 1, 12/12): o documento e as declarações moram na etapa 9, "Documentos e confiança";
      // na revisão são itens do grupo do Passo 9 da lista (ditos UMA vez, aí), com o "Resolver" que leva à etapa 9. Os
      // blocos onde o dono resolve ficam na etapa 9 e não repetem a pendência.
      const p = await abrirPasso(browser, { email: dono.email, senha }, ids.rascunho[largura], "documentos", largura);
      const decl = p.getByTestId("v2-revisao-declaracoes");
      const doc = p.getByTestId("v2-documentos-imovel").getByTestId("revisao-documento");
      await expect(decl).toBeVisible({ timeout: 30_000 });
      await expect(doc).toBeVisible();
      // Os blocos resolvem sem repetir a pendência: as declarações com as caixas; o documento com o envio.
      await expect(decl.locator(":scope > legend")).toHaveText("Declarações");
      await expect(decl).not.toContainText("Declarações do imóvel");
      await expect(decl.getByTestId("v2-declaracao-iptu")).toBeVisible();
      await expect(doc.getByTestId("documento-vinculo")).toBeVisible();
      await expect(doc).not.toContainText("Documento do imóvel aprovado");
      await doc.scrollIntoViewIfNeeded();
      await p.screenshot({ path: `${SAIDA}/t706-passo10-secoes-${largura}.png` });

      await p.goto(`/dashboard/imoveis/novo?draft=${ids.rascunho[largura]}&etapa=revisao`, { waitUntil: "domcontentloaded" });
      await p.waitForLoadState("networkidle", { timeout: 10_000 }).catch(() => {});
      const lista = p.getByTestId("v2-revisao-falta");
      const passo9 = lista.getByTestId("v2-revisao-passo-9");
      await expect(passo9).toBeVisible({ timeout: 30_000 });
      // As duas pendentes: sem documento e com as declarações por responder.
      await expect(passo9).toContainText("Documento do imóvel aprovado");
      await expect(passo9).toContainText("Declarações do imóvel");
      // Uma vez cada, na tela inteira da revisão — e é o item da lista. Os blocos não estão aqui.
      for (const nome of ["Declarações do imóvel", "Documento do imóvel aprovado"]) {
        expect(await vezes(p, nome), `"${nome}" uma vez`).toBe(1);
        await expect(passo9.locator("li").filter({ hasText: nome })).toHaveCount(1);
      }
      await expect(p.getByTestId("etapa-revisar").getByTestId("v2-revisao-declaracoes")).toHaveCount(0);
      await expect(p.getByTestId("etapa-revisar").getByTestId("revisao-documento")).toHaveCount(0);
      // Sem a linha antiga do Passo 1; o grupo do Passo 9 leva à etapa onde se resolve.
      await expect(lista.getByTestId("v2-revisao-passo-1")).toHaveCount(0);
      await expect(passo9.getByTestId("conferencia-resolver-documentos")).toBeVisible();
      // O motivo só conta (os itens da lista entram no número), sem nomear. No computador no rodapé; no telemóvel
      // (<640 px) logo acima dele.
      const motivo = p.getByTestId(largura < 640 ? "v2-publicar-motivo" : "v2-publicar-motivo-rodape");
      // Asserção alterada (cadastro v2 lote 2, 11/12): o texto aprovado do protótipo (REVISAO.publicarMotivo).
      await expect(motivo).toHaveText(/^Resolva (?:o item|os (\d+) itens) acima para publicar\.$/);
      const numeroDoMotivo = async () => Number((await motivo.innerText()).match(/\d+/)?.[0] ?? 1);
      await expect
        .poll(async () => (await numeroDoMotivo()) - (await lista.locator('[data-testid^="v2-revisao-passo-"] li').count()), { message: "o número do motivo = itens da lista", timeout: 15_000 })
        .toBe(0);
      const n = await numeroDoMotivo();
      expect(n).toBeGreaterThanOrEqual(2);
      await expect(motivo).not.toContainText(/declara|documento/i);

      await lista.scrollIntoViewIfNeeded();
      await p.screenshot({ path: `${SAIDA}/t706-passo10-lista-${largura}.png` });
      await p.context().close();
    });
  }

  for (const largura of LARGURAS) {
    test(`(2) ${largura} px: o alt das fotos de tipo é neutro`, async ({ browser }) => {
      const p = await entrar(browser, dono.email, senha);
      await p.setViewportSize({ width: largura, height: largura === 390 ? 844 : 900 });
      await p.goto("/dashboard/imoveis/novo?etapa=tipo", { waitUntil: "domcontentloaded" });
      // MUDANÇA DECLARADA (E1328, etapa D — Passo 1): o grupo é o fieldset "Tipo do imóvel" com os nove rádios à vista
      // (saiu o "Ver mais tipos" do E607); a foto passou a decorativa (alt="", o nome do tipo está ao lado, na mesma
      // linha) — o neutro agora se prova no alt vazio e no nome de cada opção, que é só o nome do tipo.
      const linha = p.getByRole("group", { name: "Tipo do imóvel" });
      await expect(linha).toBeVisible({ timeout: 30_000 });
      await expect(p.getByTestId("tipos-ver-mais")).toHaveCount(0);
      await expect(linha.locator("img")).toHaveCount(9);
      const alts = await linha.locator("img").evaluateAll((els) => els.map((e) => e.getAttribute("alt")));
      expect(alts).toEqual(Array(9).fill(""));
      await expect(linha.getByRole("radio")).toHaveCount(9);
      await expect(linha.getByRole("radio", { name: /ilustrativ/i })).toHaveCount(0);
      await expect(linha.getByRole("radio", { name: "Casa", exact: true })).toHaveCount(1);
      await expect(linha.getByRole("radio", { name: "Apartamento", exact: true })).toHaveCount(1);
      await p.screenshot({ path: `${SAIDA}/t706-passo1-${largura}.png` });
      await p.context().close();
    });
  }
});
