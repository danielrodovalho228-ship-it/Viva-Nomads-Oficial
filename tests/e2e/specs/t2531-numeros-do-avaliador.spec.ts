import { test, expect, type Locator, type Page } from "@playwright/test";
import { NO_LABORATORIO, adm, apagarContas, cnpjAleatorio, criarConta, criarImovelPronto, entrar, novaSenha, novoSufixo } from "../fixtures/laboratorio";
import { trocarPapelPeloMenu } from "../fixtures/menu-unico";

/*
  T2531 — os números do avaliador na fonte única (decisão do coordenador, 16/12; ordem do Gerente).
   • O cartão "Seu perfil público", no modo Avaliador (o do seletor do menu), mostra os números do avaliador, da fonte
     única (numerosDoPapel): "{n} imóveis avaliados", "4,8 (5 notas de proprietários)", "Na Viva desde {mês/ano}".
   • A Ana é avaliadora credenciada sem trabalhos: vê a frase do arranque a frio do avaliador (nunca a das estadias,
     nunca um zero).
   • A Bia tem 1 trabalho e 1 nota: dois pedidos com o laudo emitido do MESMO imóvel (conta uma vez), um pedido só
     "realizada" de outro imóvel (não conta) e a nota de conduta publicada de um proprietário (5/4/5 → 4,7): vê
     "1 imóvel avaliado" e "1 nota de proprietário", no singular (DA-2: a média só a partir de 5 notas; abaixo, só a
     contagem).
   • O Caio tem 5 notas de conduta publicadas, cada uma 5/4/5 (5 pedidos com o laudo emitido do mesmo imóvel): a média
     REAL lida da vistoria_conduta (4,67) chega à tela com uma casa, "4,7 (5 notas de proprietários)" — a prova de ponta
     a ponta da média do avaliador, já com a regra do DA-2 (cura da Pista 3, #4899 ponto 4, comentário 7867737766: o
     mutante que arredonda a média ao inteiro antes da tela mostraria "5,0").
   • DA-1 (Pista 4, cura (a)): "Na Viva desde" aparece uma vez no cartão (no cabeçalho), nos três modos.
  A 390 e a 1280 px. Unitários: src/lib/perfil/numeros-do-avaliador.test.ts.
*/
const senha = novaSenha();
const sufixo = novoSufixo();
const CIDADE = "Uberlândia";
const ana = { email: `ana.t2531.${sufixo}@lab.vivanomads.test`, nome: "Ana Prado", role: "tenant" as const };
const bia = { email: `bia.t2531.${sufixo}@lab.vivanomads.test`, nome: "Bia Ramos", role: "tenant" as const };
const caio = { email: `caio.t2531.${sufixo}@lab.vivanomads.test`, nome: "Caio Lima", role: "tenant" as const };
const dono = { email: `dono.t2531.${sufixo}@lab.vivanomads.test`, nome: "Davi Nunes", role: "owner" as const };
const ids: Record<string, string | undefined> = {};

const ARRANQUE_AVALIADOR = "Ainda não há imóveis avaliados na Viva. Quando você concluir a primeira avaliação, seus números aparecem aqui.";

/** Avaliador credenciado ativo (a parceria aprovada dá o modo Avaliador no menu). */
async function credenciar(chave: "ana" | "bia" | "caio", conta: { nome: string }, uid: string): Promise<string> {
  const { data: parc, error: eP } = await adm()
    .from("parceiros")
    .insert({ user_id: uid, tipo_pessoa: "pj", documento: cnpjAleatorio(), nome_publico: conta.nome, slug: `${chave}-t2531-${sufixo}`, categorias: ["vistoria"], cidades: [CIDADE] })
    .select("id")
    .single();
  if (eP) throw eP;
  ids[`parc_${chave}`] = parc.id as string;
  const { data: n } = await adm().rpc("proximo_numero_avaliador", { p_sigla: "UDI" });
  const { data: cred, error: eC } = await adm()
    .from("avaliadores_credenciamento")
    .insert({ parceiro_id: parc.id, cidade: CIDADE, numero_credenciado: n as string, status: "ativo", experiencia_link: `https://portfolio.lab.vivanomads.test/t2531-${chave}`, conduta_versao: "2026-10-23", ativado_em: new Date().toISOString() })
    .select("id")
    .single();
  if (eC) throw eC;
  return cred.id as string;
}

