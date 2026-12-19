import { test, expect, type Page } from "@playwright/test";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { criteriosDaAvaliacao } from "../fixtures/avaliacao-criterios";
import { CHAVE_ANON, NO_LABORATORIO, URL_SUPABASE, adm, apagarContas, criarAdmin, criarConta, criarImovelPronto, liberarLimiteLogin, liberarLimiteLoginIp, novaSenha, novoSufixo } from "../fixtures/laboratorio";
import { gerarCodigoTotp } from "../fixtures/totp";

/**
 * T2608 — decisão do coordenador (19/12, Dúvida 1 do #4902): «Um texto escondido ou removido pela equipe sai na hora,
 * pela invalidação da tag no momento da decisão, e nunca espera os 60 s.» A prova pedida: a equipe tira a avaliação do
 * ar e, logo a seguir, a página pública do anúncio já não mostra o texto e a /buscar já não conta a avaliação na nota
 * do anúncio — sem esperar nem recarregar em ciclo. A página do anúncio é desenhada a cada pedido (lê a sessão); o que
 * fica guardado 60 s é a nota e a contagem na cache da /buscar (§28): é aí que a invalidação na decisão se prova
 * (sem o updateTag, a contagem antiga volta da cache). Só no laboratório: as contas, o anúncio, o contrato, as avaliações e o pedido de revisão nascem aqui e
 * saem no fim.
 */
const sufixo = novoSufixo();
const senha = novaSenha();
const marca = `Texto que a equipe tira do ar ${sufixo}`;
const contas = {
  dono: { email: `dono.t2608.${sufixo}@lab.vivanomads.test`, nome: "Dono Revisão" },
  morador: { email: `morador.t2608.${sufixo}@lab.vivanomads.test`, nome: "Morador Revisão" },
  equipe: { email: `equipe.t2608.${sufixo}@lab.vivanomads.test`, nome: "Equipe Revisão" },
};
const ids: { dono?: string; morador?: string; equipe?: string; imovel?: string; contrato?: string; revisao?: string } = {};

async function sessao(email: string): Promise<SupabaseClient> {
  const sb = createClient(URL_SUPABASE!, CHAVE_ANON!, { auth: { persistSession: false } });
  const { error } = await sb.auth.signInWithPassword({ email, password: senha });
  if (error) throw new Error(`Login de ${email} falhou: ${error.message}`);
  return sb;
}

// A equipe entra com as duas etapas (o admin exige): o mesmo caminho do T2117.
let segredoTotp = "";
async function entrarEquipe(page: Page) {
  const email = contas.equipe.email;
  await liberarLimiteLogin(email);
  await liberarLimiteLoginIp();
  await page.goto("/auth?senha=1", { waitUntil: "domcontentloaded" });
  const campoEmail = page.locator('input[name="email"], input[type="email"]').first();
  const campoSenha = page.locator('input[name="password"], input[type="password"]').first();
  await expect(async () => {
    if (/verificar-codigo|\/dashboard|\/admin/.test(page.url())) return;
    if ((await campoEmail.inputValue({ timeout: 5_000 })) !== email) await campoEmail.fill(email, { timeout: 5_000 });
    if ((await campoSenha.inputValue({ timeout: 5_000 })) !== senha) await campoSenha.fill(senha, { timeout: 5_000 });
    await page.locator("form").getByRole("button", { name: /^entrar$/i }).click({ timeout: 5_000 });
    await page.waitForURL(/verificar-codigo|\/dashboard|\/admin/, { timeout: 15_000 });
  }).toPass({ timeout: 50_000 });
  await page.goto("/admin", { waitUntil: "domcontentloaded" });
  if (/verificar-codigo/.test(page.url())) {
    await page.locator("#codigo-2fa").fill(gerarCodigoTotp(segredoTotp));
    await page.getByRole("button", { name: /confirmar e entrar/i }).click();
    await page.waitForURL(/\/admin(?!.*verificar)/, { timeout: 30_000 });
  }
}

