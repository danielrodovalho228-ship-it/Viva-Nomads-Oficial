import { test, expect, type Page } from "@playwright/test";
import { NO_LABORATORIO, adm, apagarContas, cnpjAleatorio, criarConta, criarImovelPronto, entrar, novaSenha, novoSufixo } from "../fixtures/laboratorio";
import { trocarPapelPeloMenu } from "../fixtures/menu-unico";

/*
  T2532 — §83 (decisão do coordenador, 19/12/2026; falha B): a média do avaliador conta as NOTAS dos proprietários, a
  mesma coisa de que faz a média, e aparece só com 5 ou mais notas, igual no público e no cartão do perfil.
   • A 0424 corre no banco do laboratório: as duas funções públicas expõem notas_conduta (lido aqui pela própria rpc).
   • A Eva tem 5 laudos (5 imóveis) e 1 nota publicada (5/4/5): nenhuma média em lado nenhum — a página pública diz
     "A nota aparece a partir de 5 notas de proprietários." e o cartão "Seu perfil público" diz "1 nota de proprietário".
   • O Caio tem 5 laudos (os mesmos 5 imóveis) e 5 notas publicadas (5/4/5 → 4,67): a mesma média, com o mesmo rótulo,
     nos dois sítios — "4,7 (5 notas de proprietários)".
   • Os laudos: «5 imóveis avaliados», nos dois sítios.
  A 390 e a 1280 px. Unitários: src/lib/vistoria/notas-do-avaliador-0424.test.ts; a migração:
  tests/migracoes/notas-conduta-publicas-0424.test.ts.
*/
const senha = novaSenha();
const sufixo = novoSufixo();
const CIDADE = "Uberlândia";
const eva = { email: `eva.t2532.${sufixo}@lab.vivanomads.test`, nome: "Eva Matos", role: "tenant" as const };
const caio = { email: `caio.t2532.${sufixo}@lab.vivanomads.test`, nome: "Caio Reis", role: "tenant" as const };
const dono = { email: `dono.t2532.${sufixo}@lab.vivanomads.test`, nome: "Davi Souto", role: "owner" as const };
const ids: Record<string, string | undefined> = {};
const numeros: Record<"eva" | "caio", string> = { eva: "", caio: "" };
const imoveis: string[] = [];
const NOTA = { pontualidade: 5, cordialidade: 4, cuidado: 5 };

async function credenciar(chave: "eva" | "caio", conta: { nome: string }, uid: string): Promise<string> {
  const { data: parc, error: eP } = await adm()
    .from("parceiros")
    .insert({ user_id: uid, tipo_pessoa: "pj", documento: cnpjAleatorio(), nome_publico: conta.nome, slug: `${chave}-t2532-${sufixo}`, categorias: ["vistoria"], cidades: [CIDADE] })
    .select("id")
    .single();
  if (eP) throw eP;
  ids[`parc_${chave}`] = parc.id as string;
  const { data: n } = await adm().rpc("proximo_numero_avaliador", { p_sigla: "UDI" });
  numeros[chave] = n as string;
  const { data: cred, error: eC } = await adm()
    .from("avaliadores_credenciamento")
    .insert({ parceiro_id: parc.id, cidade: CIDADE, numero_credenciado: n as string, status: "ativo", experiencia_link: `https://portfolio.lab.vivanomads.test/t2532-${chave}`, conduta_versao: "2026-10-23", ativado_em: new Date().toISOString() })
    .select("id")
    .single();
  if (eC) throw eC;
  return cred.id as string;
}

