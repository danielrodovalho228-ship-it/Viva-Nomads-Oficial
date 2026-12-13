import { createHmac } from "node:crypto";
import { test, expect, type Browser, type Page } from "@playwright/test";
import {
  NO_LABORATORIO,
  adm,
  apagarContas,
  criarConta,
  criarImovelPronto,
  entrar,
  novaSenha,
  novoSufixo,
} from "../fixtures/laboratorio";

/**
 * T2464 — E1418 F3: os lados do pedido de moradia (mockup pedido-moradia, telas 8 e 9).
 *  1. A cidade sem anúncios (Goiânia · GO): entra na lista de interessados; a linha guarda a cidade COM o estado; pedir
 *     de novo dá a mesma resposta (a página não diz quem já estava). "Publicar o pedido mesmo assim" segue lá.
 *  2. Homónimas (Bom Jesus): o estado é escolhido pela pessoa — sem ele, nada entra.
 *  3. A saída a um toque: o link inválido não apaga nada; o válido (com o segredo do servidor) apaga a linha.
 *  4. O que os proprietários veem: a cidade com o estado, "Motivos: Não partilhados" quando a pessoa não partilhou, só os
 *     partilhados quando partilhou (saúde sem autorização fica de fora) e a frase de que não há contactos.
 */
const senha = novaSenha();
const sufixo = novoSufixo();
const dono = {
  email: `dono.lados.${sufixo}@lab.vivanomads.test`,
  nome: "Paulo Lados",
  role: "owner" as const,
};
const inq = {
  email: `inq.lados.${sufixo}@lab.vivanomads.test`,
  nome: "Marina Lados",
  role: "tenant" as const,
};
const emailLista = `lista.${sufixo}@lab.vivanomads.test`;
const ids: {
  dono?: string;
  inq?: string;
  imovel?: string;
  semPartilha?: string;
  comPartilha?: string;
} = {};
const ENTRADA = new Date(Date.now() + 30 * 86_400_000)
  .toISOString()
  .slice(0, 10);

async function pedido(extra: Record<string, unknown>): Promise<string> {
  const { data, error } = await adm()
    .from("pedidos_moradia")
    .insert({
      inquilino_id: ids.inq,
      cidade: "Uberlândia",
      uf: "MG",
      data_inicio: ENTRADA,
      prazo_meses: 3,
      orcamento_mensal: 3600,
      qtd_ocupantes: 1,
      ...extra,
    })
    .select("id")
    .single();
  if (error) throw error;
  return data.id as string;
}