test.describe("T2608 — a avaliação que a equipe tira do ar sai na hora da página pública", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório (cria e apaga contas, anúncio, contrato e avaliações).");
  test.describe.configure({ mode: "serial", timeout: 150_000 });

  test.beforeAll(async () => {
    ids.dono = await criarConta({ ...contas.dono, role: "owner" }, senha);
    ids.morador = await criarConta({ ...contas.morador, role: "tenant" }, senha);
    ids.equipe = await criarAdmin(contas.equipe.email, contas.equipe.nome, senha);
    {
      const c = await sessao(contas.equipe.email);
      const { data: fator, error: eEnroll } = await c.auth.mfa.enroll({ factorType: "totp", friendlyName: "t2608" });
      if (eEnroll) throw eEnroll;
      segredoTotp = fator!.totp.secret;
      const { data: desafio } = await c.auth.mfa.challenge({ factorId: fator!.id });
      const { error: eVer } = await c.auth.mfa.verify({ factorId: fator!.id, challengeId: desafio!.id, code: gerarCodigoTotp(segredoTotp) });
      if (eVer) throw eVer;
    }
    ids.imovel = await criarImovelPronto(ids.dono, `Revisão de avaliação ${sufixo} — laboratório`, { ativo: true });
    const { data: ct, error: eCt } = await adm()
      .from("contratos")
      .insert({
        property_id: ids.imovel, tenant_id: ids.morador, owner_plan: "essential", faixa: "temporada", prazo_total_dias: 60,
        aluguel_mensal: 3000, tamanho_bloco_meses: 2, comissao_percent: 0.08, comissao_valor: 240, qtd_ocupantes: 1,
        status: "concluido", garantia: "caucao", encerrado_em: new Date(Date.now() - 24 * 3600_000).toISOString(),
      })
      .select("id")
      .single();
    if (eCt) throw new Error(`Contrato: ${eCt.message}`);
    ids.contrato = ct!.id as string;
    // As duas partes avaliam (às cegas) → a do morador sobre o dono fica publicada.
    const morador = await sessao(contas.morador.email);
    const dono = await sessao(contas.dono.email);
    const a1 = await morador.from("avaliacoes").insert({ ...criteriosDaAvaliacao("inquilino"), contrato_id: ids.contrato, alvo_id: ids.dono, papel_autor: "inquilino", nota_geral: 4, comentario_publico: marca, status: "enviada" });
    if (a1.error) throw new Error(`Avaliação do morador: ${a1.error.message}`);
    const a2 = await dono.from("avaliacoes").insert({ ...criteriosDaAvaliacao("proprietario"), contrato_id: ids.contrato, alvo_id: ids.morador, papel_autor: "proprietario", nota_geral: 5, status: "enviada" });
    if (a2.error) throw new Error(`Avaliação do dono: ${a2.error.message}`);
    const { data: av } = await adm().from("avaliacoes").select("id, status").eq("contrato_id", ids.contrato).eq("alvo_id", ids.dono).single();
    expect(av!.status, "a avaliação do morador está publicada").toBe("publicada");
    const rev = await dono.from("avaliacao_contestacoes").insert({ avaliacao_id: av!.id, motivo: "fato_falso", detalhe: "O comentário cita um fato que não aconteceu, tenho comprovação" }).select("id").single();
    if (rev.error) throw new Error(`Pedido de revisão: ${rev.error.message}`);
    ids.revisao = rev.data!.id as string;
  });

  test.afterAll(async () => {
    if (ids.contrato) await adm().from("contratos").delete().eq("id", ids.contrato);
    await apagarContas([ids.equipe, ids.morador, ids.dono]);
  });

  test("a equipe tira do ar → logo a seguir, a página do anúncio já não mostra o texto e a /buscar já não a conta", async ({ browser, page, request }) => {
    // O cartão da busca não desenha a nota: lê-se o dado que o servidor manda à página (como o T2604 b).
    const contadasUma = async () => ((await (await request.get("/buscar")).text()).match(/reviewCount\\":1[,}]/g) ?? []).length;
    await page.goto("/buscar");
    await expect(page.locator(`[data-testid="card-resultado"][data-id="${ids.imovel}"]`)).toBeVisible({ timeout: 15_000 });
    await contadasUma();
    const base = await contadasUma(); // quente, com a avaliação a contar na nota do anúncio
    expect(base, "o anúncio do laboratório entra com uma avaliação").toBeGreaterThan(0);

    const anuncio = `/imoveis/${ids.imovel}`;
    const texto = () => page.getByTestId("avaliacao-real").filter({ hasText: marca });
    // A página guardada (ISR de 60 s) com o texto: duas visitas, a segunda já da versão guardada.
    await expect(async () => {
      await page.goto(anuncio, { waitUntil: "domcontentloaded" });
      await expect(texto()).toBeVisible({ timeout: 4_000 });
    }).toPass({ intervals: [1_000, 3_000, 5_000], timeout: 90_000 });
    await page.goto(anuncio, { waitUntil: "domcontentloaded" });
    await expect(texto()).toBeVisible();

    const equipe = await (await browser.newContext()).newPage();
    try {
      await entrarEquipe(equipe);
      await equipe.goto("/admin/pendencias?filtro=avaliacoes_contestadas", { waitUntil: "domcontentloaded" });
      const just = equipe.locator(`#just-${ids.revisao}`);
      await expect(just).toBeVisible({ timeout: 20_000 });
      await just.fill("O comentário cita um fato que não aconteceu; tirado do ar pela equipe.");
      const bloco = equipe.getByTestId("decidir-revisao-avaliacao").filter({ has: just });
      await bloco.getByRole("button", { name: "Tirar do ar" }).click();
      await expect.poll(async () => (await adm().from("avaliacao_contestacoes").select("status").eq("id", ids.revisao!).single()).data?.status, { timeout: 20_000 }).toBe("removida");
    } finally {
      await equipe.context().close();
    }

    // Logo a seguir, uma só visita a cada página (nunca espera os 60 s): a /buscar já não conta a avaliação…
    expect(await contadasUma(), "a cache da /buscar foi invalidada na decisão").toBe(base - 1);
    // …e a página do anúncio já não mostra o texto.
    await page.goto(anuncio, { waitUntil: "domcontentloaded" });
    await expect(page.locator("main")).toBeVisible();
    await expect(texto()).toHaveCount(0);
  });
});
