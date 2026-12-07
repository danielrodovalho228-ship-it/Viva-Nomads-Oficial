import { test, expect, type Browser, type Locator, type Page } from "@playwright/test";
import sharp from "sharp";
import { mkdirSync } from "node:fs";
import { NO_LABORATORIO, adm, apagarContas, criarConta, entrarNaPagina, novaSenha, novoSufixo } from "../fixtures/laboratorio";
import { noPasso } from "../fixtures/cadastro";
import { prepararRascunho } from "../fixtures/rascunho-cadastro";
import { depoisDoConteudo } from "../fixtures/depois-do-conteudo";
import { PASTA_CAPTURAS, rotaDoPrototipo } from "../../../src/lib/prototipos/cadastro/fixtures";
import { TOLERANCIA_FIDELIDADE, diferencaDePixels } from "../../../src/lib/cadastro-v2/fidelidade";

/*
  t2301 — E1328 (Cadastro v2, etapa D, Passo 4 — Detalhes): o CONTEÚDO do passo no assistente real comparado com as
  capturas aprovadas do protótipo (docs/capturas/e1328-cadastro-v2/passo-04-{vazio,meio}-{390,1440}.png), 0,5%
  (src/lib/cadastro-v2/fidelidade.ts). A moldura (barra do topo e rodapé) já é a t2281.
  Zona comparada: da pergunta ("Como é o imóvel?") ao fim do passo (data-testid v2-conteudo) — o passo INTEIRO (regra
  W-1): a linha de ajuda e os cinco campos (quartos, banheiros, a área, pessoas e vagas). Texto EXATO (a pergunta, a
  ajuda e os rótulos) e os números: o que o protótipo escreve no contador é o que o campo do real mostra (o valor, ou o
  "0" do vazio, sem gravar nada — W-3).
  O estado "com erro" não entra: o real diz o erro também na caixa "Para continuar, falta:" (E135), entre a ajuda e o
  bloco; a frase e a borda do erro junto do campo são prendidas pela prova de renderização (e1328-passo4.render.test.ts) e
  o comportamento pela 3.ª prova. O estado "pendências" tem o mesmo bloco do "vazio".
  A 3.ª prova: o comportamento — chegar ao passo com o "Pessoas" vazio não o decide (W-3); sem área, o "Continuar" recusa
  com a frase aprovada junto do campo; o "+" grava o número no rascunho.
  As caixas da captura aprovada vêm do próprio protótipo, aberto na mesma largura. Só no laboratório (o assistente pede login).
*/
const SAIDA = "tests/laboratorio/saida/t2301";
const senha = novaSenha();
const sufixo = novoSufixo();
const dono = { email: `dono.t2301.${sufixo}@lab.vivanomads.test`, nome: "Passo Quatro Fiel", role: "owner" as const };
const ids: Record<string, string> = {};
const LARGURAS = [
  { largura: 390, altura: 844 },
  { largura: 1440, altura: 900 },
] as const;
const ESTADOS = ["meio", "vazio"] as const;
const ESCONDER = "nextjs-portal{display:none !important}";
/** Os detalhes do ensaio (prototipos/cadastro/fixtures.ts, o estado "meio"), como o assistente real os grava. */
const DETALHES_MEIO = { bedrooms: "2", bathrooms: "1", areaM2: "62", maxGuests: "3", parkingSpots: "1" };
const DETALHES_VAZIO = { bedrooms: "", bathrooms: "", areaM2: "", maxGuests: "", parkingSpots: "" };

type Caixa = { x: number; y: number; width: number; height: number };
const caixaNaPagina = (l: Locator) =>
  l.evaluate((e) => {
    const r = e.getBoundingClientRect();
    return { x: Math.round(r.left + scrollX), y: Math.round(r.top + scrollY), width: Math.round(r.width), height: Math.round(r.height) };
  });

/** A zona: da coluna do formulário, do topo da pergunta ao fim do bloco aprovado. */
async function zona(coluna: Locator, pergunta: Locator, conteudo: Locator): Promise<Caixa> {
  const col = await caixaNaPagina(coluna);
  const per = await caixaNaPagina(pergunta);
  const cont = await caixaNaPagina(conteudo);
  return { x: col.x, y: per.y, width: col.width, height: cont.y + cont.height - per.y };
}
/** O texto da zona: a pergunta, a linha de ajuda (o irmão seguinte do h1) e o conteúdo, sem as linhas só de número. */
const textoDaZona = (pergunta: Locator, conteudo: Locator) =>
  Promise.all([pergunta.innerText(), pergunta.locator("xpath=following-sibling::p[1]").innerText(), conteudo.innerText()]).then((a) =>
    a
      .join("\n")
      .split("\n")
      .filter((l) => l.trim() !== "" && !/^\s*\d+\s*$/.test(l))
      .join("\n"),
  );
