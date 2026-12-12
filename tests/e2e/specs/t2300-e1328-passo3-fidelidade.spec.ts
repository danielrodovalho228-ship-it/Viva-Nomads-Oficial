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
  t2300 — E1328 (Cadastro v2, etapa D, Passo 3 — Endereço): o CONTEÚDO do passo no assistente real comparado com as
  capturas aprovadas do protótipo (docs/capturas/e1328-cadastro-v2/passo-03-{vazio,meio}-{390,1440}.png), 0,5%
  (src/lib/cadastro-v2/fidelidade.ts). A moldura (barra do topo e rodapé) já é a t2281.
  Zona comparada: da pergunta ("Onde fica o imóvel?") ao fim do passo (data-testid v2-conteudo) — o passo INTEIRO (regra
  W-1): a linha de ajuda, a busca pelo CEP ou pela rua, os seis campos e o mapa. Zona tapada: a caixa do mapa (o mapa
  muda por natureza; a linha do pino entra na conta do texto, os controlos do Leaflet não). Texto EXATO (a pergunta, a ajuda, os rótulos e a linha do pino).
  O estado "com erro" não entra: o real diz o erro também na caixa "Para continuar, falta:" (E135), entre a ajuda e o
  bloco; a frase e a borda do erro junto do campo são prendidas pela prova de renderização (e1328-passo3.render.test.ts) e
  o comportamento pela 3.ª prova. O estado "pendências" tem o mesmo bloco do "meio".
  A 3.ª prova: o comportamento — sem número, o "Continuar" recusa com a frase aprovada junto do campo; um CEP digitado na
  busca vai ao campo do CEP; o pino arrastado fica gravado no rascunho com o endereço a que pertence e deixa de valer
  quando o número muda.
  As caixas da captura aprovada vêm do próprio protótipo, aberto na mesma largura. Só no laboratório (o assistente pede login).
*/
const SAIDA = "tests/laboratorio/saida/t2300";
const senha = novaSenha();
const sufixo = novoSufixo();
const dono = { email: `dono.t2300.${sufixo}@lab.vivanomads.test`, nome: "Passo Tres Fiel", role: "owner" as const };
const ids: Record<string, string> = {};
const LARGURAS = [
  { largura: 390, altura: 844 },
  { largura: 1440, altura: 900 },
] as const;
const ESTADOS = ["meio", "vazio"] as const;
const ESCONDER = "nextjs-portal{display:none !important}";
/** O endereço do ensaio (prototipos/cadastro/fixtures.ts, ENDERECO_ENSAIO), como o assistente real o grava. */
const ENDERECO_MEIO = { cep: "38408-100", street: "Rua Rio Grande do Norte", numero: "1200", complemento: "Apto 302", neighborhood: "Santa Mônica", city: "Uberlândia", uf: "MG" };
const ENDERECO_VAZIO = { cep: "", street: "", numero: "", complemento: "", neighborhood: "", city: "", uf: "" };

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
/** O texto da zona: a pergunta, a linha de ajuda (o irmão seguinte do h1) e o conteúdo. */
const textoDaZona = (pergunta: Locator, conteudo: Locator) =>
  Promise.all([pergunta.innerText(), pergunta.locator("xpath=following-sibling::p[1]").innerText(), conteudo.innerText()]).then((a) => a.join("\n"));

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
  const z = await zona(p.getByTestId("v2-formulario"), pergunta, conteudo);
  const r = { zona: z, mapa: noRecorte(await caixaNaPagina(p.getByTestId("v2-mapa")), z), texto: await textoDaZona(pergunta, conteudo), depois: await depoisDoConteudo(p, '[data-testid="v2-formulario"]') };
  await ctx.close();
  return r;
}

/** Uma caixa da página na referência da zona recortada (para a zona tapada). */
function noRecorte(c: Caixa, z: Caixa) {
  return { x: c.x - z.x, y: c.y - z.y, largura: c.width, altura: c.height };
}