async function pedido(imovel: string, cred: string, status: "laudo_emitido" | "realizada"): Promise<string> {
  const { data, error } = await adm()
    .from("vistoria_pedidos")
    .insert({ property_id: imovel, owner_id: ids.dono, cidade: CIDADE, porte: "q1_2", valor_tabela: 350, status, avaliador_id: cred, designado_em: new Date().toISOString() })
    .select("id")
    .single();
  if (error) throw error;
  return (data as { id: string }).id;
}

/** O laudo emitido do pedido e a nota de conduta do proprietário, publicada (a data posta pela massa, como na t1732). */
async function laudoENota(pedidoId: string, cred: string, numero: string, nota: { pontualidade: number; cordialidade: number; cuidado: number }) {
  const agora = new Date().toISOString();
  const { error: eL } = await adm()
    .from("vistoria_laudos")
    .insert({ pedido_id: pedidoId, pedido_versao_id: pedidoId, property_id: ids.imovel, owner_id: ids.dono, avaliador_id: cred, numero, resultado: "aprovado", nivel_sustentado: "conforto", vistoriado_em: agora, teste: true });
  if (eL) throw eL;
  const { error: eK } = await adm().from("vistoria_conduta").insert({ pedido_id: pedidoId, autor: "dono", avaliador_id: cred, ...nota });
  if (eK) throw eK;
  const { error: ePub } = await adm().from("vistoria_conduta").update({ publicada_em: agora }).eq("pedido_id", pedidoId).eq("autor", "dono");
  if (ePub) throw ePub;
}

/** O Perfil no modo Avaliador (trocado no menu, como a pessoa faz). */
async function perfilDoAvaliador(p: Page, w: number) {
  await p.setViewportSize({ width: w, height: w === 390 ? 844 : 900 });
  await p.goto("/dashboard", { waitUntil: "domcontentloaded" });
  await trocarPapelPeloMenu(p, "parceiro");
  await p.goto("/dashboard/conta/perfil", { waitUntil: "domcontentloaded" });
  await expect(p.getByTestId("perfil-etiqueta-modo")).toHaveText("Perfil · Avaliador", { timeout: 30_000 });
  const cartao = p.getByTestId("seu-perfil-publico");
  await expect(cartao).toBeVisible({ timeout: 30_000 });
  return cartao;
}

/** DA-1: "Na Viva desde" uma vez só no cartão (no cabeçalho). */
async function desdeUmaVez(cartao: Locator) {
  await expect(cartao.getByTestId("perfil-numeros").or(cartao.getByTestId("perfil-numeros-arranque"))).toHaveCount(1, { timeout: 30_000 });
  expect(((await cartao.innerText()).match(/Na Viva desde/g) ?? []).length).toBe(1);
}

async function semEstouro(p: Page) {
  expect(await p.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1);
}

