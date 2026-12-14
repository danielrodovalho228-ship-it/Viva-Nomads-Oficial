import { test, expect } from "@playwright/test";
import { NO_LABORATORIO, TELEFONE_LAB, adm, apagarContas, criarConta, criarImovelPronto, entrar, novaSenha, novoSufixo } from "../fixtures/laboratorio";
import { noPasso } from "../fixtures/cadastro";
import { emDiasBR } from "../fixtures/rascunho-cadastro";

/*
  T2494 — Revisão × porta do perfil (jornada de teste do cadastro, Gerente 13/12).
  O defeito: com os Passos 1 a 10 resolvidos e o perfil de proprietário sem telefone, a revisão dizia "Tudo pronto para
  publicar" e o "Publicar anúncio" só falhava no servidor ("Complete seu perfil de proprietário (nome e telefone) em
  Conta antes de publicar"). Agora a revisão conta a porta: sem o telefone, o título diz o que falta e o botão trava;
  com o perfil completo, volta o "Tudo pronto". A montagem do rascunho é a do t848 (E557). 1280 e 390. Só no laboratório.
*/
const senha = novaSenha();
const sufixo = novoSufixo();
const donoDe = (largura: number) => ({ email: `dono.perfil.${largura}.${sufixo}@lab.vivanomads.test`, nome: "Rita Perfil", role: "owner" as const });
const contas: string[] = [];

test.describe("T2494 — a revisão conta a porta do perfil de proprietário @chave-build", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório (banco local + chave de serviço).");
  test.describe.configure({ mode: "serial", timeout: 180_000 });

  async function montar(largura: number): Promise<{ dono: string; imovel: string }> {
    const TITULO = `Chácara Perfil ${largura} ${sufixo}`;
    const dono = await criarConta(donoDe(largura), senha);
    contas.push(dono);
    const imovel = await criarImovelPronto(dono, TITULO);
    const fotos = Array.from({ length: 8 }, (_, i) => {
      const caminho = `${dono}/${imovel}-${i}.png`;
      return { id: `lab-${i}`, url: `https://lab.vivanomads.test/storage/v1/object/public/property-photos/${caminho}`, name: "", path: caminho, demo: false };
    });
    const { error } = await adm()
      .from("properties")
      .update({
        property_type: "chacara",
        detalhes_anuncio: { chacara: { acesso: "terra", internet: "fibra", pontoMarcado: true } },
        draft_data: {
          title: TITULO,
          description: "Casa de chácara mobiliada, com home office, cozinha completa e varanda. Pronta para morar por temporada.",
          propertyType: "chacara",
          chacara: { acesso: "terra", internet: "fibra", ponto: { lat: -18.95, lng: -48.4 } },
          amenityKeys: { internet_fibra: true },
          internetMbps: "250",
          tipoEntrada: "porteiro",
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
          operacaoRespondida: true,
          utilitiesMode: "fixed",
          utilitiesEstimate: 150,
          modoConsumoRespondido: true,
          availableFrom: emDiasBR(0),
          subleaseAuthorized: false,
          photos: fotos,
          iaAnalisadas: fotos.map((f) => f.url),
          step: 9,
          ordemEtapas: 5,
          etapaMax: 9,
        },
      })
      .eq("id", imovel);
    if (error) throw error;
    const { error: eQual } = await adm()
      .from("qualification_checklists")
      .update({ document_path: `${dono}/${imovel}-documento.png`, formulario: { versao: 1, elig: { furnished: true, accepts30days: true, iptuOk: true, habitable: true, isOwnerOrAgent: true, condoAllows: "yes" } } })
      .eq("property_id", imovel);
    if (eQual) throw eQual;
    return { dono, imovel };
  }
  test.afterAll(async () => {
    await apagarContas(contas);
  });

  for (const largura of [1280, 390] as const) {
    test(`${largura}px: sem o telefone do perfil, nada de 'Tudo pronto' e o Publicar trava; com ele, libera`, async ({ browser }) => {
      const { dono, imovel } = await montar(largura);
      // O dono do QA: o perfil sem telefone (o nome fica).
      const { error } = await adm().from("profiles").update({ phone: null }).eq("id", dono);
      if (error) throw error;

      const page = await entrar(browser, donoDe(largura).email, senha);
      await page.setViewportSize({ width: largura, height: largura === 390 ? 844 : 900 });
      await page.goto(`/dashboard/imoveis/novo?draft=${imovel}&etapa=revisao`, { waitUntil: "domcontentloaded" });
      await noPasso(page, "revisao", 30_000);

      const lista = page.getByTestId("v2-revisao-falta");
      const titulo = page.locator("#falta-titulo");
      const publicar = page.locator('[data-testid="publicar-anuncio"]:visible').first();
      const caixa = page.getByTestId("v2-revisao-antes").getByTestId("aceite-ia").getByRole("checkbox");
      await expect(caixa).toBeVisible({ timeout: 20_000 });
      if (!(await caixa.isChecked())) await caixa.check();

      // Tudo o resto resolvido: a lista sem grupos. O perfil segura — o título diz-o e o botão trava.
      await expect(lista.locator('[data-testid^="v2-revisao-passo-"]')).toHaveCount(0, { timeout: 20_000 });
      await expect(titulo).toHaveText("Falta: perfil de proprietário (nome e telefone), em Conta", { timeout: 20_000 });
      await expect(publicar).toBeDisabled();
      await lista.screenshot({ path: `tests/laboratorio/saida/t2494-sem-perfil-${largura}.png` });

      // Com o telefone no perfil, a mesma revisão libera.
      const { error: e2 } = await adm().from("profiles").update({ phone: TELEFONE_LAB }).eq("id", dono);
      if (e2) throw e2;
      await page.reload({ waitUntil: "domcontentloaded" });
      await noPasso(page, "revisao", 30_000);
      const caixa2 = page.getByTestId("v2-revisao-antes").getByTestId("aceite-ia").getByRole("checkbox");
      await expect(caixa2).toBeVisible({ timeout: 20_000 });
      if (!(await caixa2.isChecked())) await caixa2.check();
      await expect(titulo).toHaveText("Tudo pronto para publicar", { timeout: 20_000 });
      await expect(publicar).toBeEnabled();
      await page.context().close();
    });
  }
});
