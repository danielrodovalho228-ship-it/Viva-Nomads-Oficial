import { test, expect, type Page } from "@playwright/test";
import { NO_LABORATORIO, adm, apagarContas, criarConta, criarImovelPronto, entrar, novaSenha, novoSufixo } from "../fixtures/laboratorio";
import { emDiasBR } from "../fixtures/rascunho-cadastro";

/**
 * T434 — Cadastro 02: Fotos. 390 e 1280, com prints.
 * MUDANÇA DECLARADA (E1328, etapa D — Passo 2): o desenho é o do protótipo aprovado (E1325), que substitui o mockup
 * cadastro-imovel-02; a fidelidade de píxel e texto é da t2296. Aqui ficam as regras de arrumação e de uso:
 *   1. "2 de 10", um H1 ("Fotos do imóvel"). Logo abaixo, o contador "N de 8 mínimas" e a grelha: a capa dobrada com o
 *      selo "Capa" (carregando de verdade), as outras numeradas e o "Adicionar fotos" tracejado no fim. Depois, o par de
 *      exemplo e os opcionais em grupos FECHADOS (W-1) — a frase "Você pode reorganizar…" mora no grupo "Dicas de foto".
 *      Sem "hóspede"/"reserva"/"temporada"; sem rolagem lateral; nada fixo por cima do "Continuar".
 *   2. Sem foto: o "Adicionar fotos" ocupa o lugar da capa e abre a escolha de arquivos.
 */
const SAIDA = "tests/laboratorio/saida";
const FOTOS_LOCAIS = ["sala", "quarto", "cozinha", "banheiro", "fachada", "sala", "quarto", "cozinha"];