/** Um pedido com o laudo emitido (status e registo do laudo) e, se pedido, a nota publicada do proprietário. */
async function laudo(imovel: string, cred: string, numero: string, comNota: boolean) {
  const agora = new Date().toISOString();
  const { data: ped, error: eP } = await adm()
    .from("vistoria_pedidos")
    .insert({ property_id: imovel, owner_id: ids.dono, cidade: CIDADE, porte: "q1_2", valor_tabela: 350, status: "laudo_emitido", avaliador_id: cred, designado_em: agora })
    .select("id")
    .single();
  if (eP) throw eP;
  const pedidoId = (ped as { id: string }).id;
  const { error: eL } = await adm()
    .from("vistoria_laudos")
    .insert({ pedido_id: pedidoId, pedido_versao_id: pedidoId, property_id: imovel, owner_id: ids.dono, avaliador_id: cred, numero, resultado: "aprovado", nivel_sustentado: "conforto", vistoriado_em: agora, teste: true });
  if (eL) throw eL;
  if (!comNota) return;
  const { error: eK } = await adm().from("vistoria_conduta").insert({ pedido_id: pedidoId, autor: "dono", avaliador_id: cred, ...NOTA });
  if (eK) throw eK;
  const { error: ePub } = await adm().from("vistoria_conduta").update({ publicada_em: agora }).eq("pedido_id", pedidoId).eq("autor", "dono");
  if (ePub) throw ePub;
}

/** O cartão "Seu perfil público" no modo Avaliador (trocado no menu, como a pessoa faz). */
async function cartaoDoAvaliador(p: Page, w: number) {
  await p.setViewportSize({ width: w, height: w === 390 ? 844 : 900 });
  await p.goto("/dashboard", { waitUntil: "domcontentloaded" });
  await trocarPapelPeloMenu(p, "parceiro");
  await p.goto("/dashboard/conta/perfil", { waitUntil: "domcontentloaded" });
  await expect(p.getByTestId("perfil-etiqueta-modo")).toHaveText("Perfil · Avaliador", { timeout: 30_000 });
  const numerosDoCartao = p.getByTestId("seu-perfil-publico").getByTestId("perfil-numeros");
  await expect(numerosDoCartao).toHaveAttribute("data-modo", "parceiro", { timeout: 30_000 });
  return numerosDoCartao;
}

/** A página pública do avaliador, sem sessão. */
async function paginaPublica(p: Page, w: number, numero: string) {
  await p.setViewportSize({ width: w, height: w === 390 ? 844 : 900 });
  await p.goto(`/avaliadores/${numero}`, { waitUntil: "domcontentloaded" });
  await expect(p.getByTestId("avaliador-numero")).toHaveText(numero, { timeout: 30_000 });
  return p.getByTestId("avaliador-avaliacoes");
}