/** O que cada contador mostra (protótipo: o número escrito; real: o valor do campo, ou o "0" do vazio) e o valor da área. */
const numeros = (conteudo: Locator) =>
  conteudo.evaluate((c) => {
    const ids = ["quartos", "banheiros", "pessoas", "vagas"];
    const mostra = ids.map((id) => {
      const caixa = c.querySelector(`[data-testid="v2-contador-${id}"]`);
      // O número e o seu desenho (cor, corpo e peso da letra): o "0" do vazio é o placeholder do campo, e a cor dele
      // (::placeholder) tem de ser a do número escrito do protótipo — poucos pixels, que a tolerância de 0,5% não vê.
      const desenho = (e: Element, pseudo?: string) => {
        const s = getComputedStyle(e, pseudo);
        return `${s.color} ${s.fontSize} ${s.fontWeight}`;
      };
      const campo = caixa?.querySelector<HTMLInputElement>('input[type="number"]');
      if (campo) return campo.value ? `${campo.value} ${desenho(campo)}` : `${campo.placeholder} ${desenho(campo, "::placeholder")}`;
      const num = caixa?.querySelector("span");
      return num ? `${num.textContent?.trim()} ${desenho(num)}` : "?";
    });
    return [...mostra, c.querySelector<HTMLInputElement>("#area")?.value ?? "?"];
  });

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
  const pergunta = p.getByTestId("v2-pergunta");
  const conteudo = p.getByTestId("v2-conteudo");
  const r = {
    zona: await zona(p.getByTestId("v2-formulario"), pergunta, conteudo),
    texto: await textoDaZona(pergunta, conteudo),
    numeros: await numeros(conteudo),
    depois: await depoisDoConteudo(p, '[data-testid="v2-formulario"]'),
  };
  await ctx.close();
  return r;
}

async function abrirPasso4(page: Page, id: string) {
  await page.goto(`/dashboard/imoveis/novo?draft=${id}&etapa=detalhes`, { waitUntil: "domcontentloaded" });
  await noPasso(page, "detalhes", 30_000);
  await page.waitForLoadState("networkidle", { timeout: 10_000 }).catch(() => {});
}

/** O que o rascunho gravou (draft_data), lido pelo adm() das fixtures. */
async function gravado(id: string): Promise<Record<string, unknown>> {
  const { data, error } = await adm().from("properties").select("draft_data").eq("id", id).single();
  if (error) throw error;
  return (data!.draft_data ?? {}) as Record<string, unknown>;
}

