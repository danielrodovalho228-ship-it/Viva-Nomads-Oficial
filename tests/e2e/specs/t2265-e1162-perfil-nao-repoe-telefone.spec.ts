import { test, expect, type Page } from "@playwright/test";
import { NO_LABORATORIO, TELEFONE_LAB, adm, apagarContas, criarConta, entrar, novaSenha, novoSufixo } from "../fixtures/laboratorio";

/*
  T2265 — E1162: cada tela grava só o que mostra. O Perfil não mostra o telefone; antes, ao guardar, repunha o telefone lido
  quando a página abriu (e, com a conta sem telefone, apagava o que a pessoa tinha posto em Dados entretanto). Contas próprias
  (não partilham o telefone com a t17). 390 px. Só no laboratório.
*/
const senha = novaSenha();
const sufixo = novoSufixo();
const comTel = { email: `tel.t2265.${sufixo}@lab.vivanomads.test`, nome: "Rita Telefone Antigo", role: "tenant" as const };
const semTel = { email: `semtel.t2265.${sufixo}@lab.vivanomads.test`, nome: "Sara Sem Telefone", role: "tenant" as const };
const ids: Record<string, string> = {};
const TELEFONE_B = "(34) 99999-2265";

async function abrir(page: Page, rota: string) {
  await page.goto(rota, { waitUntil: "domcontentloaded" });
  await page.waitForLoadState("networkidle", { timeout: 10_000 }).catch(() => {});
}

async function telefoneEmDados(page: Page, telefone: string) {
  await abrir(page, "/dashboard/conta/dados");
  const tel = page.getByLabel("Telefone");
  await expect(tel).toBeEditable({ timeout: 15_000 });
  await tel.fill(telefone);
  await page.getByTestId("dados-salvar").click();
  await expect(page.getByText("Dados salvos.")).toBeVisible();
}

async function guardarPerfil(page: Page, nome: string) {
  await page.bringToFront();
  await page.getByTestId("perfil-nome").fill(nome);
  await page.getByTestId("perfil-salvar-celular").click();
  await expect(page.getByTestId("perfil-salvar-msg")).toHaveText("Alterações salvas.", { timeout: 20_000 });
}

async function lerPerfil(id: string) {
  const { data, error } = await adm().from("profiles").select("full_name, phone").eq("id", id).single();
  if (error) throw error;
  return data as { full_name: string; phone: string | null };
}

test.describe("T2265 — E1162: guardar o Perfil não repõe nem apaga o telefone", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório.");
  test.describe.configure({ mode: "serial", timeout: 180_000 });

  test.beforeAll(async () => {
    ids.comTel = await criarConta(comTel, senha);
    ids.semTel = await criarConta(semTel, senha);
    await adm().from("profiles").update({ phone: null }).eq("id", ids.semTel);
  });
  test.afterAll(async () => {
    await apagarContas([ids.comTel, ids.semTel]);
  });

  test("telefone A, Perfil aberto, telefone B em Dados, guardar o Perfil: fica B e o nome novo", async ({ browser }) => {
    expect((await lerPerfil(ids.comTel)).phone).toBe(TELEFONE_LAB);
    const perfil = await entrar(browser, comTel.email, senha);
    await abrir(perfil, "/dashboard/conta/perfil");
    await expect(perfil.getByTestId("perfil-nome")).toHaveValue(comTel.nome, { timeout: 15_000 });

    const dados = await perfil.context().newPage();
    await telefoneEmDados(dados, TELEFONE_B);

    await guardarPerfil(perfil, "Rita Telefone Novo");
    expect(await lerPerfil(ids.comTel)).toEqual({ full_name: "Rita Telefone Novo", phone: TELEFONE_B });

    await abrir(dados, "/dashboard/conta/dados");
    await expect(dados.getByLabel("Telefone")).toHaveValue(TELEFONE_B, { timeout: 15_000 });
    await expect(dados.getByLabel("Nome completo")).toHaveValue("Rita Telefone Novo");
    await perfil.context().close();
  });

  test("conta sem telefone, telefone posto em Dados, guardar o Perfil: o telefone fica", async ({ browser }) => {
    expect((await lerPerfil(ids.semTel)).phone).toBeNull();
    const perfil = await entrar(browser, semTel.email, senha);
    await abrir(perfil, "/dashboard/conta/perfil");
    await expect(perfil.getByTestId("perfil-nome")).toHaveValue(semTel.nome, { timeout: 15_000 });

    const dados = await perfil.context().newPage();
    await telefoneEmDados(dados, TELEFONE_B);

    await guardarPerfil(perfil, "Sara Com Telefone");
    expect(await lerPerfil(ids.semTel)).toEqual({ full_name: "Sara Com Telefone", phone: TELEFONE_B });
    await perfil.context().close();
  });
});