async function abrirPasso3(page: Page, id: string) {
  await page.goto(`/dashboard/imoveis/novo?draft=${id}&etapa=endereco`, { waitUntil: "domcontentloaded" });
  await noPasso(page, "endereco", 30_000);
  await page.waitForLoadState("networkidle", { timeout: 10_000 }).catch(() => {});
}

/** O que o rascunho gravou (draft_data), lido pelo adm() das fixtures. */
async function gravado(id: string): Promise<Record<string, unknown>> {
  const { data, error } = await adm().from("properties").select("draft_data").eq("id", id).single();
  if (error) throw error;
  return (data!.draft_data ?? {}) as Record<string, unknown>;
}

test.describe("t2300 — E1328 etapa D: o Passo 3 do assistente real igual às capturas aprovadas (0,5%)", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório.");
  test.describe.configure({ mode: "serial", timeout: 300_000 });

  test.beforeAll(async () => {
    ids.dono = await criarConta(dono, senha);
    ids.vazio = await prepararRascunho(ids.dono, `Passo 3 t2300 vazio ${sufixo}`, ENDERECO_VAZIO, 0);
    ids.meio = await prepararRascunho(ids.dono, `Passo 3 t2300 meio ${sufixo}`, ENDERECO_MEIO, 0);
    ids.comportamento = await prepararRascunho(ids.dono, `Passo 3 t2300 comportamento ${sufixo}`, { ...ENDERECO_MEIO, numero: "" }, 0);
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
        const nome = `passo-03-${estado}-${largura}.png`;
        const proto = await doPrototipo(browser, rotaDoPrototipo(3, estado), largura, altura);
        await abrirPasso3(page, ids[estado]);
        if (estado === "meio") await expect(page.getByTestId("endereco-mapa")).toBeVisible({ timeout: 20_000 });
        // O CEP nasce com o foco (E104); o protótipo não tem foco nenhum: o contorno do foco sai da comparação.
        await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
        await page.evaluate(() => document.fonts.ready);
        // O rodapé fixo sai da frente (a t2281 compara-o); o indicador do Next também.
        // Os controlos do mapa do real (zoom e atribuição do Leaflet) moram na zona tapada do mapa: saem também do texto.
        // E1432: com o passo mais comprido, o topo pegajoso (sticky) do assistente descia sobre a linha de ajuda na captura de
        // página inteira (lab-critico 48900239679). Fica no lugar dele no fluxo (static ocupa o mesmo espaço; a t2281 compara-o).
        const estilo = await page.addStyleTag({ content: `[data-testid="assistente-rodape"],[data-testid="v2-mapa"] .leaflet-control-container{visibility:hidden !important} header:has([data-testid="assistente-ajuda"]){position:static !important} ${ESCONDER}` });
        await page.evaluate(() => window.scrollTo(0, 0));
        const pergunta = page.getByTestId("passo-titulo");
        const conteudo = page.getByTestId("v2-conteudo");
        const texto = await textoDaZona(pergunta, conteudo);
        if (texto !== proto.texto) falhas.push(`${estado} a ${largura}: o texto difere\n— real:\n${texto}\n— aprovado:\n${proto.texto}`);
        // Os valores dos campos (o texto da zona não os lê): os do desenho.
        const valores = await conteudo.locator("input").evaluateAll((is) => is.map((i) => (i as HTMLInputElement).value));
        const esperados = estado === "meio" ? ["Rua Rio Grande do Norte, 1200", "Rua Rio Grande do Norte", "1200", "Apto 302", "38408-100", "Santa Mônica", "Uberlândia", "MG"] : ["", "", "", "", "", "", "", ""];
        if (JSON.stringify(valores) !== JSON.stringify(esperados)) falhas.push(`${estado} a ${largura}: os campos dizem ${JSON.stringify(valores)}, no desenho ${JSON.stringify(esperados)}`);
        // L3 e L3b (W-1, como na t2295): depois do conteúdo do passo, só a lista fechada, na sequência do protótipo.
        const depois = await depoisDoConteudo(page, '[data-testid="novo-coluna-form"]');
        if (proto.depois.fora.length) falhas.push(`${estado} a ${largura}: no protótipo, depois do conteúdo vem ${JSON.stringify(proto.depois)}`);
        if (depois.fora.length) falhas.push(`${estado} a ${largura}: depois do conteúdo do passo há ${depois.fora.join(", ")}, fora da lista fechada (W-1)`);
        if (depois.blocos.join(" → ") !== proto.depois.blocos.join(" → ")) falhas.push(`${estado} a ${largura}: depois do conteúdo vem ${depois.blocos.join(" → ")}, no protótipo ${proto.depois.blocos.join(" → ")} (W-1)`);
        const z = await zona(page.getByTestId("novo-coluna-form"), pergunta, conteudo);
        const mapaReal = noRecorte(await caixaNaPagina(page.getByTestId("v2-mapa")), z);
        const real = await rgba(await page.screenshot({ fullPage: true, animations: "disabled", clip: z, path: `${SAIDA}/${nome}` }));
        await estilo.evaluate((e) => (e as Element).remove());
        const aprov = await rgba(`${PASTA_CAPTURAS}/${nome}`, proto.zona);
        if (real.largura !== aprov.largura || real.altura !== aprov.altura) {
          falhas.push(`${estado} a ${largura}: zona ${real.largura}×${real.altura} × aprovada ${aprov.largura}×${aprov.altura}`);
          continue;
        }
        const d = diferencaDePixels(real.data, aprov.data, real.largura, real.altura, [mapaReal, proto.mapa]);
        test.info().annotations.push({ type: estado, description: `${largura} px: ${(d.fracao * 100).toFixed(3)}% (${d.diferentes} de ${d.comparados})` });
        if (d.fracao > TOLERANCIA_FIDELIDADE) falhas.push(`${estado} a ${largura}: difere ${(d.fracao * 100).toFixed(3)}%`);
      }
      await ctx.close();
      expect(falhas, "o conteúdo do Passo 3 real dentro de 0,5% das capturas aprovadas").toEqual([]);
    });
  }

  test("sem número, o 'Continuar' recusa junto do campo; um CEP na busca vai ao CEP; o pino arrastado fica gravado e é do endereço", async ({ browser }) => {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await entrarNaPagina(await ctx.newPage(), dono.email, senha);
    const id = ids.comportamento;
    await abrirPasso3(page, id);
    // Sem número: o "Continuar" não sai do passo e a frase aprovada fica junto do campo.
    await page.getByTestId("cadastro-continuar").click();
    const erro = page.getByTestId("etapa-onde-fica").getByTestId("v2-erro");
    await expect(erro).toHaveText("Informe o número.");
    await expect(page.getByTestId("cadastro-numero")).toHaveAttribute("aria-describedby", "numero-erro");
    await expect(page.getByTestId("passo-titulo")).toHaveText("Onde fica o imóvel?");
    await page.getByTestId("cadastro-numero").fill("1200");
    await expect(erro).toHaveCount(0);
    // O pino: arrastado, fica gravado no rascunho com a chave do endereço.
    const pino = page.getByTestId("v2-mapa").locator(".leaflet-marker-draggable");
    await expect(pino).toHaveCount(1, { timeout: 20_000 });
    await page.getByTestId("v2-mapa").scrollIntoViewIfNeeded();
    const b = (await pino.boundingBox())!;
    await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
    await page.mouse.down();
    await page.mouse.move(b.x + 60, b.y + 30, { steps: 8 });
    await page.mouse.up();
    await expect.poll(async () => (await gravado(id)).pinoEndereco as { chave?: string } | null, { timeout: 15_000 }).toMatchObject({ chave: "38408100|rua rio grande do norte|1200|uberlandia" });
    // Mudou o número: o pino velho deixa de valer (o rascunho grava sem ele).
    await page.getByTestId("cadastro-numero").fill("1201");
    await expect.poll(async () => (await gravado(id)).pinoEndereco ?? null, { timeout: 15_000 }).toBeNull();
    // Um CEP digitado na busca (por último: a busca do CEP pode trocar a rua) vai ao campo do CEP.
    await page.getByTestId("cadastro-busca-endereco").fill("38400100");
    await expect(page.getByTestId("cadastro-cep")).toHaveValue("38400-100");
    await ctx.close();
  });
});