test.describe("T2464 — E1418 F3: os lados do pedido", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório.");
  test.describe.configure({ mode: "serial", timeout: 180_000 });

  let proprietario: Page;

  test.beforeAll(async ({ browser }: { browser: Browser }) => {
    await adm()
      .from("chaves_plataforma")
      .upsert({ chave: "SMS_ATIVO", ligada: false, ligada_em: null });
    ids.dono = await criarConta(dono, senha);
    ids.inq = await criarConta(inq, senha);
    ids.imovel = await criarImovelPronto(
      ids.dono,
      `Casa Lados T2464 ${sufixo}`,
      { ativo: true, preco: 3200 },
    );
    ids.semPartilha = await pedido({
      motivos: ["trabalho_remoto"],
      motivos_partilhados: false,
      motivo: null,
    });
    ids.comPartilha = await pedido({
      motivos: ["tratamento_medico", "viagem_longa"],
      motivos_partilhados: true,
      motivo: "viagem_longa",
    });
    proprietario = await entrar(browser, dono.email, senha);
  });

  test.afterAll(async () => {
    await adm().from("interessados_cidade").delete().eq("email", emailLista);
    if (ids.inq)
      await adm().from("pedidos_moradia").delete().eq("inquilino_id", ids.inq);
    await apagarContas([ids.dono, ids.inq]);
  });

  test("1. a cidade sem anúncios: entra na lista com a cidade e o estado; repetir não revela nada", async ({
    page,
  }) => {
    await page.goto("/cidades/goiania", { waitUntil: "domcontentloaded" });
    await expect(page.getByTestId("cidade-sem-operacao-uf")).toHaveText(
      "Goiânia · GO",
    );
    await expect(page.getByTestId("interessados-form")).toContainText(
      "o seu e-mail não é usado para mais nada",
    );
    await expect(page.getByTestId("interessados-uf")).toHaveCount(0);
    await expect(page.getByTestId("cidade-sem-operacao-pedido")).toHaveText(
      "Publicar o pedido mesmo assim",
    );
    await page.getByTestId("interessados-email").fill(emailLista.toUpperCase());
    await page.getByTestId("interessados-entrar").click();
    await expect(page.getByTestId("interessados-dentro")).toContainText(
      "Quando a primeira casa entrar",
    );
    const { data } = await adm()
      .from("interessados_cidade")
      .select("cidade, uf")
      .eq("email", emailLista);
    expect(data).toEqual([{ cidade: "Goiânia", uf: "GO" }]);
    // De novo: a mesma resposta, e nenhuma linha a mais.
    await page.reload({ waitUntil: "domcontentloaded" });
    await page.getByTestId("interessados-email").fill(emailLista);
    await page.getByTestId("interessados-entrar").click();
    await expect(page.getByTestId("interessados-dentro")).toContainText(
      "Quando a primeira casa entrar",
    );
    const { count } = await adm()
      .from("interessados_cidade")
      .select("id", { count: "exact", head: true })
      .eq("email", emailLista);
    expect(count).toBe(1);
  });

  test("2. homónimas: o estado vem da pessoa", async ({ page }) => {
    await page.goto("/cidades/bom-jesus", { waitUntil: "domcontentloaded" });
    const uf = page.getByTestId("interessados-uf");
    await expect(uf).toHaveValue("");
    await page.getByTestId("interessados-email").fill(emailLista);
    await page.getByTestId("interessados-entrar").click();
    // O select é obrigatório: sem estado, nada sai.
    await expect(page.getByTestId("interessados-dentro")).toHaveCount(0);
    await uf.selectOption("RS");
    await page.getByTestId("interessados-entrar").click();
    await expect(page.getByTestId("interessados-dentro")).toBeVisible();
    const { data } = await adm()
      .from("interessados_cidade")
      .select("cidade, uf")
      .eq("email", emailLista)
      .eq("cidade", "Bom Jesus");
    expect(data).toEqual([{ cidade: "Bom Jesus", uf: "RS" }]);
  });

  // Pista 3 (#4670): a metade "inválido não apaga" não precisa do segredo e corre sempre; só a válida salta sem ele.
  const idDaLista = async () => {
    const { data } = await adm()
      .from("interessados_cidade")
      .select("id")
      .eq("email", emailLista)
      .eq("uf", "GO")
      .single();
    return (data as { id: string }).id;
  };
  const contar = async (id: string) => {
    const { count } = await adm()
      .from("interessados_cidade")
      .select("id", { count: "exact", head: true })
      .eq("id", id);
    return count;
  };

  test("3a. a saída a um toque: link inválido não apaga (página e clique único)", async ({
    page,
    request,
  }) => {
    const id = await idDaLista();
    await page.goto(`/interessados/sair?i=${id}&t=errado`, {
      waitUntil: "domcontentloaded",
    });
    await expect(page.getByRole("alert")).toContainText("não é válido");
    await expect(page.getByTestId("interessados-saiu")).toHaveCount(0);
    const r = await request.post(`/api/interessados/sair?i=${id}&t=errado`);
    expect(r.status()).toBe(400);
    expect(await contar(id)).toBe(1);
  });

  test("3b. a saída a um toque: o link válido apaga", async ({ page }) => {
    const segredo = process.env.CRON_SECRET;
    test.skip(!segredo, "Sem o segredo do servidor no ambiente do teste.");
    const id = await idDaLista();
    const t = createHmac("sha256", segredo!)
      .update(`interessados-cidade:${id}`)
      .digest("base64url");
    await page.goto(`/interessados/sair?i=${id}&t=${t}`, {
      waitUntil: "domcontentloaded",
    });
    await page.getByTestId("interessados-sair-confirmar").click();
    await expect(page.getByTestId("interessados-saiu")).toBeVisible();
    expect(await contar(id)).toBe(0);
  });

  test("4. o que os proprietários veem: cidade com estado, motivos só partilhados, sem contactos", async () => {
    const page = proprietario;
    await page.goto("/dashboard/pedidos-cidade", {
      waitUntil: "domcontentloaded",
    });
    const sem = page.locator(
      `[data-testid="pedido-dono-cartao"][data-pedido="${ids.semPartilha}"]`,
    );
    const com = page.locator(
      `[data-testid="pedido-dono-cartao"][data-pedido="${ids.comPartilha}"]`,
    );
    await expect(sem).toBeVisible();
    await expect(sem).toContainText("Uberlândia · MG");
    await expect(sem.getByTestId("pedido-motivos")).toHaveText(
      "Não partilhados",
    );
    await expect(sem.getByTestId("pedido-sem-contatos")).toContainText(
      "Sem telefone, sem e-mail e sem redes sociais",
    );
    // Partilhou saúde SEM a autorização: o dono vê só o outro motivo.
    await expect(com.getByTestId("pedido-motivos")).not.toContainText("Saúde");
    await expect(com.getByTestId("pedido-motivos")).not.toHaveText(
      "Não partilhados",
    );
  });
});
