import { test, expect, type Page } from "@playwright/test";
import { NO_LABORATORIO, adm, apagarContas, criarConta, criarImovelPronto, entrar, novaSenha, novoSufixo, publicarPeloEditor, statusDoImovel, aprovarPelaCentral } from "../fixtures/laboratorio";

/**
 * T2340 — a família E4 do 4425 (ORDEM-DUET-2076): a trava definitiva, executada na base. As travas E4/E4d/E4f/E4f3/E4f4/
 * E4f5 leem o código; um conteúdo de gravação montado noutro ficheiro e passado por variável (ou uma gravação com a chave
 * de serviço, que o gatilho properties_protege_campos deixa passar) escapa-lhes. Esta grava PELA TELA — o criar do
 * anúncio (publicar o rascunho, updateProperty com o rascunho em draft) e o atualizar do publicado ("Salvar seção") — e lê
 * na base a etiqueta "Para trabalhar de casa" (properties.tag_home_office):
 *   - imóvel A: os itens dizem home office (comodidades, mesa, cadeira, internet de 300 Mbps), a qualificação diz NÃO →
 *     a etiqueta fica false no criar e no atualizar;
 *   - imóvel B (controle): a qualificação diz SIM → a etiqueta acompanha (true ao publicar); e quando a qualificação passa
 *     a NÃO, o atualizar pela tela leva-a a false. Prova que a leitura vê o caminho da gravação (a trava não é inerte).
 * A etiqueta é da qualificação, nunca dos itens nem de quem grava.
 */
test.describe("T2340 — E4 na base: a etiqueta de home office é a da qualificação no criar e no atualizar (4425)", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório.");
  test.describe.configure({ mode: "serial", timeout: 240_000 });
  test.use({ actionTimeout: 15_000, navigationTimeout: 30_000 });

  const senha = novaSenha();
  const sufixo = novoSufixo();
  const dono = { email: `dono.t2340.${sufixo}@lab.vivanomads.test`, nome: "Etiqueta na Base", role: "owner" as const };
  const ids: { dono?: string; a?: string; b?: string } = {};

  const etiqueta = async (id: string) => {
    const { data, error } = await adm().from("properties").select("tag_home_office").eq("id", id).single();
    if (error) throw error;
    return data.tag_home_office as boolean;
  };
  const qualificacao = async (id: string, sim: boolean) => {
    const { error } = await adm().from("qualification_checklists").update({ tag_home_office: sim }).eq("property_id", id);
    if (error) throw error;
  };
  /** Os itens que, lidos por um ajudante, "dariam" a etiqueta: tudo o que o home office tem. */
  const itensDeHomeOffice = async (id: string) => {
    const { error } = await adm().from("properties").update({ internet_mbps: 300 }).eq("id", id);
    if (error) throw error;
    const { error: eCom } = await adm()
      .from("property_amenities")
      .insert(
        ["Home office / escritório dedicado", "Mesa de trabalho", "Cadeira ergonômica", "Tomadas perto da mesa"].map((label, i) => ({
          property_id: id,
          category: "Trabalho",
          label,
          sort_order: i,
        })),
      );
    if (eCom) throw eCom;
  };

  test.beforeAll(async () => {
    ids.dono = await criarConta(dono, senha);
    ids.a = await criarImovelPronto(ids.dono, `Etiqueta A t2340 ${sufixo}`);
    ids.b = await criarImovelPronto(ids.dono, `Etiqueta B t2340 ${sufixo}`);
    for (const id of [ids.a, ids.b]) await itensDeHomeOffice(id);
    await qualificacao(ids.a, false);
    await qualificacao(ids.b, true);
    expect(await etiqueta(ids.a), "A nasce sem a etiqueta").toBe(false);
    expect(await etiqueta(ids.b), "B nasce sem a etiqueta (a fixture grava com a chave de serviço)").toBe(false);
  });

  test.afterAll(async () => {
    await apagarContas([ids.dono]);
  });

  test("1. criar (publicar o rascunho pela tela): A sem etiqueta apesar dos itens; B com a da qualificação", async ({ browser }) => {
    const p = await entrar(browser, dono.email, senha);
    await p.setViewportSize({ width: 1280, height: 900 });
    for (const id of [ids.a!, ids.b!]) {
      await publicarPeloEditor(p, id);
      // Central, fatia 1b: o Publicar do anúncio novo envia-o para a revisão; vai ao ar com a aprovação da Central.
      await aprovarPelaCentral(id);
      await expect.poll(() => statusDoImovel(id), { timeout: 30_000 }).toBe("active");
    }
    expect(await etiqueta(ids.a!), "A: os itens dizem home office, a qualificação diz não").toBe(false);
    expect(await etiqueta(ids.b!), "B (controle): a qualificação diz sim").toBe(true);
    await p.context().close();
  });

  /** Muda o título pela secção "Título & descrição" do editor e grava ("Salvar seção" → updateProperty). */
  const salvarTitulo = async (p: Page, id: string, titulo: string) => {
    await p.goto(`/dashboard/imoveis/${id}/editar`, { waitUntil: "domcontentloaded" });
    const secao = p.getByTestId("secao-titulo-descricao");
    await expect(secao).toBeVisible({ timeout: 30_000 });
    if ((await secao.getAttribute("data-aberta")) !== "true") await secao.getByRole("button").first().click();
    const campo = secao.getByRole("textbox").first();
    await campo.fill(titulo);
    await secao.getByRole("button", { name: "Salvar seção" }).click();
    await expect(secao.getByText("Alterações salvas.")).toBeVisible({ timeout: 30_000 });
    await expect
      .poll(async () => (await adm().from("properties").select("title").eq("id", id).single()).data?.title, { timeout: 30_000 })
      .toBe(titulo);
  };

  test("2. atualizar o publicado pela tela: A continua sem etiqueta; B segue a qualificação quando ela muda", async ({ browser }) => {
    const p = await entrar(browser, dono.email, senha);
    await p.setViewportSize({ width: 1280, height: 900 });
    await salvarTitulo(p, ids.a!, `Etiqueta A t2340 ${sufixo} editado`);
    expect(await etiqueta(ids.a!), "A: o atualizar não liga a etiqueta").toBe(false);
    await qualificacao(ids.b!, false);
    await salvarTitulo(p, ids.b!, `Etiqueta B t2340 ${sufixo} editado`);
    expect(await etiqueta(ids.b!), "B (controle): a qualificação passou a não; o atualizar acompanha").toBe(false);
    await p.context().close();
  });
});
