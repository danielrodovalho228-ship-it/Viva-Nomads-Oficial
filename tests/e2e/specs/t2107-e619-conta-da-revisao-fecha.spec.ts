import { test, expect } from "@playwright/test";
import { NO_LABORATORIO, adm, apagarContas, criarConta, entrar, novaSenha, novoSufixo } from "../fixtures/laboratorio";

/*
  T2107 — E619 (Pista 3; varredura "sem spec" das 142, lote F) @E619 — sem @ao-vivo-seguro: precisa de sessão e do
  laboratório (VERMELHO PENDENTE DE LABORATÓRIO).
  Regra decidida (E619; unitário e619-conta-da-revisao.test.ts): o "Faltam N itens" da Revisão fecha à primeira
  leitura. Antes, logo abaixo do título vinha a linha "A conta: X itens em Y passos da lista + Z no “Antes de
  publicar” = N." e, sem o aceite do termo da IA, "Também falta o aceite do termo da IA, no fim desta coluna.".
  E1328 (etapa D — Passo 10, decisão do coordenador de 06/12): a lista (pendenciasParaPublicar) é a fonte única — o
  documento e o aceite entram nela, no grupo do Passo 10; a linha da conta saiu (o título é a conta).
  O que se mede (sem fixar números do rascunho, que dependem da prontidão do dia):
    - a linha da conta já não existe;
    - o N do título "Faltam N…" é a soma dos itens dos grupos da lista (um grupo por passo com pendência, cada um com
      pelo menos um item);
    - o aceite do termo entra na lista, no grupo do Passo 10 (rascunho novo ainda sem aceite).
*/
const senha = novaSenha();
const sufixo = novoSufixo();
const dono = { email: `dono.t2107.${sufixo}@lab.vivanomads.test`, nome: "Conta Revisao", role: "owner" as const };
const ids: Record<string, string> = {};

test.describe("T2107 — E619: a conta da Revisão fecha o Faltam N do título @E619", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório (precisa de sessão e da chave de serviço).");
  test.describe.configure({ mode: "serial", timeout: 120_000 });

  test.beforeAll(async () => {
    ids.dono = await criarConta(dono, senha);
    await adm().from("profiles").update({ preferred_mode: "owner", papel_ativo: "proprietario" }).eq("id", ids.dono);
    // Rascunho com faltas em vários passos (sem fotos, sem tipo de entrada, sem o padrão mínimo, sem documento).
    const { data, error } = await adm()
      .from("properties")
      .insert({
        owner_id: ids.dono, title: `Rascunho T2107 ${sufixo}`, description: "Rascunho do laboratório para conferir a conta da Revisão, com faltas em vários passos.",
        property_type: "Apartamento", address: "Centro", city: "Uberlândia", state: "MG", bedrooms: 1, bathrooms: 1, area_m2: 40, max_guests: 2,
        min_period_days: 30, max_period_days: 180, monthly_price: 3000, status: "draft",
      })
      .select("id")
      .single();
    if (error) throw error;
    ids.rascunho = data.id as string;
  });

  test.afterAll(async () => {
    if (ids.rascunho) await adm().from("properties").delete().eq("id", ids.rascunho);
    await apagarContas([ids.dono]);
  });

  for (const largura of [390, 1280] as const) {
    test(`${largura} px — o título soma o que a lista mostra (o aceite e o documento dentro dela)`, async ({ browser }) => {
      const p = await entrar(browser, dono.email, senha);
      await p.setViewportSize({ width: largura, height: largura === 390 ? 844 : 900 });
      await p.goto(`/dashboard/imoveis/novo?draft=${ids.rascunho}&etapa=revisao`, { waitUntil: "domcontentloaded" });

      // MUDANÇA DECLARADA (E1328, etapa D — Passo 10, decisão do coordenador de 06/12): a linha "A conta: …" (E619)
      // saiu — o título é a conta, e o que ficava "à parte" (o documento e o aceite) entra na lista, no grupo do Passo 10.
      // Prova-se a mesma regra (o N do título fecha com o que a lista mostra) sobre a lista nova.
      const lista = p.getByTestId("v2-revisao-falta");
      await expect(lista).toBeVisible({ timeout: 30_000 });
      // Espera a lista assentar (enquanto a tela carrega, o título pode ainda não ter a conta).
      // Asserção alterada (etapa 10, 11/12): o título da lista é "Para publicar, falta: N".
      await expect(p.locator("#falta-titulo")).toHaveText(/^Para publicar, falta: \d+$/, { timeout: 30_000 });
      await expect(p.getByTestId("conferencia-conta"), "a linha da conta já não existe").toHaveCount(0);

      // Um grupo por passo com pendência, cada um com pelo menos um item.
      const grupos = lista.locator('[data-testid^="v2-revisao-passo-"]');
      const nGrupos = await grupos.count();
      expect(nGrupos, "enquanto não dá para publicar, há passos com pendência").toBeGreaterThan(0);
      for (let i = 0; i < nGrupos; i++) expect(await grupos.nth(i).locator("ul > li").count(), "nenhum passo aparece sem pendência").toBeGreaterThan(0);
      const itens = await lista.locator('[data-testid^="v2-revisao-passo-"] ul > li').count();

      // E o total é o N do título.
      const titulo = (await p.locator("#falta-titulo").innerText()).trim();
      // Asserção alterada (etapa 10, 11/12): o título da lista é "Para publicar, falta: N".
      const n = titulo.match(/^Para publicar, falta: (\d+)$/);
      expect(n, `o título diz quantos faltam (Para publicar, falta: N): ${titulo}`).not.toBeNull();
      expect(Number(n![1]), "o N do título é a soma dos itens da lista").toBe(itens);

      // O documento (rascunho sem documento) e o aceite do termo da IA entram na lista, no grupo do Passo 10.
      // Asserção alterada (E1436 fatia 1, 12/12): o documento é item do grupo do Passo 9, Documentos e confiança.
      await expect(lista.getByTestId("v2-revisao-passo-9")).toContainText("Documento do imóvel aprovado (ainda não enviado)");
      // Asserção alterada (etapa 10: um "Resolver" por item, 11/12): o texto do item mora no <span> da linha, ao lado do Resolver.
      await expect(lista.getByTestId("v2-revisao-passo-10").locator("ul > li > span").filter({ hasText: /^Aceite do termo da IA$/ })).toHaveCount(1);
      await p.context().close();
    });
  }
});
