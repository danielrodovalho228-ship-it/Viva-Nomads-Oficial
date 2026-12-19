import { test, expect, type Page } from "@playwright/test";
import { NO_LABORATORIO, adm, apagarContas, criarConta, criarImovelPronto, entrar, novaSenha, novoSufixo } from "../fixtures/laboratorio";

/*
  T2600 — §30 (18/12): a lista nova dos Pedidos, igual ao mockup e1422-meus-pedidos.html de 17/12
  (docs/mockups-pedidos/). Só com NEXT_PUBLIC_PEDIDOS_LISTA_NOVA="on" no build (desligada, a página mostra a lista de antes).
  Conta NOVA de moradora com os três pedidos do mockup, gravados direto:
   A. Relocação corporativa, ativo, sem respostas, 6 compatíveis ao publicar.
   B. Mudança familiar, ativo, com 3 respostas.
   C. Em Goiânia, atendido (o mockup diz "Temporada de trabalho", que não é motivo da casa: fica "Trabalho remoto").
  Prova, a 390 e a 1280: a contagem, as pílulas, as linhas, o resumo e as ações de cada cartão; a porta do pedido novo
  fechada com o porquê (2 ativos = limite cheio, regra que vence o mockup); o conteúdo em até 2 s; e as capturas
  (GERAR_CAPTURAS_S30=1 grava em docs/capturas/s30-lista-pedidos/).
*/
const LIGADA = process.env.NEXT_PUBLIC_PEDIDOS_LISTA_NOVA === "on";
const senha = novaSenha();
const sufixo = novoSufixo();
const morador = { email: `mor.t2600.${sufixo}@lab.vivanomads.test`, nome: "Daniela Pedidos", role: "tenant" as const };
const dono = { email: `don.t2600.${sufixo}@lab.vivanomads.test`, nome: "Otávio Respostas", role: "owner" as const };
const ids: Record<string, string | undefined> = {};
const ha = (h: number) => new Date(Date.now() - h * 3_600_000).toISOString();

async function pedido(campos: Record<string, unknown>): Promise<string> {
  const { data, error } = await adm()
    .from("pedidos_moradia")
    .insert({ inquilino_id: ids.morador, uf: "MG", expira_em: new Date(Date.now() + 30 * 86_400_000).toISOString(), ...campos })
    .select("id")
    .single();
  if (error) throw error;
  return data.id as string;
}

async function abrir(p: Page, largura: number): Promise<number> {
  await p.setViewportSize({ width: largura, height: largura === 390 ? 844 : 800 });
  const t0 = Date.now();
  await p.goto("/dashboard/pedidos", { waitUntil: "commit" });
  await expect(p.getByTestId("lista-pedidos-nova")).toBeVisible({ timeout: 30_000 });
  await expect(p.getByTestId("meu-pedido")).toHaveCount(3, { timeout: 30_000 });
  return Date.now() - t0;
}