test.describe("T434 — Cadastro 02: Fotos (cadastro-imovel-02)", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório.");
  test.describe.configure({ mode: "serial", timeout: 180_000 });
  test.use({ actionTimeout: 15_000, navigationTimeout: 30_000 });
  const senha = novaSenha();
  const sufixo = novoSufixo();
  const dono = { email: `dono.t434.${sufixo}@lab.vivanomads.test`, nome: "Rui Teixeira", role: "owner" as const };
  const ids: { dono?: string; imovel?: string } = {};

  test.beforeAll(async () => {
    ids.dono = await criarConta(dono, senha);
    ids.imovel = await criarImovelPronto(ids.dono, `Studio no Centro ${sufixo}`);
    // Fotos do acervo local (carregam de verdade no laboratório) no lugar do armazenamento.
    const fotos = FOTOS_LOCAIS.map((n, i) => ({ id: `lab-${i}`, url: `/images/imoveis/placeholder-imovel-${n}.webp`, name: "", path: `${ids.dono}/${ids.imovel}-${i}.webp`, demo: false }));
    const { error } = await adm()
      .from("properties")
      .update({
        draft_data: {
          title: `Studio no Centro ${sufixo}`,
          description: "Studio mobiliado no Centro, com home office, internet rápida e cozinha completa. Pronto para morar.",
          propertyType: "studio",
          tipoEntrada: "porteiro",
          internetMbps: "300",
          bedrooms: "1",
          bathrooms: "1",
          areaM2: "40",
          maxGuests: "2",
          minPeriod: "30",
          maxPeriod: "180",
          monthlyPrice: "3200",
          street: "Rua Santos Dumont",
          numero: "100",
          neighborhood: "Centro",
          city: "Uberlândia",
          uf: "MG",
          cep: "38400-060",
          garantias: { caucao: true },
          privacidade: { semCamerasInterior: true, camerasExternas: false, tipoAcesso: "chave", senhaTrocadaEstadia: false },
          ownershipType: "own",
          // E1322 (ORDEM-DUET-1866): as respostas que um dono real dá — quem opera, o consumo (modo e estimativa pelo
          // número de quartos) e a data em que o imóvel fica livre.
          operacaoRespondida: true,
          utilitiesMode: "fixed",
          utilitiesEstimate: 150,
          modoConsumoRespondido: true,
          availableFrom: emDiasBR(0),
          subleaseAuthorized: false,
          photos: fotos,
          iaAnalisadas: fotos.map((f) => f.url),
          step: 1,
          ordemEtapas: 5,
          etapaMax: 9,
        },
      })
      .eq("id", ids.imovel!);
    if (error) throw error;
    const { error: eQual } = await adm()
      .from("qualification_checklists")
      .update({ document_path: `${ids.dono}/${ids.imovel}-documento.png`, formulario: { versao: 1, elig: { furnished: true, accepts30days: true, iptuOk: true, habitable: true, isOwnerOrAgent: true, condoAllows: "yes" } } })
      .eq("property_id", ids.imovel!);
    if (eQual) throw eQual;
  });
  test.afterAll(async () => {
    await apagarContas([ids.dono!]);
  });

  async function abrir(w: number, browser: Parameters<typeof entrar>[0]): Promise<Page> {
    const p = await entrar(browser, dono.email, senha);
    await p.setViewportSize({ width: w, height: w === 1280 ? 900 : 844 });
    await p.goto(`/dashboard/imoveis/novo?draft=${ids.imovel}&etapa=fotos`, { waitUntil: "domcontentloaded" });
    await p.getByTestId("etapa-fotos").waitFor({ timeout: 30_000 });
    await p.waitForLoadState("networkidle", { timeout: 10_000 }).catch(() => {});
    return p;
  }

  for (const w of [390, 1280]) {
    test(`1. a ${w} px: a grelha do protótipo`, async ({ browser }) => {
      const p = await abrir(w, browser);
      await expect(p.getByTestId("v2-topo-texto")).toHaveText(/^2 de 10 · /);
      await expect(p.locator("h1")).toHaveCount(1);
      await expect(p.locator("h1")).toHaveText("Fotos do imóvel");
      await expect(p.getByTestId("v2-fotos-contador")).toHaveText("8 de 8 mínimas");
      const grelha = p.getByTestId("v2-fotos-grelha");
      const capa = p.getByTestId("v2-foto-1");
      await expect(capa).toContainText("Capa");
      await expect.poll(() => capa.locator("img").evaluate((el) => (el as HTMLImageElement).complete && (el as HTMLImageElement).naturalWidth > 0), { timeout: 15_000 }).toBe(true);
      await expect(grelha.locator('[data-testid^="v2-foto-tocar-"]')).toHaveCount(FOTOS_LOCAIS.length);
      await expect(p.getByTestId("v2-foto-2")).toContainText("2");
      const adicionar = p.getByTestId("v2-fotos-adicionar");
      await expect(adicionar).toHaveText("Adicionar fotos");
      // A ordem: título, contador, grelha, par de exemplo, grupos fechados.
      const yTitulo = (await p.locator("h1").boundingBox())!.y;
      const g = (await grelha.boundingBox())!;
      const yContador = (await p.getByTestId("v2-fotos-contador").boundingBox())!.y;
      const yPar = (await p.locator("#dica-fotos").boundingBox())!.y;
      const yGrupos = (await p.getByTestId("v2-grupo-sugestoes").boundingBox())!.y;
      expect(yContador).toBeGreaterThan(yTitulo);
      expect(g.y).toBeGreaterThan(yContador);
      expect(yPar).toBeGreaterThan(g.y + g.height - 1);
      expect(yGrupos).toBeGreaterThan(yPar);
      for (const id of ["sugestoes", "dicas", "fotografo", "video", "ia"]) await expect(p.getByTestId(`v2-grupo-${id}`)).not.toHaveAttribute("open");
      // A capa dobrada (2 colunas × 2 linhas); o "Adicionar fotos" é a última casa da grelha.
      const c = (await capa.boundingBox())!;
      const f2 = (await p.getByTestId("v2-foto-2").boundingBox())!;
      const ad = (await adicionar.boundingBox())!;
      expect(c.width, "a capa é dobrada").toBeGreaterThan(f2.width * 2 - 1);
      expect(ad.y + ad.height).toBeGreaterThanOrEqual(g.y + g.height - 2);
      if (w === 1280) expect(f2.x, "no computador, a 2.ª ao lado da capa").toBeGreaterThanOrEqual(c.x + c.width - 1);
      else expect(f2.y, "no celular, a 2.ª depois da capa").toBeGreaterThanOrEqual(c.y + c.height - 1);
      // "Você pode reorganizar…" mora no grupo "Dicas de foto" (fechado).
      await expect(p.getByTestId("v2-grupo-dicas").getByTestId("fotos-reorganizar")).toHaveCount(1);
      await expect(p.getByTestId("fotos-reorganizar")).toBeHidden();
      await expect(p.locator("main")).not.toContainText(/h[oó]spede|reserva|temporada/i);
      expect(await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(1);
      const continuar = p.getByTestId("cadastro-continuar");
      await continuar.scrollIntoViewIfNeeded();
      const livre = await continuar.evaluate((el) => {
        const r = el.getBoundingClientRect();
        const topo = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
        return !!topo && (topo === el || el.contains(topo));
      });
      expect(livre, "nada fixo por cima do Continuar").toBe(true);
      await p.evaluate(() => document.querySelector("[data-painel-main]")?.scrollTo(0, 0));
      await p.evaluate(() => window.scrollTo(0, 0));
      await p.screenshot({ path: `${SAIDA}/t434-fotos-${w}.png`, fullPage: w === 390 });
      await p.context().close();
    });
  }

  test("2. a 390 px, sem foto: o Adicionar fotos ocupa o lugar da capa e abre a escolha de arquivos", async ({ browser }) => {
    const { data } = await adm().from("properties").select("draft_data").eq("id", ids.imovel!).single();
    const { error } = await adm()
      .from("properties")
      .update({ draft_data: { ...(data!.draft_data as Record<string, unknown>), photos: [], iaAnalisadas: [] } })
      .eq("id", ids.imovel!);
    if (error) throw error;
    // ASSERÇÃO ALTERADA (4416, E1348): "sem foto" é o estado que o autosave grava — lista vazia no draft_data E nada em
    // property_photos (sincronizarFotos apaga as linhas). Só o draft_data vazio, com as fotos ainda na tabela, é o
    // rascunho antigo PARCIAL do E1348: as fotos voltam das colunas, de propósito.
    const { error: semFotos } = await adm().from("property_photos").delete().eq("property_id", ids.imovel!);
    if (semFotos) throw semFotos;
    const p = await abrir(390, browser);
    await expect(p.getByTestId("v2-foto-1")).toHaveCount(0);
    const adicionar = p.getByTestId("v2-fotos-adicionar");
    await expect(adicionar).toHaveText("Adicionar fotos");
    const g = (await p.getByTestId("v2-fotos-grelha").boundingBox())!;
    expect((await adicionar.boundingBox())!.width).toBeGreaterThan(g.width - 2);
    expect(await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(1);
    await p.screenshot({ path: `${SAIDA}/t434-fotos-vazio-390.png` });
    const [escolha] = await Promise.all([p.waitForEvent("filechooser", { timeout: 5_000 }), adicionar.click()]);
    expect(escolha.isMultiple()).toBe(true);
    await p.context().close();
  });
});
