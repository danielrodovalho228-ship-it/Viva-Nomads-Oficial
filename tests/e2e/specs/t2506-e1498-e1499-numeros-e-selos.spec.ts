import { test, expect, type Locator, type Page } from "@playwright/test";
import { trocarPapelPeloMenu } from "../fixtures/menu-unico";
import { NO_LABORATORIO, adm, apagarContas, criarConta, criarImovelPronto, criarLead, entrar, novaSenha, novoSufixo } from "../fixtures/laboratorio";

/*
  T2506 — E1498 (os números de confiança) e E1499 (o selo explicado), melhoria do Perfil da consulta do Airbnb, com os
  textos fechados do coordenador (15/12).
   • Lia (morador) tem 2 estadias concluídas (90 + 125 dias = 215 → 7 meses) com o imóvel do Rui, e uma em acerto de
     saída (60 dias) que NÃO conta (só o estado final da E1419, "concluido").
   • O Rui vê a candidatura da Lia com a linha de resumo; a Lia vê os números no espelho, e o toque nos meses dá
     "215 dias em 2 estadias".
   • EX-1 (Pista 4, veredito 7745214443): a Lia tem o telefone verificado e o e-mail confirmado (desde a prova ao vivo
     de 16/12, os dois com frase: ver o t2507); na linha "Selos" do espelho, o texto de todos os selos de uma mesma
     linha fica no mesmo top.
   • EX-1b (Pista 4, veredito 7746555807): o mesmo vale COM a frase do telefone aberta (antes, o selo sem frase descia
     18 px, esticado pela linha), no espelho, na candidatura (lista) e na página pública do Rui (que também tem o
     telefone verificado).
   • EX-4 (decisão do coordenador, 15/12, 18:14): o Caio tem 1 estadia concluída de 20 dias (0 meses). A peça dos
     meses não aparece em sítio nenhum (nem "0 meses"): o espelho mostra "1 estadia concluída" e o toque dá "20 dias em
     1 estadia"; a candidatura dele mostra só "1 estadia concluída", sem separador solto. A Lia também abre o detalhe
     pelo toque nas estadias.
   • Bia (morador sem estadia) vê o arranque a frio e nenhum número (nem zero).
   • DP-1, opção A (decisão do coordenador, 16/12): o cartão "Seu perfil público" tem UMA lista de números, a do modo
     ativo; "estadias concluídas" aparece exatamente uma vez em cada cartão, e nunca "Ainda sem avaliações". O Rui é
     dono (as 3 estadias do imóvel dele) e também morador: 1 estadia concluída de 45 dias, sem blocos, no imóvel do Teo.
     Trocar de modo no seletor troca os números do cartão: "1 mês morado pela Viva" no modo Morador; "7 meses alugados
     pela Viva" no modo Proprietário.
   • A página do anúncio do Rui: a linha de resumo do proprietário e o selo "Documento do imóvel conferido", que ao
     toque abre a frase datada com o tipo realmente conferido ("o IPTU").
  A 390 e a 1280 px. Unitários: src/lib/perfil/numeros-de-confianca.test.ts, src/lib/perfil/selos-explicados.test.ts,
  src/lib/perfil/e1498-e1499-ligacoes.test.ts.
*/
const senha = novaSenha();
const sufixo = novoSufixo();
const lia = { email: `lia.t2506.${sufixo}@lab.vivanomads.test`, nome: "Lia Moura", role: "tenant" as const };
const bia = { email: `bia.t2506.${sufixo}@lab.vivanomads.test`, nome: "Bia Prado", role: "tenant" as const };
const rui = { email: `rui.t2506.${sufixo}@lab.vivanomads.test`, nome: "Rui Lopes", role: "owner" as const };
const teo = { email: `teo.t2506.${sufixo}@lab.vivanomads.test`, nome: "Teo Dias", role: "owner" as const };
const caio = { email: `caio.t2506.${sufixo}@lab.vivanomads.test`, nome: "Caio Reis", role: "tenant" as const };
const ids: { lia?: string; bia?: string; caio?: string; rui?: string; teo?: string; imovel?: string; imovelTeo?: string } = {};

const MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
const mesAno = (d: Date) => `${MESES[d.getUTCMonth()]} de ${d.getUTCFullYear()}`;

async function contrato(status: string, dias: number, inquilino: string | undefined = ids.lia, imovel: string | undefined = ids.imovel): Promise<void> {
  const agora = new Date().toISOString();
  const { error } = await adm()
    .from("contratos")
    .insert({
      property_id: imovel,
      tenant_id: inquilino,
      owner_plan: "essential",
      faixa: "media_estadia",
      prazo_total_dias: dias,
      aluguel_mensal: 3000,
      tamanho_bloco_meses: 2,
      comissao_percent: 0.12,
      comissao_valor: 360,
      qtd_ocupantes: 1,
      status,
      encerrado_em: agora,
      assinado_proprietario_em: agora,
      assinado_inquilino_em: agora,
    });
  if (error) throw error;
}

/** O selo de telefone pede as duas metades (0150): auth.users.phone_confirmed_at e telefone_verificacao.verificado_em.
 *  Um número por conta (o auth.users.phone é único). */
async function confirmarTelefone(id: string): Promise<void> {
  const numero = `55629${String(Math.floor(Math.random() * 1e8)).padStart(8, "0")}`;
  const { error: e1 } = await adm().auth.admin.updateUserById(id, { phone: numero, phone_confirm: true });
  if (e1) throw e1;
  const { error: e2 } = await adm().from("telefone_verificacao").upsert({ user_id: id, verificado_em: new Date().toISOString() }, { onConflict: "user_id" });
  if (e2) throw e2;
}

/** EX-1/EX-1b: o top do texto de cada item de uma linha de selos (sem a frase aberta, que fica por baixo). Na mesma
 *  linha, a diferença tem de ser zero (±1); linhas diferentes distam pelo menos uma linha (≥ 30 px). */
async function exigirSelosAlinhados(linha: Locator, nomes: string[]): Promise<void> {
  const tops = await linha.evaluate((raiz) => {
    const out: { texto: string; top: number }[] = [];
    const andar = (n: Node) => {
      if (n.nodeType === Node.TEXT_NODE && n.textContent!.trim()) {
        const r = document.createRange();
        r.selectNodeContents(n);
        const caixa = r.getBoundingClientRect();
        if (caixa.height > 0) out.push({ texto: n.textContent!.trim(), top: Math.round(caixa.top) });
      } else if (!(n instanceof HTMLElement && (n.hidden || (n.dataset.testid ?? "").endsWith("-frase")))) n.childNodes.forEach(andar);
    };
    andar(raiz);
    return out;
  });
  expect(tops.map((t) => t.texto)).toEqual(expect.arrayContaining(nomes));
  const ordenados = tops.map((t) => t.top).sort((a, b) => a - b);
  for (let i = 1; i < ordenados.length; i++) {
    const d = ordenados[i] - ordenados[i - 1];
    expect(d <= 1 || d >= 30, `selos desalinhados na mesma linha: ${JSON.stringify(tops)}`).toBe(true);
  }
}

/** Abre a frase do telefone na linha e confere que ficou à vista. */
async function abrirTelefone(linha: Locator): Promise<void> {
  const selo = linha.getByTestId("selo-explicado").filter({ hasText: "Telefone verificado" });
  await selo.getByTestId("selo-explicado-botao").click();
  await expect(selo.getByTestId("selo-explicado-frase")).toBeVisible();
}

/** DP-1: dentro do cartão "Seu perfil público", "estadias concluídas" aparece exatamente uma vez, e nunca "Ainda sem avaliações". */
async function umaListaSo(p: Page): Promise<void> {
  const cartao = p.getByTestId("seu-perfil-publico");
  await expect(cartao).toBeVisible({ timeout: 20_000 });
  expect(((await cartao.innerText()).match(/estadias? concluídas?/g) ?? []).length, "uma lista de números só no cartão").toBe(1);
  await expect(cartao).not.toContainText("Ainda sem avaliações");
}

async function semEstouro(p: Page) {
  expect(await p.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1);
}

