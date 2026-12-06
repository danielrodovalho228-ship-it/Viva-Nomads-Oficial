import { test, expect, type Browser, type Locator, type Page } from "@playwright/test";
import sharp from "sharp";
import { mkdirSync } from "node:fs";
import { NO_LABORATORIO, adm, apagarContas, criarConta, entrarNaPagina, novaSenha, novoSufixo } from "../fixtures/laboratorio";
import { naParteComodidades, noPasso } from "../fixtures/cadastro";
import { prepararRascunho } from "../fixtures/rascunho-cadastro";
import { PASTA_CAPTURAS, rotaDoPrototipo } from "../../../src/lib/prototipos/cadastro/fixtures";
import { TOLERANCIA_FIDELIDADE, diferencaDePixels } from "../../../src/lib/cadastro-v2/fidelidade";

/*
  t2295 — E1328 (Cadastro v2, etapa D, Passo 5 — Comodidades): o CONTEÚDO do passo no assistente real comparado com as
  capturas aprovadas do protótipo (docs/capturas/e1328-cadastro-v2/passo-05-{1,2,3}-meio-{390,1440}.png), 0,5%
  (src/lib/cadastro-v2/fidelidade.ts). A moldura (barra do topo e rodapé) já é a t2281.
  Zona comparada: do sobretítulo ("Comodidades · N de 3") ao fim do passo (data-testid v2-conteudo) — o passo INTEIRO
  (coordenador, 06/12, regra W-1: nada abaixo da zona, fora da comparação): 5.1 os quartos e as camas; 5.2 os 12 itens do
  padrão mínimo, a internet, a privacidade e a ficha "o que tem dentro" (aberta — decisão do coordenador no #4425); 5.3
  os extras por categoria e os opcionais em grupos fechados (o nível, o que há perto, a acessibilidade). E a 5.1 com a
  escolha do tipo da cama aberta (passo-05-1-escolha-meio-*).
  Fugitivo L3 (Pista 3, regra W-1): a zona acaba no fim do conteúdo, por isso um texto desenhado logo abaixo dele, só no
  real, escapava. O elemento desenhado a seguir ao conteúdo do passo, dentro da coluna do formulário, tem de ser o rodapé
  do passo ("Para publicar, falta:", o mesmo do protótipo).
  Sem zona tapada: não há "Guardado há…" nem mapa na zona.
  A 3.ª prova é a do tipo da cama (coordenador, 06/12): abrir a escolha não grava nada; o tipo gravado é o escolhido.
  O texto da zona é EXATO (uma palavra trocada mexe em menos de 0,5% dos píxeis).
  O rascunho do laboratório é o "meio preenchido" do ensaio (src/lib/prototipos/cadastro/fixtures.ts): apartamento com 2
  quartos, uma cama de casal no Quarto 1 e nenhuma no Quarto 2; 5 itens do padrão mínimo; a mesa de trabalho nos extras.
  As caixas da captura aprovada vêm do próprio protótipo, aberto na mesma largura. Só no laboratório (o assistente pede login).
*/
const SAIDA = "tests/laboratorio/saida/t2295";
const senha = novaSenha();
const sufixo = novoSufixo();
const dono = { email: `dono.t2295.${sufixo}@lab.vivanomads.test`, nome: "Passo Cinco Fiel", role: "owner" as const };
const ids: Record<string, string> = {};
const LARGURAS = [
  { largura: 390, altura: 844 },
  { largura: 1440, altura: 900 },
] as const;
const PARTES = [1, 2, 3] as const;
/** O padrão mínimo do "meio preenchido" (fixtures.ts, MEIO.padraoMinimo). */
const PADRAO_MEIO = ["cama_colchao", "agua_quente", "cozinha_basica", "iluminacao", "fechadura_entrada"];
const ESCONDER = "nextjs-portal{display:none !important}";

type Caixa = { x: number; y: number; width: number; height: number };
const caixaNaPagina = (l: Locator) =>
  l.evaluate((e) => {
    const r = e.getBoundingClientRect();
    return { x: Math.round(r.left + scrollX), y: Math.round(r.top + scrollY), width: Math.round(r.width), height: Math.round(r.height) };
  });

