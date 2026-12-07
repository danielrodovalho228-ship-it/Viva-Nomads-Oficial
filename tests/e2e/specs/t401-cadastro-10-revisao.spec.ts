// Portão pós-#1500 (Pista C, 29/10): o E193 (#1496) trocou listas e caixas por pílulas e cartões no assistente e no editor; roda no lab-crítico deste PR.
import { test, expect, type Page } from "@playwright/test";
import { NO_LABORATORIO, adm, apagarContas, criarConta, criarImovelPronto, entrar, novaSenha, novoSufixo, aceitarTermoIaSePreciso } from "../fixtures/laboratorio";
import { emDiasBR } from "../fixtures/rascunho-cadastro";

/**
 * T401 — Cadastro 10: Revise e publique (mockup cadastro-imovel-10). 1280 e 390, com prints.
 *   1. "Passo 10 de 10", um H1 ("Revise e publique"); a lista do que falta sem nenhum passo de 1 a 9 (todos feitos);
 *      só o aceite do termo da IA no Passo 10 ("Falta 1 item para publicar") e, aceito, "Tudo pronto para publicar".
 *      No computador: a Revisão à esquerda e a prévia lateral (a prévia inteira) à direita, com a foto carregando de
 *      verdade e "1 quarto · 40 m²". No celular: a Revisão e, depois dela, "Ver prévia" (a mesma prévia numa folha).
 *      Sem preços dentro da Revisão. Sem "hóspede", "comissão" nem "reserva"; sem rolagem lateral; nada fixo cobrindo o
 *      "Publicar anúncio".
 *   2. "Publicar anúncio" fica travado até o aceite do termo da IA e libera ao marcar.
 * E1328 (etapa D — Passo 10, decisão do coordenador de 06/12): a Revisão do desenho aprovado (RevisaoVista).
 */
const SAIDA = "tests/laboratorio/saida";
const FOTOS_LOCAIS = ["sala", "quarto", "cozinha", "banheiro", "fachada", "sala", "quarto", "cozinha"];