test.describe("t2301 — E1328 etapa D: o Passo 4 do assistente real igual às capturas aprovadas (0,5%)", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório.");
  test.describe.configure({ mode: "serial", timeout: 300_000 });

  test.beforeAll(async () => {
    ids.dono = await criarConta(dono, senha);
    ids.vazio = await prepararRascunho(ids.dono, `Passo 4 t2301 vazio ${sufixo}`, DETALHES_VAZIO, 0);
    ids.meio = await prepararRascunho(ids.dono, `Passo 4 t2301 meio ${sufixo}`, DETALHES_MEIO, 0);
    ids.comportamento = await prepararRascunho(ids.dono, `Passo 4 t2301 comportamento ${sufixo}`, { ...DETALHES_VAZIO, bedrooms: "2", bathrooms: "1" }, 0);
    mkdirSync(SAIDA, { recursive: true });
  });
  test.afterAll(async () => {
    await apagarContas([ids.dono]);
  });

  for (const { largura, altura } of LARGURAS) {
    test(`${largura} px — vazio e meio preenchido`, async ({ browser }) => {
      const ctx = await browser.newContext({ viewport: { width: largura, height: altura } });
      const page = await entrarNaPagina(await ctx.newPage(), dono.email, senha);
      const falhas: string[] = [];
      for (const estado of ESTADOS) {
        const nome = `passo-04-${estado}-${largura}.png`;
        const proto = await doPrototipo(browser, rotaDoPrototipo(4, estado), largura, altura);
        await abrirPasso4(page, ids[estado]);
        // O protótipo não tem foco nenhum: o contorno de um foco sai da comparação.
        await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
        await page.evaluate(() => document.fonts.ready);
        // O rodapé fixo sai da frente (a t2281 compara-o); o indicador do Next também.
        const estilo = await page.addStyleTag({ content: `[data-testid="assistente-rodape"]{visibility:hidden !important} ${ESCONDER}` });
        await page.evaluate(() => window.scrollTo(0, 0));
        const pergunta = page.getByTestId("passo-titulo");
        const conteudo = page.getByTestId("v2-conteudo");
        const texto = await textoDaZona(pergunta, conteudo);
        if (texto !== proto.texto) falhas.push(`${estado} a ${largura}: o texto difere\n— real:\n${texto}\n— aprovado:\n${proto.texto}`);
        const nums = await numeros(conteudo);
        if (JSON.stringify(nums) !== JSON.stringify(proto.numeros)) falhas.push(`${estado} a ${largura}: os números dizem ${JSON.stringify(nums)}, no desenho ${JSON.stringify(proto.numeros)}`);
        // W-1 (como na t2295): depois do conteúdo do passo, só a lista fechada, na sequência do protótipo.
        const depois = await depoisDoConteudo(page, '[data-testid="novo-coluna-form"]');
        if (proto.depois.fora.length) falhas.push(`${estado} a ${largura}: no protótipo, depois do conteúdo vem ${JSON.stringify(proto.depois)}`);
        if (depois.fora.length) falhas.push(`${estado} a ${largura}: depois do conteúdo do passo há ${depois.fora.join(", ")}, fora da lista fechada (W-1)`);
        if (depois.blocos.join(" → ") !== proto.depois.blocos.join(" → ")) falhas.push(`${estado} a ${largura}: depois do conteúdo vem ${depois.blocos.join(" → ")}, no protótipo ${proto.depois.blocos.join(" → ")} (W-1)`);
        const z = await zona(page.getByTestId("novo-coluna-form"), pergunta, conteudo);
        const real = await rgba(await page.screenshot({ fullPage: true, animations: "disabled", clip: z, path: `${SAIDA}/${nome}` }));
        await estilo.evaluate((e) => (e as Element).remove());
        const aprov = await rgba(`${PASTA_CAPTURAS}/${nome}`, proto.zona);
        // A zona aprovada ao lado da real, para ver uma diferença.
        await sharp(`${PASTA_CAPTURAS}/${nome}`).extract({ left: proto.zona.x, top: proto.zona.y, width: proto.zona.width, height: proto.zona.height }).toFile(`${SAIDA}/aprovada-${nome}`);
        if (real.largura !== aprov.largura || real.altura !== aprov.altura) {
          falhas.push(`${estado} a ${largura}: zona ${real.largura}×${real.altura} × aprovada ${aprov.largura}×${aprov.altura}`);
          continue;
        }
        const d = diferencaDePixels(real.data, aprov.data, real.largura, real.altura, []);
        test.info().annotations.push({ type: estado, description: `${largura} px: ${(d.fracao * 100).toFixed(3)}% (${d.diferentes} de ${d.comparados})` });
        if (d.fracao > TOLERANCIA_FIDELIDADE) falhas.push(`${estado} a ${largura}: difere ${(d.fracao * 100).toFixed(3)}%`);
      }
      await ctx.close();
      expect(falhas, "o conteúdo do Passo 4 real dentro de 0,5% das capturas aprovadas").toEqual([]);
    });
  }

  test("o 'Pessoas' vazio não é decidido ao chegar (W-3); sem área, o 'Continuar' recusa junto do campo; o '+' grava", async ({ browser }) => {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await entrarNaPagina(await ctx.newPage(), dono.email, senha);
    const id = ids.comportamento;
    // Chega ao passo pela navegação do assistente (o "Voltar" do Passo 5 passa pelo irPara), não só pela URL: era aí
    // que o real punha sozinho a sugestão do "Pessoas" (E259 6). O rascunho tem 2 quartos (a sugestão seria 4).
    await page.goto(`/dashboard/imoveis/novo?draft=${id}&etapa=comodidades`, { waitUntil: "domcontentloaded" });
    await noPasso(page, "comodidades", 30_000);
    await page.waitForLoadState("networkidle", { timeout: 10_000 }).catch(() => {});
    await page.getByTestId("cadastro-voltar").click();
    await noPasso(page, "detalhes", 15_000);
    const pessoas = page.getByTestId("cadastro-capacidade");
    await expect(pessoas).toHaveValue("");
    await expect(pessoas).toHaveAttribute("placeholder", "0");
    await expect(page.getByTestId("marca-sugerido")).toHaveCount(0);
    // Sem área: o "Continuar" não sai do passo e a frase aprovada fica junto do campo.
    await page.getByTestId("cadastro-continuar").click();
    const erro = page.getByTestId("v2-contador-area").getByTestId("v2-erro");
    await expect(erro).toHaveText("A área precisa ser maior que 0 m².");
    await expect(page.getByTestId("cadastro-area")).toHaveAttribute("aria-describedby", "area-erro");
    await expect(page.getByTestId("passo-titulo")).toHaveText("Como é o imóvel?");
    // O "+" do "Pessoas" e a área digitada vão ao rascunho.
    await page.getByRole("button", { name: "Mais pessoas" }).click();
    await expect(pessoas).toHaveValue("1");
    await page.getByTestId("cadastro-area").fill("40");
    await expect.poll(async () => { const d = await gravado(id); return [d.maxGuests, d.areaM2]; }, { timeout: 15_000 }).toEqual(["1", "40"]);
    await page.getByTestId("cadastro-continuar").click();
    await expect(page.getByTestId("passo-titulo")).not.toHaveText("Como é o imóvel?", { timeout: 15_000 });
    await ctx.close();
  });
});