test.describe("T2600 — §30: a lista nova dos Pedidos (mockup e1422 de 17/12)", () => {
  test.describe.configure({ mode: "serial", timeout: 240_000 });
  test.skip(!NO_LABORATORIO, "Só no laboratório (banco local + chave de serviço).");
  test.skip(!LIGADA, "Só com a lista nova ligada (NEXT_PUBLIC_PEDIDOS_LISTA_NOVA=on no build).");

  let pagina: Page;

  test.beforeAll(async ({ browser }) => {
    ids.morador = await criarConta(morador, senha);
    ids.dono = await criarConta(dono, senha);
    ids.c = await pedido({ cidade: "Goiânia", uf: "GO", bairros: ["Setor Bueno", "Jardim Goiás"], data_inicio: "2027-01-05", prazo_meses: 1, qtd_ocupantes: 1, quartos_min: 1, orcamento_mensal: 2600, motivo: null, motivos: ["trabalho_remoto"], criado_em: ha(72) });
    await adm().from("pedidos_moradia").update({ status: "atendido" }).eq("id", ids.c);
    ids.b = await pedido({ cidade: "Uberlândia", data_inicio: "2027-03-01", prazo_meses: 3, qtd_ocupantes: 4, quartos_min: 3, orcamento_mensal: 4200, motivo: null, motivos: ["mudanca_familiar"], criado_em: ha(48) });
    ids.a = await pedido({ cidade: "Uberlândia", bairros: ["Santa Mônica", "Jardim Karaíba", "Centro"], data_inicio: "2027-02-01", prazo_meses: 2, qtd_ocupantes: 2, quartos_min: 2, orcamento_mensal: 3500, necessidades: ["garagem"], motivo: null, motivos: ["relocacao_corporativa"], compativeis_ao_publicar: 6, criado_em: ha(1) });
    for (const i of [1, 2, 3]) {
      const imovel = await criarImovelPronto(ids.dono!, `Casa T2600 ${i} ${sufixo}`, { ativo: true, preco: 3900 });
      const { error } = await adm().from("respostas_pedido").insert({ pedido_id: ids.b, proprietario_id: ids.dono, imovel_id: imovel, mensagem: `Tenho a casa ${i}.`, status: "enviada" });
      if (error) throw error;
    }
    pagina = await entrar(browser, morador.email, senha);
  });

  test.afterAll(async () => {
    if (ids.morador) await adm().from("pedidos_moradia").delete().eq("inquilino_id", ids.morador);
    await apagarContas([ids.morador, ids.dono]);
  });

  for (const largura of [390, 1280]) {
    test(`a ${largura}: os três cartões do mockup, pela ordem, com as regras da casa`, async () => {
      await abrir(pagina, largura); // aquece
      const ms = await abrir(pagina, largura);
      test.info().annotations.push({ type: "conteudo-ms", description: `${largura}: ${ms} ms` });
      expect(ms, "o conteúdo da lista em até 2 s (§30)").toBeLessThanOrEqual(2_000);

      await expect(pagina.getByRole("heading", { level: 1, name: "Meus pedidos" })).toBeVisible();
      await expect(pagina.getByTestId("pedidos-contagem")).toHaveText("Você tem 2 pedidos abertos e 1 fechado.");
      // 2 ativos = limite cheio: a porta do novo fecha com o porquê (E1418 F2, vence o mockup).
      await expect(pagina.getByTestId("pedidos-novo")).toHaveCount(0);
      await expect(pagina.getByTestId("pedidos-limite")).toContainText("Já tem 2 pedidos.");

      const [a, b, c] = [0, 1, 2].map((i) => pagina.getByTestId("meu-pedido").nth(i));
      await expect(a).toHaveAttribute("data-pedido", ids.a!);
      await expect(a.getByRole("heading", { level: 2 })).toHaveText("Relocação corporativa");
      await expect(a.getByTestId("pedido-estado")).toHaveText("Aberto");
      await expect(a.getByTestId("meu-pedido-resumo")).toHaveText(
        "Uberlândia · Santa Mônica, Jardim Karaíba ou CentroDe 1 de fev. de 2027, por 2 meses · 2 pessoas · 2 quartosAté R$ 3.500 por mês · com garagem",
      );
      // Asserção alterada (§30, fecho da lista, 19/12): o «agora» é a contagem de agora (compatibilidade_pedidos), não a
      // guardada ao publicar (o 6 do pedido A fica de propósito diferente do de agora, para a prova morder).
      const { data: linhas, error: eCompat } = await adm().rpc("compatibilidade_pedidos", { p_pedido: ids.a, p_imovel: null, p_dono: null });
      if (eCompat) throw new Error(`compatibilidade_pedidos: ${eCompat.message}`);
      const agora = ((linhas ?? []) as { situacao: string }[]).filter((l) => l.situacao === "compativel").length;
      expect(agora, "o número guardado (6) não é o de agora: a prova distingue os dois").not.toBe(6);
      await expect(a.getByTestId("pedido-situacao")).toHaveText(
        agora === 0
          ? "Nenhum imóvel compatível por enquanto. A Viva avisa os proprietários quando um imóvel novo combina com o pedido."
          : `${agora} ${agora === 1 ? "imóvel compatível" : "imóveis compatíveis"} agora. A Viva avisou os proprietários quando você publicou e avisa de novo quando um imóvel novo combina com o pedido.`,
      );
      await expect(a.getByTestId("pedido-acoes")).toHaveText("Ver imóveis compatíveisEditarEncerrar");

      await expect(b).toHaveAttribute("data-pedido", ids.b!);
      await expect(b.getByRole("heading", { level: 2 })).toHaveText("Mudança familiar");
      await expect(b.getByTestId("pedido-estado")).toHaveText("Com respostas");
      await expect(b.getByTestId("meu-pedido-resumo")).toHaveText("Uberlândia · qualquer bairroDe 1 de mar. de 2027, por 3 meses · 4 pessoas · 3 ou maisAté R$ 4.200 por mês");
      await expect(b.getByTestId("pedido-situacao")).toHaveText("3 proprietários responderam. Veja as respostas e continue a conversa com cada um deles.");
      await expect(b.getByTestId("pedido-acoes")).toHaveText("Ver respostas (3)EditarEncerrar");

      await expect(c).toHaveAttribute("data-pedido", ids.c!);
      await expect(c.getByRole("heading", { level: 2 })).toHaveText("Trabalho remoto");
      await expect(c.getByTestId("pedido-estado")).toHaveText("Fechado");
      await expect(c.getByTestId("meu-pedido-resumo")).toHaveText("Goiânia · Setor Bueno ou Jardim GoiásDe 5 de jan. de 2027, por 1 mês · 1 pessoa · 1 quartoAté R$ 2.600 por mês");
      await expect(c.getByTestId("pedido-situacao")).toHaveText("Marcado como atendido. Ninguém mais recebe avisos deste pedido.");
      await expect(c.getByTestId("pedido-acoes")).toHaveCount(0);

      // O cartão tem a largura do mockup (390) e fica centrado no computador.
      const caixa = await pagina.getByTestId("lista-pedidos-nova").boundingBox();
      expect(caixa!.width).toBeLessThanOrEqual(390);

      // Cada cartão tem foto, e ela carrega (a do pedido fechado vem esmaecida).
      const fotos = await pagina.getByTestId("pedido-foto").evaluateAll((els) =>
        Promise.all(
          els.map((el) => {
            const url = getComputedStyle(el).backgroundImage.replace(/^url\("?|"?\)$/g, "");
            return new Promise<string>((ok) => {
              const i = new Image();
              i.onload = () => ok(i.naturalWidth > 0 ? "ok" : `vazia ${url}`);
              i.onerror = () => ok(`falhou ${url}`);
              i.src = url;
            });
          }),
        ),
      );
      expect(fotos).toEqual(["ok", "ok", "ok"]);
      await expect(c.getByTestId("pedido-foto")).toHaveClass(/grayscale/);

      if (process.env.GERAR_CAPTURAS_S30 === "1") {
        // Captura a 2x (como o mockup renderizado), num contexto novo com a mesma sessão; a janela com a altura do
        // conteúdo (o painel rola num contentor, não no documento), para a barra de abas fixa ficar no fundo, como no mockup.
        const ctx = await pagina.context().browser()!.newContext({ storageState: await pagina.context().storageState(), deviceScaleFactor: 2, viewport: { width: largura, height: 900 } });
        const cap = await ctx.newPage();
        await cap.goto(pagina.url());
        await expect(cap.getByTestId("meu-pedido")).toHaveCount(3, { timeout: 30_000 });
        const altura = await cap.evaluate(() => Math.max(...[...document.querySelectorAll("body, body *")].map((e) => e.scrollHeight)) + 120);
        await cap.setViewportSize({ width: largura, height: altura });
        await cap.evaluate(() => Promise.all(document.getAnimations().map((a) => a.finished.catch(() => null))));
        await cap.evaluate(() => Promise.all([...document.images].map((i) => i.decode().catch(() => null))));
        await cap.waitForTimeout(500);
        await cap.screenshot({ path: `docs/capturas/s30-lista-pedidos/lista-${largura}.png` });
        await ctx.close();
      }
      console.log(`T2600 conteudo-ms ${largura}: ${ms}`);
    });
  }

  test("Ver respostas abre as três no cartão, com Aceitar e Recusar; Encerrar pede confirmação", async () => {
    await abrir(pagina, 390);
    const b = pagina.getByTestId("meu-pedido").nth(1);
    await b.getByTestId("pedido-ver-respostas").click();
    await expect(b.getByTestId("pedido-respostas")).toBeVisible();
    await expect(b.getByRole("button", { name: "Aceitar para conversa" })).toHaveCount(3);
    await expect(b.getByRole("button", { name: "Recusar" })).toHaveCount(3);
    await b.getByTestId("pedido-ver-respostas").click();
    await expect(b.getByTestId("pedido-respostas")).toHaveCount(0);

    const a = pagina.getByTestId("meu-pedido").first();
    await a.getByTestId("pedido-encerrar").click();
    await expect(a.getByTestId("pedido-encerrar-confirmacao")).toContainText("Encerrar tira o pedido do mural. As conversas que ele abriu ficam em Mensagens.");
    await a.getByRole("button", { name: "Voltar" }).click();
    await expect(a.getByTestId("pedido-encerrar-confirmacao")).toHaveCount(0);
    // Nada foi encerrado: o pedido A continua ativo.
    expect((await adm().from("pedidos_moradia").select("status").eq("id", ids.a!).single()).data?.status).toBe("ativo");
  });

  // Cura da mordida da Pista 3 (#4876, 7840645068), L16: depois de uma ação, o cartão muda SEM recarregar a página
  // (a lista volta a ler o servidor com router.refresh).
  test("Reativar um pedido pausado muda o cartão na hora, sem recarregar a página", async () => {
    await adm().from("pedidos_moradia").update({ status: "pausado", pausado_em: new Date().toISOString() }).eq("id", ids.a!);
    await abrir(pagina, 390);
    const a = pagina.locator(`[data-testid="meu-pedido"][data-pedido="${ids.a}"]`);
    await expect(a.getByTestId("pedido-estado")).toHaveText("Pausado");
    await expect(a.getByTestId("pedido-situacao")).toHaveText("Pausado: os proprietários não veem este pedido até você reativar.");
    await pagina.evaluate(() => ((window as unknown as { __semRecarregar?: boolean }).__semRecarregar = true));
    await a.getByTestId("pedido-reativar").click();
    await expect(a.getByTestId("pedido-estado")).toHaveText("Aberto", { timeout: 15_000 });
    await expect(a.getByTestId("pedido-acoes")).toHaveText("Ver imóveis compatíveisEditarEncerrar");
    await expect(pagina.getByTestId("pedidos-contagem")).toHaveText("Você tem 2 pedidos abertos e 1 fechado.");
    expect(await pagina.evaluate(() => (window as unknown as { __semRecarregar?: boolean }).__semRecarregar), "a página não recarregou").toBe(true);
    expect((await adm().from("pedidos_moradia").select("status").eq("id", ids.a!).single()).data?.status).toBe("ativo");
  });
});
