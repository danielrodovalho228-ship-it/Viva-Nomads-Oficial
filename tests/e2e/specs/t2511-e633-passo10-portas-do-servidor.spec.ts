import { test, expect } from "@playwright/test";
import { NO_LABORATORIO, adm, apagarContas, criarConta, criarImovelPronto, entrar, novaSenha, novoSufixo } from "../fixtures/laboratorio";
import { noPasso } from "../fixtures/cadastro";
import { emDiasBR } from "../fixtures/rascunho-cadastro";
import { ROTULO_MATRICULA_ATUALIZADA } from "../../../src/lib/documento/matricula-titularidade";

/*
  T2511 — Passo 10 × portas do servidor @E633 @chave-build (achado da Pista 3, cura ordenada pelo Gerente a 15/12).
  O defeito: o Passo 10 do assistente montava a prontidão só com o que a tela vê; com a chave MATRICULA_OBRIGATORIA
  ligada e sem matrícula enviada, a revisão podia dizer "Tudo pronto para publicar" com o "Publicar anúncio" ativo, e
  só depois do clique o servidor recusava. Agora o assistente lê as portas do servidor (portasDoMeuRascunho, os mesmos
  fatos da barreira do Publicar) e o Passo 10 as conta:
    - sem matrícula: a lista nomeia a matrícula, o título não diz "Tudo pronto" e o botão trava;
    - com a matrícula enviada (uma conferência em revisão manual também conta): a mesma revisão libera.
  A montagem do rascunho é a do t2494 (t848, E557). A caução em atraso entra pela mesma porta (travas unitárias em
  e-passo10-portas-do-servidor.test.ts; a montagem do contrato é a do t1809). 1280 e 390. Só no laboratório.
*/
const senha = novaSenha();
const sufixo = novoSufixo();
const donoDe = (largura: number) => ({ email: `dono.t2511.${largura}.${sufixo}@lab.vivanomads.test`, nome: "Tito Matrícula", role: "owner" as const });
const contas: string[] = [];

test.describe("T2511 — o Passo 10 conta a matrícula obrigatória antes do clique @E633 @chave-build", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório (banco local + chave de serviço).");
  test.skip(process.env.NEXT_PUBLIC_MATRICULA_OBRIGATORIA !== "on", "Só no job do laboratório com as chaves de build ligadas.");
  test.describe.configure({ mode: "serial", timeout: 180_000 });

  async function montar(largura: number): Promise<{ dono: string; imovel: string }> {
    const TITULO = `Chácara Matrícula ${largura} ${sufixo}`;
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
    await adm().from("property_ownership_checks").delete().in("user_id", contas);
    await apagarContas(contas);
  });

  for (const largura of [1280, 390] as const) {
    test(`${largura}px: sem matrícula, o Passo 10 a nomeia e o Publicar trava; enviada, libera`, async ({ browser }) => {
      const { dono, imovel } = await montar(largura);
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

      // Sem matrícula: a porta do servidor aparece antes do clique.
      await expect(lista, "a lista nomeia a matrícula").toContainText(ROTULO_MATRICULA_ATUALIZADA, { timeout: 20_000 });
      await expect(titulo).not.toHaveText("Tudo pronto para publicar");
      await expect(publicar, "o Publicar trava").toBeDisabled();
      await lista.screenshot({ path: `tests/laboratorio/saida/t2511-sem-matricula-${largura}.png` });

      // A matrícula enviada (a linha que a conferência grava; em revisão manual também conta): a mesma revisão libera.
      const { error } = await adm().from("property_ownership_checks").insert({ property_id: imovel, user_id: dono, arquivo_path: `${dono}/matricula-t2511.pdf`, resultado: "em_revisao" });
      if (error) throw error;
      await page.reload({ waitUntil: "domcontentloaded" });
      await noPasso(page, "revisao", 30_000);
      const caixa2 = page.getByTestId("v2-revisao-antes").getByTestId("aceite-ia").getByRole("checkbox");
      await expect(caixa2).toBeVisible({ timeout: 20_000 });
      if (!(await caixa2.isChecked())) await caixa2.check();
      await expect(titulo).toHaveText("Tudo pronto para publicar", { timeout: 20_000 });
      await expect(lista).not.toContainText(ROTULO_MATRICULA_ATUALIZADA);
      await expect(publicar).toBeEnabled();
      await page.context().close();
    });
  }
});