/** A zona: da coluna do formulário, do topo do sobretítulo ao fim do bloco aprovado. */
async function zona(p: Page, coluna: Locator): Promise<Caixa> {
  const col = await caixaNaPagina(coluna);
  const sobre = await caixaNaPagina(p.getByTestId("v2-sobretitulo"));
  const cont = await caixaNaPagina(p.getByTestId("v2-conteudo"));
  return { x: col.x, y: sobre.y, width: col.width, height: cont.y + cont.height - sobre.y };
}
/**
 * L3: o primeiro elemento desenhado (com caixa) depois do conteúdo do passo, na coluna do formulário — o testid ou, sem
 * testid, a etiqueta e o começo do texto (para a mensagem dizer o que se meteu ali).
 */
const depoisDoConteudo = (p: Page, coluna: string) =>
  p.evaluate((sel) => {
    const col = document.querySelector(sel);
    const cont = col?.querySelector('[data-testid="v2-conteudo"]');
    if (!col || !cont) return "sem coluna ou conteúdo";
    for (const el of Array.from(col.querySelectorAll<HTMLElement>("*"))) {
      if (cont.contains(el) || !(cont.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING)) continue;
      const r = el.getBoundingClientRect();
      if (r.width === 0 || r.height === 0 || getComputedStyle(el).visibility === "hidden") continue;
      return el.dataset.testid ?? `${el.tagName.toLowerCase()} "${(el.textContent ?? "").trim().slice(0, 60)}"`;
    }
    return "nada";
  }, coluna);
/** O rodapé do passo (W-2): a lista "Para publicar, falta:" logo depois do conteúdo, no protótipo e no real. */
const RODAPE_DO_PASSO = "v2-para-publicar-falta";
const textoDaZona = (p: Page) =>
  Promise.all(["v2-sobretitulo", "v2-conteudo"].map((t) => p.getByTestId(t).innerText())).then((a) => a.join("\n"));

async function rgba(png: Buffer | string, recorte?: Caixa) {
  let img = sharp(png);
  if (recorte) img = img.extract({ left: recorte.x, top: recorte.y, width: recorte.width, height: recorte.height });
  const { data, info } = await img.ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  return { data: new Uint8Array(data), largura: info.width, altura: info.height };
}

/** O protótipo, aberto como na t2269 (relógio fixo, rodapé no fim do documento): a zona e o texto da captura aprovada. */
async function doPrototipo(browser: Browser, rota: string, largura: number, altura: number) {
  const ctx = await browser.newContext({ viewport: { width: largura, height: altura }, storageState: { cookies: [], origins: [] } });
  const p = await ctx.newPage();
  await p.clock.setFixedTime(new Date("2026-12-04T12:00:00-03:00"));
  await p.goto(rota);
  await expect(p.getByTestId("v2-moldura")).toBeVisible({ timeout: 30_000 });
  await p.evaluate(() => document.fonts.ready);
  await p.addStyleTag({ content: `[data-testid="v2-rodape"]{position:absolute !important} ${ESCONDER}` });
  const r = { zona: await zona(p, p.getByTestId("v2-formulario")), texto: await textoDaZona(p), depois: await depoisDoConteudo(p, '[data-testid="v2-formulario"]') };
  await ctx.close();
  return r;
}

