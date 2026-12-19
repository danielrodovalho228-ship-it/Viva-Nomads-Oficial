import { test, expect, type Page } from "@playwright/test";
import { NO_LABORATORIO, adm, apagarContas, criarConta, entrar, novaSenha, novoSufixo } from "../fixtures/laboratorio";

/*
  T2522 — menu, tela 5 (Ferramentas do morador › Minhas verificações), a AÇÃO central, de ponta a ponta (Pista 3,
  ordem do Gerente: cobertura automática das ações das telas novas da Conta): o caminho de CONFIRMAR muda o estado e a
  tela mostra o estado novo.
    1. Sem laudo: a identidade está "Por confirmar", com "Confirmar" na própria linha e sem validade.
       A pessoa segue o "Confirmar" → /dashboard/verificacao → faz a verificação (no laboratório a CAF é simulada:
       laudo verde, gravado em tenant_verifications) → volta à tela 5: "Confirmada", tom "ok", sem "Confirmar", e a
       validade "até MM/AAAA" (12 meses, CAF_VALIDADE_MESES).
    2. Com o laudo vencido: "Vencida", tom de atenção, "Confirmar" → a mesma verificação → volta "Confirmada", com a
       validade nova.
  O t2499 prova a tela com o laudo já gravado pelo banco; este prova o caminho da pessoa. A 390 px.
  Asserções alteradas (item 54 (c), ronda de prova das 03h do Gerente, 19/12): a linha da identidade e a validade da tela
  Selos do perfil ficam atrás da chave §34 IDENTIDADE_FORNECEDOR_CONTRATADO (desligada na prévia e no laboratório), como
  em Documentos (t2502): a tela não promete um selo que o perfil não mostra. A verificação segue pelo mesmo fluxo
  (/dashboard/verificacao), e a prova passa a ser: o fluxo confirma (o estado muda e o laudo fica gravado), e a tela
  Selos continua sem a linha nem a validade, antes e depois.
  O telefone e o e-mail não têm caminho a cobrir aqui: ver a nota no fim do ficheiro.
  Unitários: src/lib/verificacoes/minhas-verificacoes.test.ts.
*/
const senha = novaSenha();
const sufixo = novoSufixo();
const ana = { email: `ana.t2522.${sufixo}@lab.vivanomads.test`, nome: "Ana Ribeiro", role: "tenant" as const };
const bia = { email: `bia.t2522.${sufixo}@lab.vivanomads.test`, nome: "Bia Souza", role: "tenant" as const };
const ids: { ana?: string; bia?: string } = {};
const ROTA = "/dashboard/verificacoes";

/** A validade que a tela deve mostrar: o laudo gravado agora vale 12 meses. Tolera a virada de mês durante a corrida. */
function mesesPossiveis(): string[] {
  const fmt = (d: Date) => d.toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo", month: "2-digit", year: "numeric" });
  const agora = new Date();
  const a = new Date(agora);
  a.setMonth(a.getMonth() + 12);
  const b = new Date(agora.getTime() + 86_400_000);
  b.setMonth(b.getMonth() + 12);
  return [...new Set([fmt(a), fmt(b)])];
}

async function confirmarPeloCaminho(p: Page) {
  // Asserção alterada (item 54 (c)): sem a linha da identidade na tela Selos (chave §34 desligada), a pessoa chega à
  // tela do fluxo pelo endereço dela; a verificação (simulada no laboratório) faz-se ali, como antes.
  await p.goto("/dashboard/verificacao");
  await expect(p).toHaveURL(/\/dashboard\/verificacao(\?|$)/, { timeout: 20_000 });
  const botao = p.getByTestId("verificacao-teste-verificar");
  await expect(botao).toBeVisible({ timeout: 25_000 });
  await botao.click();
  await expect(p.getByTestId("verificacao-teste-laudo")).toBeVisible({ timeout: 25_000 });
  await expect(p.getByTestId("identidade-estado")).toHaveAttribute("data-estado", "confirmada", { timeout: 25_000 });
}

