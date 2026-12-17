import { test, expect, type Page } from "@playwright/test";
import { NO_LABORATORIO, adm, apagarContas, criarConta, entrar, novaSenha, novoSufixo } from "../fixtures/laboratorio";

/*
  T2521 — menu, tela 11 (Conta › Notificações), a AÇÃO central, de ponta a ponta (Pista 3, ordem do Gerente: cobertura
  automática das ações das telas novas da Conta): ligar e desligar um interruptor PERSISTE depois de sair e voltar.
    1. Tudo ligado por padrão. Desliga um canal de cada fonte de gravação — o push (vive no user_metadata) e o e-mail
       (profiles.notif_email) — e um tema (profiles.notif_categorias_desligadas) — e carrega em "Guardar".
    2. Sai da tela (para o Início) e volta: os três chegam DESLIGADOS, lidos do servidor; os outros seguem ligados.
    3. Liga os três de novo, "Guardar", sai e volta: os três chegam LIGADOS.
  O t2501 confere o banco logo depois do "Guardar"; este prova o que a pessoa vê ao voltar, nos dois sentidos, e cobre
  o push, que não mora em profiles. A 390 px. Unitários: src/lib/conta/tela-notificacoes.test.ts.
*/
const senha = novaSenha();
const conta = { email: `notif.t2521.${novoSufixo()}@lab.vivanomads.test`, nome: "Ana Ribeiro", role: "tenant" as const };
let id = "";
const ROTA = "/dashboard/notificacoes";
const MEXIDOS = ["notif-canal-push", "notif-canal-email", "notif-tipo-outros"] as const;
const QUIETOS = ["notif-tipo-mensagens", "notif-tipo-lembretes"] as const;

async function abrir(p: Page) {
  await p.goto(ROTA);
  await p.getByTestId("tela-notificacoes").waitFor({ timeout: 20_000 });
}

async function sairEVoltar(p: Page) {
  await p.goto("/dashboard");
  await expect(p).toHaveURL(/\/dashboard$/);
  await abrir(p);
}

async function guardar(p: Page) {
  await p.getByTestId("notif-salvar").click();
  await expect(p.getByTestId("notif-salvar-msg")).toHaveText("Preferências salvas.", { timeout: 20_000 });
}

async function estados(p: Page, testids: readonly string[], valor: "true" | "false") {
  for (const t of testids) await expect(p.getByTestId(t), `${t} = ${valor}`).toHaveAttribute("aria-checked", valor);
}

test.describe("T2521 — menu tela 11: ligar e desligar um interruptor persiste depois de sair e voltar", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório.");
  test.describe.configure({ mode: "serial", timeout: 180_000 });

  test.beforeAll(async () => {
    id = await criarConta(conta, senha);
  });
  test.afterAll(async () => {
    await apagarContas([id]);
  });

  test("390 px — desligar, guardar, sair e voltar: desligados; ligar, guardar, sair e voltar: ligados", async ({ browser }) => {
    const p = await entrar(browser, conta.email, senha);
    await p.setViewportSize({ width: 390, height: 844 });
    await abrir(p);

    // Antes: tudo ligado (o padrão da conta nova).
    await estados(p, [...MEXIDOS, ...QUIETOS], "true");

    // 1. Desligar os três e guardar.
    for (const t of MEXIDOS) await p.getByTestId(t).click();
    await estados(p, MEXIDOS, "false");
    await guardar(p);

    // 2. Sair e voltar: chegam desligados (lidos do servidor), os quietos seguem ligados.
    await sairEVoltar(p);
    await estados(p, MEXIDOS, "false");
    await estados(p, QUIETOS, "true");
    const { data } = await adm().from("profiles").select("notif_email, notif_categorias_desligadas").eq("id", id).single();
    expect(data?.notif_email).toBe(false);
    expect(data?.notif_categorias_desligadas).toEqual(["outros"]);
    const { data: u } = await adm().auth.admin.getUserById(id);
    expect((u.user?.user_metadata as { notif_push?: unknown } | undefined)?.notif_push).toBe(false);

    // Um recarregamento da própria tela também não perde nada.
    await p.reload();
    await p.getByTestId("tela-notificacoes").waitFor({ timeout: 20_000 });
    await estados(p, MEXIDOS, "false");

    // 3. Ligar os três de novo, guardar, sair e voltar: chegam ligados.
    for (const t of MEXIDOS) await p.getByTestId(t).click();
    await estados(p, MEXIDOS, "true");
    await guardar(p);
    await sairEVoltar(p);
    await estados(p, [...MEXIDOS, ...QUIETOS], "true");
    await p.context().close();
  });
});