test.describe("T401 — Cadastro 10: Revise e publique (cadastro-imovel-10)", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório.");
  test.describe.configure({ mode: "serial", timeout: 180_000 });
  test.use({ actionTimeout: 15_000, navigationTimeout: 30_000 });
  const senha = novaSenha();
  const sufixo = novoSufixo();
  const dono = { email: `dono.t401.${sufixo}@lab.vivanomads.test`, nome: "Rui Teixeira", role: "owner" as const };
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
          step: 9,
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
    await p.goto(`/dashboard/imoveis/novo?draft=${ids.imovel}&etapa=revisao`, { waitUntil: "domcontentloaded" });
    await p.getByTestId("etapa-revisar").waitFor({ timeout: 30_000 });
    await p.waitForLoadState("networkidle", { timeout: 10_000 }).catch(() => {});
    return p;
  }

  /** ORDEM-DUET-2155: o aceite gravado no rascunho (draft_data.aceiteIa), lido do banco. */
  async function aceiteGravado(): Promise<boolean> {
    const { data, error } = await adm().from("properties").select("draft_data").eq("id", ids.imovel!).single();
    if (error) throw error;
    return (data.draft_data as { aceiteIa?: { marcado?: boolean } } | null)?.aceiteIa?.marcado === true;
  }
  /** ORDEM-DUET-2155: cada caso parte do rascunho sem o aceite, como o de quem ainda não o marcou (o caso anterior só
   * termina com a sua gravação no banco, por isso nenhuma chega depois desta). */
  async function retirarAceite(): Promise<void> {
    const { data: linha, error: eLer } = await adm().from("properties").select("draft_data").eq("id", ids.imovel!).single();
    if (eLer) throw eLer;
    const { aceiteIa: _descartado, ...semAceite } = (linha.draft_data ?? {}) as Record<string, unknown>;
    void _descartado;
    const { error: eGravar } = await adm().from("properties").update({ draft_data: semAceite }).eq("id", ids.imovel!);
    if (eGravar) throw eGravar;
    expect(await aceiteGravado(), "o rascunho aberto não tem o aceite").toBe(false);
    await new Promise((r) => setTimeout(r, 8_000)); // ENSAIO Pista 3: a gravação do caso anterior, se estava no ar, chega agora?
    console.log("SONDA-2158 aceite no banco 8 s depois de retirar:", await aceiteGravado());
    expect(await aceiteGravado(), "a gravação no ar do caso anterior chegou depois de retirar").toBe(false);
  }

  for (const w of [1280, 390]) {
    test(`1. a ${w} px: a revisão do desenho`, async ({ browser }) => {
      await retirarAceite();
      const p = await abrir(w, browser);
      await expect(p.getByTestId("v2-topo-texto")).toHaveText(/^10 de 10 · /);
      await expect(p.locator("h1")).toHaveCount(1);
      await expect(p.locator("h1")).toHaveText("Revise e publique");
      // MUDANÇA DECLARADA (E1328, etapa D — Passo 10, decisão do coordenador de 06/12): a lista do que falta
      // (pendenciasParaPublicar) só mostra os passos COM pendência — já não há linha "feita" por passo (data-ok) nem a
      // conta data-faltam. "Todos feitos" é: nenhum grupo dos Passos 1 a 9.
      const lista = p.getByTestId("etapa-revisar");
      const falta = p.getByTestId("v2-revisao-falta");
      await expect(falta).toBeVisible();
      for (let n = 1; n <= 9; n++) await expect(falta.getByTestId(`v2-revisao-passo-${n}`), `passo ${n} sem pendência`).toHaveCount(0);
      // MUDANÇA DECLARADA (E1328, etapa D — Passo 10, decisão do coordenador de 06/12): a prévia lateral (computador) é
      // a prévia inteira — não há cartão da revisão (revisao-cartao, revisao-linha com banheiros, os três preços) nem
      // "Ver como fica o anúncio" recolhido; no celular, "Ver prévia" abre a mesma prévia numa folha. Os preços não
      // aparecem dentro da Revisão.
      await expect(lista.locator('[data-testid^="previa-preco-"]')).toHaveCount(0);
      await expect(lista).not.toContainText(/R\$\s?3\.200/);
      await expect(p.getByTestId("revisao-cartao")).toHaveCount(0);
      const previa = p.getByTestId("novo-resumo");
      const verPrevia = p.getByTestId("previa-ver-passo");
      const l = (await lista.boundingBox())!;
      if (w === 1280) {
        await expect(previa).toBeVisible();
        await expect(verPrevia).toBeHidden();
        await expect(previa.getByTestId("previa-linha")).toHaveText("1 quarto · 40 m²");
        const foto = previa.getByTestId("previa-foto");
        await expect.poll(() => foto.evaluate((el) => (el as HTMLImageElement).complete && (el as HTMLImageElement).naturalWidth > 0), { timeout: 15_000 }).toBe(true);
        const c = (await previa.boundingBox())!;
        expect(l.x, "a Revisão à esquerda da prévia").toBeLessThan(c.x);
      } else {
        await expect(previa).toBeHidden();
        await expect(verPrevia).toBeVisible();
        const v = (await verPrevia.boundingBox())!;
        expect(l.y, "no celular a Revisão vem antes do \"Ver prévia\"").toBeLessThan(v.y);
      }
      // E744 (asserção alterada, tabela da Fable #3832): enquanto o termo da IA não foi aceito, a lista diz o que falta.
      // MUDANÇA DECLARADA (E1328, etapa D — Passo 10, decisão do coordenador de 06/12): o aceite é um item da lista, no
      // Passo 10 ("Falta 1 item para publicar"); aceito, "Tudo pronto para publicar" (o caso 2 cobre a trava do botão).
      const titulo = falta.locator("#falta-titulo");
      await expect(titulo).toHaveText("Falta 1 item para publicar");
      await expect(falta.getByTestId("v2-revisao-passo-10")).toContainText("Aceite do termo da IA");
      await aceitarTermoIaSePreciso(p);
      await expect(titulo).toHaveText("Tudo pronto para publicar");
      await p.waitForTimeout(2_500); // ENSAIO Pista 3: asserções lentas sob carga — o debounce de 2 s dispara antes de fechar.
      // ORDEM-DUET-2155: marcar o aceite é uma edição — o autosave (2 s de espera, e a saída grava o pendente) leva-o ao
      // rascunho. Este caso só segue quando o aceite está gravado: fechar a página com a gravação no ar deixava-a chegar
      // ao banco DEPOIS de o caso seguinte o retirar, e esse caso abria um rascunho já aceito (no caso 2, o botão
      // "Publicar" ativo).
      await expect.poll(aceiteGravado, { message: "o autosave gravou o aceite no rascunho", timeout: 20_000 }).toBe(true);
      await expect(falta.locator('[data-testid^="v2-revisao-passo-"]')).toHaveCount(0);
      await expect(p.locator("main")).not.toContainText(/h[oó]spede|comiss|reserva/i);
      expect(await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(1);
      // O "Publicar anúncio" visível não fica sob nenhum elemento fixo (barra de fotos, "Fale com a Viva").
      const publicar = p.locator('[data-testid="publicar-anuncio"]:visible');
      await publicar.scrollIntoViewIfNeeded();
      // Travado (falta o aceite), o botão tem pointer-events: none e o elementFromPoint passaria por ele: liga só para medir.
      const livre = await publicar.evaluate((el) => {
        const b = el as HTMLElement;
        const antes = b.style.pointerEvents;
        b.style.pointerEvents = "auto";
        const r = b.getBoundingClientRect();
        const topo = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
        b.style.pointerEvents = antes;
        return !!topo && (topo === b || b.contains(topo));
      });
      expect(livre, "nada fixo por cima do Publicar").toBe(true);
      await p.evaluate(() => document.querySelector("[data-painel-main]")?.scrollTo(0, 0));
      await p.evaluate(() => window.scrollTo(0, 0));
      await p.screenshot({ path: `${SAIDA}/t401-revisao-${w}.png`, fullPage: w === 390 });
      if (w === 390) {
        // A prévia do celular: "Ver prévia" abre-a numa folha, com a foto carregando de verdade.
        await p.getByTestId("v2-ver-previa").click();
        const folha = p.getByTestId("v2-folha-previa");
        await expect(folha.getByTestId("previa-linha")).toHaveText("1 quarto · 40 m²");
        const foto = folha.getByTestId("previa-foto");
        await expect.poll(() => foto.evaluate((el) => (el as HTMLImageElement).complete && (el as HTMLImageElement).naturalWidth > 0), { timeout: 15_000 }).toBe(true);
        await expect(folha).not.toContainText(/R\$\s?3\.200/);
      }
      await p.context().close();
    });
  }

  test("2. 'Publicar anúncio' trava até o aceite do termo da IA e libera ao marcar", async ({ browser }) => {
    // O caso 1 marca o aceite e o autosave o grava no rascunho (draft_data.aceiteIa, aceiteParaRascunho); este caso
    // parte de um rascunho sem o aceite, como o de quem ainda não o marcou.
    await retirarAceite();
    const p = await abrir(1280, browser);
    const publicar = p.locator('[data-testid="publicar-anuncio"]:visible');
    // ORDEM-DUET-2155: o estado do aceite na página assentou — a caixa do termo apareceu e está por marcar — antes de
    // olhar o botão (espera pela condição real da página, não por tempo).
    const caixaAceite = p.getByTestId("aceite-ia").getByRole("checkbox");
    await expect(caixaAceite, "a caixa do aceite do termo da IA, por marcar").toBeVisible({ timeout: 20_000 });
    await expect(caixaAceite).not.toBeChecked();
    await expect(publicar).toBeDisabled();
    // MUDANÇA DECLARADA (E1328, etapa D — Passo 10, decisão do coordenador de 06/12): o aceite entrou na lista (Passo
    // 10); o motivo ao lado do botão (rodapé, no computador) conta os itens e já não nomeia o aceite à parte.
    const motivo = p.getByTestId("v2-publicar-motivo-rodape");
    await expect(motivo).toHaveText("Falta 1 item antes de publicar");
    await expect(p.getByTestId("v2-revisao-passo-10")).toContainText("Aceite do termo da IA");
    await aceitarTermoIaSePreciso(p);
    await expect(publicar).toBeEnabled({ timeout: 10_000 });
    await expect(motivo).toHaveCount(0);
    await expect(publicar).toHaveText("Publicar anúncio");
    await p.context().close();
  });
});