async function confereConfirmada(p: Page, tenantId: string) {
  // Asserção alterada (item 54 (c)): o estado novo prova-se pelo laudo gravado, com a validade de 12 meses (antes, pela
  // pílula "Confirmada" e pelo "até MM/AAAA" da tela Selos); e a tela Selos não mostra a identidade nem a validade.
  const { data, error } = await adm().from("tenant_verifications").select("valid_until").eq("tenant_id", tenantId).order("valid_until", { ascending: false }).limit(1);
  expect(error).toBeNull();
  const ate = new Date(String(data?.[0]?.valid_until)).toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo", month: "2-digit", year: "numeric" });
  expect(mesesPossiveis()).toContain(ate);
  await semIdentidadeNosSelos(p);
}

/** Item 54 (c): a tela Selos carregada, sem a linha da identidade nem a validade (chave §34 desligada). */
async function semIdentidadeNosSelos(p: Page) {
  await p.goto(ROTA);
  await expect(p.getByTestId("verificacoes-email")).toBeVisible({ timeout: 20_000 });
  await expect(p.getByTestId("verificacoes-identidade")).toHaveCount(0);
  await expect(p.getByTestId("verificacoes-validade")).toHaveCount(0);
  await expect(p.getByTestId("verificacoes-para-que")).not.toContainText("identidade");
}

test.describe("T2522 — menu tela 5: confirmar a identidade muda o estado e a tela mostra o estado novo", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório.");
  test.describe.configure({ mode: "serial", timeout: 180_000 });

  test.beforeAll(async () => {
    ids.ana = await criarConta(ana, senha);
    ids.bia = await criarConta(bia, senha);
    // A verificação simulada é de conta de teste (is_teste), como no t2365.
    const { error } = await adm().from("profiles").update({ is_teste: true }).in("id", [ids.ana, ids.bia]);
    if (error) throw error;
    await adm().from("tenant_verifications").delete().in("tenant_id", [ids.ana, ids.bia]);
    const vencida = new Date(Date.now() - 10 * 86_400_000).toISOString();
    const { error: ev } = await adm()
      .from("tenant_verifications")
      .insert({ tenant_id: ids.bia, caf_result: { identity: true, document: true, liveness: true, light: "green", simulado: true }, traffic_light: "green", valid_until: vencida });
    if (ev) throw ev;
  });
  test.afterAll(async () => {
    await adm().from("tenant_verifications").delete().in("tenant_id", [ids.ana, ids.bia].filter(Boolean) as string[]);
    await apagarContas([ids.ana, ids.bia]);
  });

  test("390 px — por confirmar → Confirmar → verificação → volta Confirmada, com a validade", async ({ browser }) => {
    const p = await entrar(browser, ana.email, senha);
    await p.setViewportSize({ width: 390, height: 844 });
    // Asserção alterada (item 54 (c)): antes, "Por confirmar" com "Confirmar" na linha; agora, nenhuma linha da identidade.
    await semIdentidadeNosSelos(p);

    await confirmarPeloCaminho(p);
    // Mudou o estado: o laudo ficou gravado.
    const { count } = await adm().from("tenant_verifications").select("tenant_id", { count: "exact", head: true }).eq("tenant_id", ids.ana!);
    expect(count).toBeGreaterThan(0);

    await confereConfirmada(p, ids.ana!);
    await p.context().close();
  });

  test("390 px — vencida → Confirmar → verificação → volta Confirmada, com a validade nova", async ({ browser }) => {
    const p = await entrar(browser, bia.email, senha);
    await p.setViewportSize({ width: 390, height: 844 });
    // Asserção alterada (item 54 (c)): antes, "Vencida" com o tom de atenção; agora, nenhuma linha da identidade.
    await semIdentidadeNosSelos(p);

    await confirmarPeloCaminho(p);
    await confereConfirmada(p, ids.bia!);
    await p.context().close();
  });
});

/*
  Sem cobertura possível hoje, nesta tela (dito no veredito):
  - Telefone: com a chave SMS_ATIVO desligada (o padrão), a linha não tem caminho ("a confirmação por SMS ainda não está
    aberta") — não há ação para provar. Com a chave ligada, o caminho é o envio de SMS, que o laboratório não recebe.
  - E-mail: a conta do laboratório nasce com o e-mail confirmado (email_confirm), e o caminho real é abrir o link do
    e-mail de confirmação do Supabase Auth, fora da aplicação.
*/