test.describe("T2532 — a média do avaliador conta as notas, igual no público e no cartão", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório.");
  // Em série: com fullyParallel, o mesmo worker corria o afterAll depois dos casos de 390 e o beforeAll outra vez para os
  // de 1280, e a lista de imóveis (do módulo) ainda guardava os 5 já apagados (FK em vistoria_pedidos, lab-critico).
  test.describe.configure({ mode: "serial", timeout: 240_000 });

  test.beforeAll(async () => {
    imoveis.length = 0;
    ids.eva = await criarConta(eva, senha);
    ids.caio = await criarConta(caio, senha);
    ids.dono = await criarConta(dono, senha);
    ids.cred_eva = await credenciar("eva", eva, ids.eva);
    ids.cred_caio = await credenciar("caio", caio, ids.caio);
    for (let k = 1; k <= 5; k++) imoveis.push(await criarImovelPronto(ids.dono, `Casa ${k} t2532 ${sufixo}`, { ativo: true }));
    for (let k = 0; k < 5; k++) {
      // A Eva: 5 laudos, só o primeiro com a nota do proprietário. O Caio: 5 laudos, cada um com a nota.
      await laudo(imoveis[k], ids.cred_eva, `VN-LD-T2532-E${k}-${sufixo}`.toUpperCase(), k === 0);
      await laudo(imoveis[k], ids.cred_caio, `VN-LD-T2532-C${k}-${sufixo}`.toUpperCase(), true);
    }
  });

  test.afterAll(async () => {
    if (imoveis.length) {
      await adm().from("vistoria_laudos").delete().in("property_id", imoveis);
      await adm().from("vistoria_pedidos").delete().in("property_id", imoveis);
    }
    const creds = [ids.cred_eva, ids.cred_caio].filter((x): x is string => !!x);
    if (creds.length) {
      await adm().from("vistoria_designacoes").delete().in("avaliador_id", creds);
      await adm().from("avaliadores_credenciamento").delete().in("id", creds);
    }
    const parcs = [ids.parc_eva, ids.parc_caio].filter((x): x is string => !!x);
    if (parcs.length) await adm().from("parceiros").delete().in("id", parcs);
    if (imoveis.length) await adm().from("properties").delete().in("id", imoveis);
    await apagarContas([ids.eva, ids.caio, ids.dono]);
  });

  test("a 0424 no banco: avaliadores_publicos expõe notas_conduta (1 da Eva, 5 do Caio) ao lado dos 5 laudos", async () => {
    const { data, error } = await adm().rpc("avaliadores_publicos");
    if (error) throw error;
    const linha = (n: string) => ((data ?? []) as { numero_credenciado: string; avaliacoes_feitas: number; notas_conduta: number; nota_conduta: number | string | null }[]).find((x) => x.numero_credenciado === n);
    expect(linha(numeros.eva)).toMatchObject({ avaliacoes_feitas: 5, notas_conduta: 1 });
    expect(linha(numeros.caio)).toMatchObject({ avaliacoes_feitas: 5, notas_conduta: 5 });
    expect(Number(linha(numeros.caio)?.nota_conduta)).toBe(4.7);
  });

  for (const w of [390, 1280] as const) {
    test(`a ${w} px: 5 laudos e 1 nota — nenhuma média, nem na página pública nem no cartão do perfil`, async ({ browser }) => {
      const pub = await browser.newPage();
      const bloco = await paginaPublica(pub, w, numeros.eva);
      await expect(bloco.getByTestId("avaliador-feitas")).toHaveText("5");
      await expect(bloco).toContainText("Imóveis avaliados");
      await expect(bloco.getByTestId("avaliador-nota")).toHaveText("A nota aparece a partir de 5 notas de proprietários.");
      await expect(pub.locator("main")).not.toContainText("4,7");
      await expect(pub.locator("main")).not.toContainText(/\d+ avaliaç(ão|ões)\b/);
      await pub.context().close();

      const p = await entrar(browser, eva.email, senha);
      const cartao = await cartaoDoAvaliador(p, w);
      await expect(cartao.locator('[data-numero="notas"]')).toHaveText("1 nota de proprietário");
      await expect(cartao).not.toContainText("4,7");
      await expect(cartao.locator('[data-numero="avaliados"]')).toHaveText("5 imóveis avaliados");
      await p.context().close();
    });

    test(`a ${w} px: 5 notas — a mesma média, '4,7 (5 notas de proprietários)', na página pública e no cartão do perfil`, async ({ browser }) => {
      const pub = await browser.newPage();
      const bloco = await paginaPublica(pub, w, numeros.caio);
      await expect(bloco.getByTestId("avaliador-feitas")).toHaveText("5");
      await expect(bloco.getByTestId("avaliador-nota")).toHaveText("4,7 (5 notas de proprietários)");
      await expect(pub.locator("main")).not.toContainText(/\d+ avaliaç(ão|ões)\b/);
      await pub.context().close();

      const p = await entrar(browser, caio.email, senha);
      const cartao = await cartaoDoAvaliador(p, w);
      await expect(cartao.locator('[data-numero="notas"]')).toHaveText("4,7 (5 notas de proprietários)");
      await expect(cartao.locator('[data-numero="avaliados"]')).toHaveText("5 imóveis avaliados");
      await p.context().close();
    });
  }
});
