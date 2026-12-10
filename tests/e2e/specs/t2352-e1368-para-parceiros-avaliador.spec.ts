import { test, expect } from "@playwright/test";
import { NO_LABORATORIO, adm, apagarContas, criarConta, novaSenha, novoSufixo, cnpjAleatorio } from "../fixtures/laboratorio";

/*
  T2352 — E1368 (i), ORDEM-DUET-2175 @E1368
  Nas páginas públicas de parceiros fica pública a versão de AVALIADOR; a de SERVIÇOS fica escondida pela flag
  NEXT_PUBLIC_PARCEIROS_SERVICOS_PUBLICO (só "on" liga; o build e este spec leem a MESMA variável).
   - flag desligada (padrão; produção): /parceiros leva ao avaliador com redireccionamento TEMPORÁRIO (307, nunca 308);
     /parceiros/buscar, /parceiros/fotografos, /parceiros/<slug de um parceiro publicado> e /parceiros/<categoria> dão 404,
     sem o nome do parceiro no HTML (nem nos metadados); /parceiros/avaliadores abre com o pedido de credenciamento.
   - flag ligada (o laboratório do CI): as páginas de serviços voltam, e a do avaliador continua igual.
  Visitante sem sessão, a 390 e a 1280.
*/
test.use({ storageState: { cookies: [], origins: [] } });

const SERVICOS = process.env.NEXT_PUBLIC_PARCEIROS_SERVICOS_PUBLICO === "on";
const sufixo = novoSufixo();
const ids: { conta?: string; parceiro?: string } = {};
const slug = `limpeza-t2352-${sufixo}`;
const nome = `[TESTE QA] Limpeza T2352 ${sufixo}`;

test.describe(`T2352 — E1368: avaliador público, serviços pela flag (flag ${SERVICOS ? "ligada" : "desligada"})`, { tag: ["@E1368"] }, () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório (cria um parceiro publicado).");
  test.describe.configure({ mode: "serial", timeout: 120_000 });

  test.beforeAll(async () => {
    ids.conta = await criarConta({ email: `limp.t2352.${sufixo}@lab.vivanomads.test`, nome: "Lia Limpeza", role: "owner" }, novaSenha());
    const { data, error } = await adm()
      .from("parceiros")
      .insert({ user_id: ids.conta, tipo_pessoa: "pj", documento: cnpjAleatorio(), nome_publico: nome, slug, categorias: ["limpeza"], cidades: ["Uberlândia"], status: "publicado", publicado_em: new Date().toISOString() })
      .select("id")
      .single();
    if (error) throw error;
    ids.parceiro = data.id as string;
  });

  test.afterAll(async () => {
    if (ids.parceiro) await adm().from("parceiros").delete().eq("id", ids.parceiro);
    await apagarContas([ids.conta]);
  });

  test("a porta /parceiros: sem a flag, 307 para o avaliador; com a flag, a página de serviços", async ({ request }) => {
    const r = await request.get("/parceiros", { maxRedirects: 0 });
    if (SERVICOS) {
      expect(r.status()).toBe(200);
      expect(await r.text()).toContain('data-testid="parceiros-tipos"');
    } else {
      expect(r.status(), "redireccionamento temporário: a porta volta com a flag").toBe(307);
      expect(new URL(r.headers()["location"] ?? "", "http://x").pathname).toBe("/parceiros/avaliadores");
    }
  });

  for (const rota of ["/parceiros/buscar", "/parceiros/fotografos", `/parceiros/${slug}`, "/parceiros/limpeza"]) {
    test(`${rota.replace(slug, "<slug do parceiro>")}: ${SERVICOS ? "abre" : "não existe (404) e não vaza o parceiro"}`, async ({ request }) => {
      const r = await request.get(rota, { maxRedirects: 0 });
      const html = await r.text();
      if (SERVICOS) {
        expect([200, 307], rota).toContain(r.status()); // /parceiros/limpeza vai à busca filtrada (E187)
        if (rota.endsWith(slug)) expect(html).toContain(nome);
      } else {
        expect(r.status(), rota).toBe(404);
        expect(html, "nem o nome nem o slug do parceiro na resposta").not.toContain(`T2352 ${sufixo}`);
      }
    });
  }

  for (const largura of [390, 1280]) {
    test(`a ${largura} px: /parceiros acaba na página do avaliador ${SERVICOS ? "só pelo convite" : "direto"}, com o pedido de credenciamento`, async ({ page }) => {
      await page.setViewportSize({ width: largura, height: largura === 390 ? 844 : 900 });
      const avaliador = await page.goto("/parceiros/avaliadores", { waitUntil: "domcontentloaded" });
      expect(avaliador?.status()).toBe(200);
      await expect(page.getByTestId("recrutamento-avaliador")).toBeVisible({ timeout: 30_000 });
      await expect(page.getByTestId("pedir-credenciamento")).toHaveAttribute("href", "/dashboard/parceiro/avaliacao");

      await page.goto("/parceiros", { waitUntil: "domcontentloaded" });
      if (SERVICOS) {
        await expect(page).toHaveURL(/\/parceiros$/);
        await expect(page.getByTestId("parceiros-tipos")).toBeVisible();
      } else {
        await expect(page).toHaveURL(/\/parceiros\/avaliadores$/);
        await expect(page.getByTestId("recrutamento-avaliador")).toBeVisible();
        await expect(page.getByTestId("parceiros-tipos")).toHaveCount(0);
      }
      await page.screenshot({ path: `tests/laboratorio/saida/t2352-${SERVICOS ? "ligada" : "desligada"}-${largura}.png` });
    });
  }
});