test.describe("T2506 — E1498/E1499: os números de confiança e o selo explicado", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório.");
  test.describe.configure({ mode: "serial", timeout: 180_000 });

  test.beforeAll(async () => {
    ids.lia = await criarConta(lia, senha);
    ids.bia = await criarConta(bia, senha);
    ids.caio = await criarConta(caio, senha);
    ids.rui = await criarConta(rui, senha);
    ids.teo = await criarConta(teo, senha);
    ids.imovel = await criarImovelPronto(ids.rui, `Casa do Jardim ${sufixo}`, { ativo: true, preco: 3000 });
    await contrato("concluido", 90);
    await contrato("concluido", 125);
    await contrato("encerrado_em_acerto", 60);
    await criarLead(ids.rui, ids.lia, ids.imovel);
    // EX-4: o Caio, 1 estadia concluída de 20 dias (0 meses), também candidato do Rui.
    await contrato("concluido", 20, ids.caio);
    await criarLead(ids.rui, ids.caio, ids.imovel);
    // DP-1: o Rui também morou — 1 estadia concluída de 45 dias, sem blocos, no imóvel do Teo.
    ids.imovelTeo = await criarImovelPronto(ids.teo, `Casa do Teo ${sufixo}`, { ativo: true, preco: 3000 });
    await contrato("concluido", 45, ids.rui, ids.imovelTeo);
    // EX-1: o telefone (com data) ao lado do e-mail na linha "Selos" do espelho (os dois com frase desde 16/12).
    await confirmarTelefone(ids.lia!);
    await confirmarTelefone(ids.rui!);
    // O documento aprovado do imóvel com o tipo lido na conferência (a trilha que a rota de conferência grava).
    const { error } = await adm().from("qualification_checklists").update({ conferencia: { versao: 2, estado: "aprovado", lido: { tipo: "iptu" } } }).eq("property_id", ids.imovel);
    if (error) throw error;
  });
  test.afterAll(async () => {
    await apagarContas([ids.lia, ids.bia, ids.caio, ids.rui, ids.teo]);
  });

  for (const largura of [390, 1280] as const) {
    test(`${largura} px — a candidatura mostra a linha de resumo da Lia (só os contratos concluídos)`, async ({ browser }) => {
      const p = await entrar(browser, rui.email, senha);
      await p.setViewportSize({ width: largura, height: 900 });
      await p.goto("/dashboard/leads");
      // Antes do aceite o cartão não mostra o nome: cada cartão é reconhecido pela própria linha de resumo.
      const resumos = p.getByTestId("candidato-resumo");
      await expect(resumos).toHaveCount(2, { timeout: 20_000 });
      const textos = (await resumos.allTextContents()).map((t) => t.trim()).sort();
      // EX-4: o Caio (20 dias) — só a peça das estadias, sem "0 meses" e sem separador solto.
      expect(textos).toEqual(["1 estadia concluída", "2 estadias concluídas · 7 meses morados pela Viva"]);
      // O cartão inteiro de cada candidatura é o painel com id "candidato-<id>" (E202).
      const cartoes = p.locator('section[id^="candidato-"]');
      await expect(cartoes.filter({ hasText: /\b0 m[eê]s/ })).toHaveCount(0);
      const cartaoLia = cartoes.filter({ has: resumos.filter({ hasText: "2 estadias concluídas" }) });
      for (const t of await p.getByTestId("candidato-resumo").allTextContents()) {
        expect(t, `separador solto em "${t}"`).not.toMatch(/·\s*·|^\s*·|·\s*$/);
      }
      // EX-1b: os selos da Lia na lista, fechados e com a frase do telefone aberta.
      const sinais = cartaoLia.getByTestId("candidato-sinais");
      await exigirSelosAlinhados(sinais, ["E-mail confirmado", "Telefone verificado"]);
      await abrirTelefone(sinais);
      await exigirSelosAlinhados(sinais, ["E-mail confirmado", "Telefone verificado"]);
      await semEstouro(p);
    });

    test(`${largura} px — o espelho da Lia: os números e o toque nos meses`, async ({ browser }) => {
      const p = await entrar(browser, lia.email, senha);
      await p.setViewportSize({ width: largura, height: 900 });
      await p.goto("/dashboard/conta/perfil");
      const numeros = p.getByTestId("perfil-numeros");
      await expect(numeros).toBeVisible({ timeout: 20_000 });
      // EX-4: o toque nas estadias dá sempre "{d} dias em {e} estadias".
      const estadias = numeros.locator('[data-numero="estadias"]');
      await expect(estadias.getByTestId("numero-explicado-botao")).toHaveText("2 estadias concluídas");
      await estadias.getByTestId("numero-explicado-botao").click();
      await expect(estadias.getByTestId("numero-explicado-frase")).toHaveText("215 dias em 2 estadias");
      const meses = numeros.locator('[data-numero="meses"]');
      await expect(meses.getByTestId("numero-explicado-botao")).toHaveText("7 meses morados pela Viva");
      const frase = meses.getByTestId("numero-explicado-frase");
      await expect(frase).toBeHidden();
      await meses.getByTestId("numero-explicado-botao").click();
      await expect(frase).toHaveText("215 dias em 2 estadias");
      await expect(meses.getByTestId("numero-explicado-botao")).toHaveAttribute("aria-expanded", "true");
      await expect(p.getByTestId("perfil-numeros-arranque")).toHaveCount(0);
      await umaListaSo(p);
      // EX-1: na linha "Selos", o texto de cada selo fica no mesmo top dos outros da mesma linha.
      const selos = p.getByTestId("perfil-publico-selos");
      await expect(selos.getByTestId("selo-explicado").filter({ hasText: "Telefone verificado" })).toBeVisible();
      await expect(selos).toContainText("E-mail confirmado");
      await exigirSelosAlinhados(selos, ["E-mail confirmado", "Telefone verificado"]);
      // EX-1b: com a frase do telefone aberta, o selo vizinho não desce.
      await abrirTelefone(selos);
      await exigirSelosAlinhados(selos, ["E-mail confirmado", "Telefone verificado"]);
      await semEstouro(p);
    });

    test(`${largura} px — o espelho do Caio (20 dias): "1 estadia concluída", nenhum "0 meses", o toque dá "20 dias em 1 estadia" (EX-4)`, async ({ browser }) => {
      const p = await entrar(browser, caio.email, senha);
      await p.setViewportSize({ width: largura, height: 900 });
      await p.goto("/dashboard/conta/perfil");
      const numeros = p.getByTestId("perfil-numeros");
      await expect(numeros).toBeVisible({ timeout: 20_000 });
      await expect(numeros.locator("[data-numero]")).toHaveCount(1);
      await expect(numeros.locator('[data-numero="meses"]')).toHaveCount(0);
      const estadias = numeros.locator('[data-numero="estadias"]');
      await expect(estadias.getByTestId("numero-explicado-botao")).toHaveText("1 estadia concluída");
      await estadias.getByTestId("numero-explicado-botao").click();
      await expect(estadias.getByTestId("numero-explicado-frase")).toHaveText("20 dias em 1 estadia");
      await expect(p.getByTestId("seu-perfil-publico")).not.toContainText(/\b0 m[eê]s/);
      await expect(p.getByTestId("perfil-numeros-arranque")).toHaveCount(0);
      await umaListaSo(p);
      await semEstouro(p);
    });

    test(`${largura} px — a Bia (sem estadia): o arranque a frio, nenhum número`, async ({ browser }) => {
      const p = await entrar(browser, bia.email, senha);
      await p.setViewportSize({ width: largura, height: 900 });
      await p.goto("/dashboard/conta/perfil");
      await expect(p.getByTestId("perfil-numeros-arranque")).toHaveText(
        "Ainda não há estadias concluídas na Viva. Quando você concluir a primeira, seus números aparecem aqui.",
        { timeout: 20_000 },
      );
      await expect(p.getByTestId("perfil-numeros")).toHaveCount(0);
      await expect(p.getByTestId("seu-perfil-publico")).not.toContainText(/0 estadias|0 meses/);
      await expect(p.getByTestId("perfil-numeros-arranque")).toHaveCount(1);
      await umaListaSo(p);
      await semEstouro(p);
    });

    test(`${largura} px — DP-1: o Rui (dono e morador) troca de modo e o cartão mostra os números do papel escolhido`, async ({ browser }) => {
      const p = await entrar(browser, rui.email, senha);
      await p.setViewportSize({ width: largura, height: 900 });
      for (const [modo, esperado] of [
        ["proprietario", ["3 estadias concluídas", "7 meses alugados pela Viva"]],
        ["morador", ["1 estadia concluída", "1 mês morado pela Viva"]],
        ["proprietario", ["3 estadias concluídas", "7 meses alugados pela Viva"]],
      ] as const) {
        await p.goto("/dashboard", { waitUntil: "domcontentloaded" });
        await trocarPapelPeloMenu(p, modo);
        // (A troca "na hora", sem recarregar, é travada na unidade: o cartão lê o modo da barra e já tem os dois papéis.)
        await p.goto("/dashboard/conta/perfil", { waitUntil: "domcontentloaded" });
        await expect(p).toHaveURL(/\/dashboard\/conta\/perfil/, { timeout: 30_000 });
        const numeros = p.getByTestId("perfil-numeros");
        await expect(numeros).toHaveAttribute("data-modo", modo, { timeout: 20_000 });
        await expect(numeros.locator('[data-numero="estadias"]').getByTestId("numero-explicado-botao")).toHaveText(esperado[0]);
        await expect(numeros.locator('[data-numero="meses"]').getByTestId("numero-explicado-botao")).toHaveText(esperado[1]);
        await expect(p.getByTestId("perfil-etiqueta-modo")).toHaveText(modo === "morador" ? "Perfil · Morador" : "Perfil · Proprietário");
        await umaListaSo(p);
        await semEstouro(p);
      }
    });

    test(`${largura} px — o anúncio do Rui: a linha de resumo e o selo do documento com a frase datada`, async ({ browser }) => {
      const p = await browser.newPage();
      await p.setViewportSize({ width: largura, height: 900 });
      await p.goto(`/imoveis/${ids.imovel}`);
      const cartao = p.getByTestId("sobre-proprietario");
      await expect(cartao).toBeVisible({ timeout: 30_000 });
      const { data } = await adm().from("profiles").select("created_at").eq("id", ids.rui!).single();
      // Asserção alterada (EX-4: a estadia concluída do Caio, de 20 dias, é no imóvel do Rui e conta para ele — 2 da Lia
      // + 1 do Caio; o acerto de 60 dias continua de fora).
      await expect(cartao.getByTestId("proprietario-resumo")).toHaveText(`3 estadias concluídas · Na Viva desde ${mesAno(new Date(data!.created_at as string))}`);
      const { data: q } = await adm().from("qualification_checklists").select("document_reviewed_at").eq("property_id", ids.imovel!).single();
      const selo = cartao.getByTestId("proprietario-selos").getByTestId("selo-explicado").filter({ hasText: "Documento do imóvel conferido" });
      await selo.getByTestId("selo-explicado-botao").click();
      await expect(selo.getByTestId("selo-explicado-frase")).toHaveText(
        `Documento do imóvel conferido. A Viva conferiu o IPTU deste imóvel em ${mesAno(new Date(q!.document_reviewed_at as string))}.`,
      );
      await semEstouro(p);
      await p.close();
    });

    test(`${largura} px — a página pública do Rui: os selos alinhados, fechados e com a frase aberta (EX-1b)`, async ({ browser }) => {
      const p = await browser.newPage();
      await p.setViewportSize({ width: largura, height: 900 });
      await p.goto(`/proprietario/${ids.rui}`);
      const linha = p.getByTestId("selo-explicado").filter({ hasText: "Telefone verificado" }).locator("xpath=..");
      await expect(linha).toBeVisible({ timeout: 30_000 });
      await exigirSelosAlinhados(linha, ["E-mail confirmado", "Telefone verificado"]);
      await abrirTelefone(linha);
      await exigirSelosAlinhados(linha, ["E-mail confirmado", "Telefone verificado"]);
      await semEstouro(p);
      await p.close();
    });
  }
});