test.describe("T2531 — os números do avaliador na fonte única", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório.");
  test.describe.configure({ timeout: 180_000 });

  test.beforeAll(async () => {
    ids.ana = await criarConta(ana, senha);
    ids.bia = await criarConta(bia, senha);
    ids.caio = await criarConta(caio, senha);
    ids.dono = await criarConta(dono, senha);
    ids.cred_ana = await credenciar("ana", ana, ids.ana);
    ids.cred_bia = await credenciar("bia", bia, ids.bia);
    ids.cred_caio = await credenciar("caio", caio, ids.caio);
    ids.imovel = await criarImovelPronto(ids.dono, `Casa avaliada t2531 ${sufixo}`, { ativo: true });
    ids.imovel2 = await criarImovelPronto(ids.dono, `Casa por avaliar t2531 ${sufixo}`, { ativo: true });
    // A Bia: dois laudos emitidos do mesmo imóvel (1 imóvel avaliado) e um pedido só "realizada" de outro (não conta).
    const p1 = await pedido(ids.imovel, ids.cred_bia, "laudo_emitido");
    await pedido(ids.imovel, ids.cred_bia, "laudo_emitido");
    await pedido(ids.imovel2, ids.cred_bia, "realizada");
    const agora = new Date().toISOString();
    const { error: eL } = await adm()
      .from("vistoria_laudos")
      .insert({ pedido_id: p1, pedido_versao_id: p1, property_id: ids.imovel, owner_id: ids.dono, avaliador_id: ids.cred_bia, numero: `VN-LD-T2531-${sufixo}`.toUpperCase(), resultado: "aprovado", nivel_sustentado: "conforto", vistoriado_em: agora, teste: true });
    if (eL) throw eL;
    // A nota de conduta do proprietário (5/4/5 → 4,7), publicada (a data posta pela massa, como na t1732).
    const { error: eK } = await adm().from("vistoria_conduta").insert({ pedido_id: p1, autor: "dono", avaliador_id: ids.cred_bia, pontualidade: 5, cordialidade: 4, cuidado: 5 });
    if (eK) throw eK;
    const { error: ePub } = await adm().from("vistoria_conduta").update({ publicada_em: agora }).eq("pedido_id", p1).eq("autor", "dono");
    if (ePub) throw ePub;
    // O Caio: 5 notas de conduta publicadas, cada uma 5/4/5 (média real 14/3 = 4,67 → "4,7"), cada uma no seu pedido
    // com o laudo emitido (a 0324 só aceita a nota depois do laudo; uma por pedido e autor), todos do mesmo imóvel.
    for (let k = 1; k <= 5; k++) {
      const pk = await pedido(ids.imovel, ids.cred_caio, "laudo_emitido");
      await laudoENota(pk, ids.cred_caio, `VN-LD-T2531-C${k}-${sufixo}`.toUpperCase(), { pontualidade: 5, cordialidade: 4, cuidado: 5 });
    }
  });

  test.afterAll(async () => {
    const imoveis = [ids.imovel, ids.imovel2].filter((x): x is string => !!x);
    if (imoveis.length) {
      await adm().from("vistoria_laudos").delete().in("property_id", imoveis);
      await adm().from("vistoria_pedidos").delete().in("property_id", imoveis);
    }
    const creds = [ids.cred_ana, ids.cred_bia, ids.cred_caio].filter((x): x is string => !!x);
    if (creds.length) {
      await adm().from("vistoria_designacoes").delete().in("avaliador_id", creds);
      await adm().from("avaliadores_credenciamento").delete().in("id", creds);
    }
    const parcs = [ids.parc_ana, ids.parc_bia, ids.parc_caio].filter((x): x is string => !!x);
    if (parcs.length) await adm().from("parceiros").delete().in("id", parcs);
    if (imoveis.length) await adm().from("properties").delete().in("id", imoveis);
    await apagarContas([ids.ana, ids.bia, ids.caio, ids.dono]);
  });

  for (const w of [390, 1280] as const) {
    test(`a ${w} px: a avaliadora sem trabalhos vê a frase do arranque a frio do avaliador`, async ({ browser }) => {
      const p = await entrar(browser, ana.email, senha);
      const cartao = await perfilDoAvaliador(p, w);
      const arranque = cartao.getByTestId("perfil-numeros-arranque");
      await expect(arranque).toHaveText(ARRANQUE_AVALIADOR, { timeout: 30_000 });
      await expect(arranque).toHaveAttribute("data-modo", "parceiro");
      await expect(cartao.getByTestId("perfil-numeros")).toHaveCount(0);
      // Nunca a frase das estadias, nunca um zero.
      await expect(cartao).not.toContainText("Ainda não há estadias concluídas");
      await expect(cartao).not.toContainText(/(^|\s)0 (imóve|nota|estadia)/);
      await desdeUmaVez(cartao);
      await semEstouro(p);
      await p.context().close();
    });

    test(`a ${w} px: com 1 trabalho e 1 nota, '1 imóvel avaliado' e '1 nota de proprietário' (sem a média, DA-2)`, async ({ browser }) => {
      const p = await entrar(browser, bia.email, senha);
      const cartao = await perfilDoAvaliador(p, w);
      const numeros = cartao.getByTestId("perfil-numeros");
      await expect(numeros).toHaveAttribute("data-modo", "parceiro", { timeout: 30_000 });
      await expect(numeros.locator('[data-numero="avaliados"]')).toHaveText("1 imóvel avaliado");
      // Asserção alterada (DA-2): com 1 nota, abaixo de MINIMO_AVALIACOES_PARA_MEDIA (5), só a contagem, sem a média 4,7.
      await expect(numeros.locator('[data-numero="notas"]')).toHaveText("1 nota de proprietário");
      // Asserção alterada (DA-1, Pista 4, cura (a)): o "desde" não entra na lista (o cabeçalho do cartão já o diz).
      await expect(numeros.locator('[data-numero="desde"]')).toHaveCount(0);
      await expect(numeros.locator("li")).toHaveCount(2);
      await desdeUmaVez(cartao);
      await expect(cartao.getByTestId("perfil-numeros-arranque")).toHaveCount(0);
      await semEstouro(p);
      await p.context().close();
    });

    test(`a ${w} px: com 5 notas (5/4/5), a média real da base chega à tela: '4,7 (5 notas de proprietários)'`, async ({ browser }) => {
      // Cura da Pista 3 (#4899, ponto 4): a prova de ponta a ponta da média do avaliador lida da vistoria_conduta, que o
      // t2531 tinha com a Bia ("4,7 (1 nota de proprietário)") e o DA-2 tirou (abaixo de 5 notas, só a contagem).
      const p = await entrar(browser, caio.email, senha);
      const cartao = await perfilDoAvaliador(p, w);
      const numeros = cartao.getByTestId("perfil-numeros");
      await expect(numeros).toHaveAttribute("data-modo", "parceiro", { timeout: 30_000 });
      await expect(numeros.locator('[data-numero="notas"]')).toHaveText("4,7 (5 notas de proprietários)");
      await expect(numeros.locator('[data-numero="avaliados"]')).toHaveText("1 imóvel avaliado");
      await semEstouro(p);
      await p.context().close();
    });

    test(`a ${w} px: DA-1 — 'Na Viva desde' uma vez no cartão nos três modos`, async ({ browser }) => {
      // Avaliador e morador (a Bia), proprietário (o Davi, dono dos imóveis).
      const p = await entrar(browser, bia.email, senha);
      await desdeUmaVez(await perfilDoAvaliador(p, w));
      await p.goto("/dashboard", { waitUntil: "domcontentloaded" });
      await trocarPapelPeloMenu(p, "morador");
      await p.goto("/dashboard/conta/perfil", { waitUntil: "domcontentloaded" });
      await expect(p.getByTestId("perfil-etiqueta-modo")).toHaveText("Perfil · Morador", { timeout: 30_000 });
      await desdeUmaVez(p.getByTestId("seu-perfil-publico"));
      await p.context().close();
      const d = await entrar(browser, dono.email, senha);
      await d.setViewportSize({ width: w, height: w === 390 ? 844 : 900 });
      await d.goto("/dashboard", { waitUntil: "domcontentloaded" });
      await trocarPapelPeloMenu(d, "proprietario");
      await d.goto("/dashboard/conta/perfil", { waitUntil: "domcontentloaded" });
      await expect(d.getByTestId("perfil-etiqueta-modo")).toHaveText("Perfil · Proprietário", { timeout: 30_000 });
      await desdeUmaVez(d.getByTestId("seu-perfil-publico"));
      await d.context().close();
    });
  }
});