test.describe("t2295 — E1328 etapa D: o Passo 5 do assistente real igual às capturas aprovadas (0,5%)", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório.");
  test.describe.configure({ mode: "serial", timeout: 300_000 });

  test.beforeAll(async () => {
    ids.dono = await criarConta(dono, senha);
    const fichaDentro = {
      versao: 1,
      quartos: [
        { nome: "Quarto 1", camas: [{ tipo: "casal", qtd: 1 }], solteirosJuntam: null, arCondicionado: null },
        { nome: "Quarto 2", camas: [], solteirosJuntam: null, arCondicionado: null },
      ],
      enxoval: null,
      cozinhaEquipada: null,
      utensilios: null,
    };
    ids.rascunho = await prepararRascunho(ids.dono, `Passo 5 t2295 ${sufixo}`, {
      propertyType: "apartamento",
      bedrooms: "2",
      // E603: "Mobiliado completo" (Conforto do imóvel) é o interruptor de mobiliado; o "meio" do ensaio não o conta nos extras.
      furnished: false,
      amenityKeys: { mesa_trabalho: true },
      fichaDentro,
      // 5.2 do "meio": a internet e a privacidade por responder (W-1: contam em "Para publicar, falta").
      internetMbps: "",
      privacidade: { semCamerasInterior: false, camerasExternas: "", tipoAcesso: null, senhaTrocadaEstadia: false },
    });
    // O imóvel do laboratório nasce com a ficha completa de 1 quarto (e a tela prefere a ficha completa gravada): a do
    // "meio" vai também na linha do imóvel.
    const { error: eImovel } = await adm().from("properties").update({ bedrooms: 2, ficha_dentro: fichaDentro }).eq("id", ids.rascunho);
    if (eImovel) throw eImovel;
    // O rascunho do laboratório nasce com os 12 itens confirmados; o "meio" tem 5.
    const { error } = await adm().from("conforto_declaracoes").delete().eq("property_id", ids.rascunho).not("chave", "in", `(${PADRAO_MEIO.join(",")})`);
    if (error) throw error;
    mkdirSync(SAIDA, { recursive: true });
  });
  test.afterAll(async () => {
    await apagarContas([ids.dono]);
  });

  for (const { largura, altura } of LARGURAS) {
    test(`${largura} px — 5.1, 5.2 e 5.3 (meio preenchido)`, async ({ browser }) => {
      const ctx = await browser.newContext({ viewport: { width: largura, height: altura } });
      const page = await entrarNaPagina(await ctx.newPage(), dono.email, senha);
      await page.goto(`/dashboard/imoveis/novo?draft=${ids.rascunho}&etapa=comodidades`, { waitUntil: "domcontentloaded" });
      await noPasso(page, "comodidades", 30_000);
      await page.waitForLoadState("networkidle", { timeout: 10_000 }).catch(() => {});
      const falhas: string[] = [];
      /** Compara a zona do passo real, agora, com a captura aprovada `nome` (o protótipo aberto em `rota`). */
      const comparar = async (rotulo: string, nome: string, rota: string) => {
        const proto = await doPrototipo(browser, rota, largura, altura);
        await page.evaluate(() => document.fonts.ready);
        // O rodapé fixo sai da frente (a t2281 compara-o); o indicador do Next também.
        const estilo = await page.addStyleTag({ content: `[data-testid="assistente-rodape"]{visibility:hidden !important} ${ESCONDER}` });
        await page.evaluate(() => window.scrollTo(0, 0));
        // O texto da zona, exato.
        const texto = await textoDaZona(page);
        if (texto !== proto.texto) falhas.push(`${rotulo} a ${largura}: o texto difere\n— real:\n${texto}\n— aprovado:\n${proto.texto}`);
        // L3 (W-1): nada desenhado entre o conteúdo do passo e o rodapé do passo, fora da comparação.
        const depois = await depoisDoConteudo(page, '[data-testid="novo-coluna-form"]');
        if (proto.depois !== RODAPE_DO_PASSO) falhas.push(`${rotulo} a ${largura}: no protótipo, depois do conteúdo vem ${proto.depois}`);
        if (depois !== RODAPE_DO_PASSO) falhas.push(`${rotulo} a ${largura}: depois do conteúdo do passo vem ${depois}, não o rodapé do passo (W-1)`);
        const z = await zona(page, page.getByTestId("novo-coluna-form"));
        const real = await rgba(await page.screenshot({ fullPage: true, animations: "disabled", clip: z, path: `${SAIDA}/${nome}` }));
        // O rodapé volta (é ele que leva à parte seguinte).
        await estilo.evaluate((e) => (e as Element).remove());
        const aprov = await rgba(`${PASTA_CAPTURAS}/${nome}`, proto.zona);
        if (real.largura !== aprov.largura || real.altura !== aprov.altura) {
          falhas.push(`${rotulo} a ${largura}: zona ${real.largura}×${real.altura} × aprovada ${aprov.largura}×${aprov.altura}`);
          return;
        }
        const d = diferencaDePixels(real.data, aprov.data, real.largura, real.altura, []);
        test.info().annotations.push({ type: rotulo, description: `${largura} px: ${(d.fracao * 100).toFixed(3)}% (${d.diferentes} de ${d.comparados})` });
        if (d.fracao > TOLERANCIA_FIDELIDADE) falhas.push(`${rotulo} a ${largura}: difere ${(d.fracao * 100).toFixed(3)}%`);
      };
      for (const parte of PARTES) {
        await naParteComodidades(page, parte);
        // Os dados do rascunho na tela (a ficha e o padrão mínimo chegam do servidor).
        if (parte === 1) await expect(page.getByTestId("v2-contador-q1-cama-0")).toBeVisible({ timeout: 20_000 });
        if (parte === 2) {
          await expect(page.locator('[data-testid="conforto-checklist"] input[type="checkbox"]').first()).toBeEnabled({ timeout: 20_000 });
          await expect(page.getByTestId("conforto-checklist")).toHaveAttribute("data-faltam", "7", { timeout: 20_000 });
          await expect(page.getByTestId("declaracao-sem-cameras")).toHaveAttribute("aria-checked", "false");
          // Decisão do #4425: a ficha (obrigatória) aberta na 5.2, com os quartos do rascunho.
          await expect(page.getByTestId("v2-ficha").getByTestId("ficha-quarto-1")).toBeVisible();
        }
        if (parte === 3) {
          // Decisão do #4425: a ficha não mora num grupo fechado da 5.3.
          await expect(page.getByTestId("v2-grupo-dentro")).toHaveCount(0);
          // As sugestões das fotos (fim da 5.3 até o Passo 2) acabam de olhar antes de comparar: "Olhando suas fotos…" é passageiro.
          await expect(page.getByTestId("deteccao-olhando")).toHaveCount(0, { timeout: 30_000 });
        }
        await comparar(`5.${parte}`, `passo-05-${parte}-meio-${largura}.png`, rotaDoPrototipo(5, "meio", parte));
        if (parte === 1) {
          // A escolha do tipo aberta no Quarto 2 (o da cama por pôr): nada acrescentado só por abrir.
          await page.getByTestId("v2-adicionar-cama-2").click();
          await expect(page.getByTestId("v2-escolha-cama-2")).toBeVisible();
          await expect(page.getByTestId("v2-quarto-2").locator('[data-testid^="v2-contador-"]')).toHaveCount(0);
          await comparar("5.1 escolha", `passo-05-1-escolha-meio-${largura}.png`, `${rotaDoPrototipo(5, "meio", 1)}&escolha=1`);
          await page.getByTestId("v2-cancelar-escolha-2").click();
          await expect(page.getByTestId("v2-escolha-cama-2")).toHaveCount(0);
        }
      }
      await ctx.close();
      expect(falhas, "o conteúdo do Passo 5 real dentro de 0,5% das capturas aprovadas").toEqual([]);
    });
  }

  test("o tipo da cama (coordenador, 06/12): abrir a escolha não grava nada; o tipo gravado é sempre o escolhido", async ({ browser }) => {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await entrarNaPagina(await ctx.newPage(), dono.email, senha);
    await page.goto(`/dashboard/imoveis/novo?draft=${ids.rascunho}&etapa=comodidades`, { waitUntil: "domcontentloaded" });
    await noPasso(page, "comodidades", 30_000);
    await expect(page.getByTestId("v2-contador-q1-cama-0")).toBeVisible({ timeout: 20_000 });
    const camasGravadas = async () => {
      const { data, error } = await adm().from("properties").select("draft_data").eq("id", ids.rascunho).single();
      if (error) throw error;
      const f = (data!.draft_data as { fichaDentro?: { quartos: { camas: unknown[] }[] } }).fichaDentro;
      return f?.quartos.map((q) => q.camas) ?? null;
    };
    // Abrir a escolha e não escolher: nada na tela, nada gravado.
    const antes = await camasGravadas();
    await page.getByTestId("v2-adicionar-cama-2").click();
    await expect(page.getByTestId("v2-tipo-cama-2-casal").locator("input")).not.toBeChecked();
    await page.waitForTimeout(3_000);
    expect(await camasGravadas(), "abrir a escolha não grava cama").toEqual(antes);
    await expect(page.getByTestId("v2-quarto-2").locator('[data-testid^="v2-contador-"]')).toHaveCount(0);
    // Escolher "king": a cama é a king, na tela e no rascunho gravado.
    await page.getByTestId("v2-tipo-cama-2-king").click();
    await expect(page.getByTestId("v2-contador-q2-cama-0")).toContainText("Cama de king");
    await expect.poll(camasGravadas, { timeout: 20_000, message: "o tipo gravado é o escolhido" }).toEqual([[{ tipo: "casal", qtd: 1 }], [{ tipo: "king", qtd: 1 }]]);
    // Trocar o tipo na própria linha: a casal do Quarto 1 vira queen.
    await page.getByTestId("v2-trocar-tipo-q1-cama-0").click();
    await expect(page.getByTestId("v2-tipo-cama-1-casal").locator("input")).toBeChecked();
    await page.getByTestId("v2-tipo-cama-1-queen").click();
    await expect.poll(camasGravadas, { timeout: 20_000, message: "a troca grava o tipo escolhido" }).toEqual([[{ tipo: "queen", qtd: 1 }], [{ tipo: "king", qtd: 1 }]]);
    await ctx.close();
  });
});
