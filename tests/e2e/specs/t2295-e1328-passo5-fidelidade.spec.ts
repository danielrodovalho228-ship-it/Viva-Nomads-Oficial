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
  Zona comparada: do sobretítulo ("Comodidades · N de 3") ao fim do bloco aprovado da parte (data-testid v2-conteudo):
  5.1 os quartos e as camas; 5.2 os 12 itens do padrão mínimo; 5.3 os extras por categoria. O resto do passo real (a ficha
  sem as camas, o nível, a internet, a privacidade, o que há perto, a acessibilidade e as sugestões das fotos) vem depois
  da zona e não está nas capturas (PR: "Dúvidas"). Sem zona tapada: não há "Guardado há…" nem mapa na zona.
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
const textoDaZona = (p: Page) =>
  Promise.all(["v2-sobretitulo", "v2-conteudo"].map((t) => p.getByTestId(t).innerText())).then((a) => a.join("\n"));

async function rgba(png: Buffer | string, recorte?: Caixa) {
  let img = sharp(png);
  if (recorte) img = img.extract({ left: recorte.x, top: recorte.y, width: recorte.width, height: recorte.height });
  const { data, info } = await img.ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  return { data: new Uint8Array(data), largura: info.width, altura: info.height };
}

/** O protótipo, aberto como na t2269 (relógio fixo, rodapé no fim do documento): a zona e o texto da captura aprovada. */
async function doPrototipo(browser: Browser, parte: number, largura: number, altura: number) {
  const ctx = await browser.newContext({ viewport: { width: largura, height: altura }, storageState: { cookies: [], origins: [] } });
  const p = await ctx.newPage();
  await p.clock.setFixedTime(new Date("2026-12-04T12:00:00-03:00"));
  await p.goto(rotaDoPrototipo(5, "meio", parte));
  await expect(p.getByTestId("v2-moldura")).toBeVisible({ timeout: 30_000 });
  await p.evaluate(() => document.fonts.ready);
  await p.addStyleTag({ content: `[data-testid="v2-rodape"]{position:absolute !important} ${ESCONDER}` });
  const r = { zona: await zona(p, p.getByTestId("v2-formulario")), texto: await textoDaZona(p) };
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
      for (const parte of PARTES) {
        const aprovada = `${PASTA_CAPTURAS}/passo-05-${parte}-meio-${largura}.png`;
        const proto = await doPrototipo(browser, parte, largura, altura);

        await naParteComodidades(page, parte);
        // Os dados do rascunho na tela (a ficha e o padrão mínimo chegam do servidor).
        if (parte === 1) await expect(page.getByTestId("v2-contador-q1-cama-0")).toBeVisible({ timeout: 20_000 });
        if (parte === 2) {
          await expect(page.locator('[data-testid="conforto-checklist"] input[type="checkbox"]').first()).toBeEnabled({ timeout: 20_000 });
          await expect(page.getByTestId("conforto-checklist")).toHaveAttribute("data-faltam", "7", { timeout: 20_000 });
        }
        await page.evaluate(() => document.fonts.ready);
        // O rodapé fixo sai da frente (a t2281 compara-o); o indicador do Next também.
        const estilo = await page.addStyleTag({ content: `[data-testid="assistente-rodape"]{visibility:hidden !important} ${ESCONDER}` });
        await page.evaluate(() => window.scrollTo(0, 0));

        // O texto da zona, exato.
        const texto = await textoDaZona(page);
        if (texto !== proto.texto) falhas.push(`5.${parte} a ${largura}: o texto difere\n— real:\n${texto}\n— aprovado:\n${proto.texto}`);

        const z = await zona(page, page.getByTestId("novo-coluna-form"));
        const real = await rgba(await page.screenshot({ fullPage: true, animations: "disabled", clip: z, path: `${SAIDA}/passo-05-${parte}-${largura}.png` }));
        // O rodapé volta (é ele que leva à parte seguinte).
        await estilo.evaluate((e) => (e as Element).remove());
        const aprov = await rgba(aprovada, proto.zona);
        if (real.largura !== aprov.largura || real.altura !== aprov.altura) {
          falhas.push(`5.${parte} a ${largura}: zona ${real.largura}×${real.altura} × aprovada ${aprov.largura}×${aprov.altura}`);
          continue;
        }
        const d = diferencaDePixels(real.data, aprov.data, real.largura, real.altura, []);
        test.info().annotations.push({ type: `5.${parte}`, description: `${largura} px: ${(d.fracao * 100).toFixed(3)}% (${d.diferentes} de ${d.comparados})` });
        if (d.fracao > TOLERANCIA_FIDELIDADE) falhas.push(`5.${parte} a ${largura}: difere ${(d.fracao * 100).toFixed(3)}%`);
      }
      await ctx.close();
      expect(falhas, "o conteúdo do Passo 5 real dentro de 0,5% das capturas aprovadas").toEqual([]);
    });
  }
});
