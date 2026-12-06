import { test, expect, type Page } from "@playwright/test";
import { NO_LABORATORIO, adm, apagarContas, criarConta, novaSenha, novoSufixo } from "../fixtures/laboratorio";
import { abrirPasso, prepararRascunho } from "../fixtures/rascunho-cadastro";

/*
  ENSAIO da Pista 3 (ORDEM-DUET-2063 dúvida 5 / 2065) — prova de ecrã do E1355 (PR 4439), nunca mergear.
  Rascunho com os seis campos lidos das fotos por confirmar: Passo 1, 4, 7 e 10 a 390, 768 e 1280 px; o toque confirma a
  etapa (a marca some), mexer no campo confirma só esse, o rascunho guarda a lista que sobra; toques ≥ 44 px.
*/
const SAIDA = "tests/laboratorio/saida";
const senha = novaSenha();
const sufixo = novoSufixo();
const dono = { email: `dono.e1355.${sufixo}@lab.vivanomads.test`, nome: "Lia Fotos", role: "owner" as const };
const ids: Record<string, string> = {};
const END = { cep: "38400-060", street: "Rua Santos Dumont", numero: "100", neighborhood: "Centro", city: "Uberlândia", uf: "MG" };
const LIDOS = ["tipo", "quartos", "banheiros", "capacidade", "titulo", "descricao"];
const LARGURAS = [390, 768, 1280] as const;

async function lidosDoRascunho(id: string): Promise<unknown> {
  const { data, error } = await adm().from("properties").select("draft_data").eq("id", id).single();
  if (error) throw error;
  return (data?.draft_data as { lidosDasFotos?: unknown } | null)?.lidosDasFotos;
}
async function toque44(p: Page) {
  const b = await p.getByTestId("confirmar-lidos-botao").boundingBox();
  expect(b?.height ?? 0, "o toque tem pelo menos 44 px").toBeGreaterThanOrEqual(44);
}
async function semTransbordo(p: Page) {
  const largo = await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(largo, "nada transborda na horizontal").toBeLessThanOrEqual(0);
}

test.describe("ENSAIO E1355 — prova de ecrã dos dados lidos das fotos", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório.");
  test.describe.configure({ mode: "serial", timeout: 240_000 });

  test.beforeAll(async () => {
    ids.dono = await criarConta(dono, senha);
    await adm().from("profiles").update({ is_teste: true }).eq("id", ids.dono);
    for (const w of LARGURAS)
      ids[`r${w}`] = await prepararRascunho(ids.dono, `Studio iluminado no Centro ${w} ${sufixo}`, {
        ...END, bedrooms: "2", bathrooms: "1", maxGuests: "4", propertyType: "Apartamento",
        description: "Apartamento claro, com sala integrada e cozinha equipada, perto do centro e de tudo o que precisa.",
        sugeridos: LIDOS, lidosDasFotos: LIDOS,
      });
  });
  test.afterAll(async () => {
    await apagarContas([ids.dono]);
  });

  for (const w of LARGURAS) {
    test(`${w} px — Passos 1, 4, 7 e 10: marca, toque, confirmação e rascunho`, async ({ browser }) => {
      const id = ids[`r${w}`];
      // Passo 1: a marca e o toque; o toque confirma o tipo.
      let p = await abrirPasso(browser, { email: dono.email, senha }, id, "tipo", w);
      await expect(p.getByTestId("confirmar-lidos")).toContainText("Lido das suas fotos: Tipo do imóvel.");
      await toque44(p);
      await semTransbordo(p);
      await p.getByTestId("confirmar-lidos").scrollIntoViewIfNeeded();
      await p.screenshot({ path: `${SAIDA}/e1355-p1-antes-${w}.png` });
      await p.getByTestId("confirmar-lidos-botao").click();
      await expect(p.getByTestId("confirmar-lidos")).toHaveCount(0);
      await p.screenshot({ path: `${SAIDA}/e1355-p1-depois-${w}.png` });
      await expect.poll(() => lidosDoRascunho(id), { timeout: 30_000 }).toEqual(["quartos", "banheiros", "capacidade", "titulo", "descricao"]);
      await p.context().close();

      // Passo 4: a marca nos três campos; mexer em Quartos confirma só Quartos; o toque confirma o resto.
      p = await abrirPasso(browser, { email: dono.email, senha }, id, "detalhes", w);
      await expect(p.getByTestId("confirmar-lidos")).toContainText("Lido das suas fotos: Quartos, Banheiros e Pessoas.");
      await expect(p.getByTestId("marca-lido")).toHaveCount(3);
      await toque44(p);
      await semTransbordo(p);
      await p.getByTestId("confirmar-lidos").scrollIntoViewIfNeeded();
      await p.screenshot({ path: `${SAIDA}/e1355-p4-antes-${w}.png`, fullPage: true });
      await p.getByTestId("cadastro-quartos").fill("3");
      await expect(p.getByTestId("marca-lido")).toHaveCount(2);
      await expect(p.getByTestId("confirmar-lidos")).toContainText("Lido das suas fotos: Banheiros e Pessoas.");
      await p.getByTestId("confirmar-lidos-botao").click();
      await expect(p.getByTestId("marca-lido")).toHaveCount(0);
      await p.screenshot({ path: `${SAIDA}/e1355-p4-depois-${w}.png`, fullPage: true });
      await expect.poll(() => lidosDoRascunho(id), { timeout: 30_000 }).toEqual(["titulo", "descricao"]);
      await p.context().close();

      // Passo 10: ainda falta confirmar o título e a descrição — a lista do que falta diz e leva ao Passo 7.
      p = await abrirPasso(browser, { email: dono.email, senha }, id, "revisao", w);
      await expect(p.getByText("Confirmar os dados lidos das fotos").first()).toBeVisible({ timeout: 20_000 });
      await semTransbordo(p);
      await p.screenshot({ path: `${SAIDA}/e1355-p10-${w}.png`, fullPage: true });
      await p.context().close();

      // Passo 7: a sugestão marcada como tal; o toque confirma; a lista fica vazia no rascunho.
      p = await abrirPasso(browser, { email: dono.email, senha }, id, "descricao", w);
      await expect(p.getByTestId("confirmar-lidos")).toContainText("Sugestão lida das suas fotos: Título e Descrição.");
      await expect(p.getByText("Sugestão lida das suas fotos").first()).toBeVisible();
      await toque44(p);
      await semTransbordo(p);
      await p.getByTestId("confirmar-lidos").scrollIntoViewIfNeeded();
      await p.screenshot({ path: `${SAIDA}/e1355-p7-antes-${w}.png`, fullPage: true });
      await p.getByTestId("confirmar-lidos-botao").click();
      await expect(p.getByTestId("marca-lido")).toHaveCount(0);
      await expect.poll(() => lidosDoRascunho(id), { timeout: 30_000 }).toEqual([]);
      await p.screenshot({ path: `${SAIDA}/e1355-p7-depois-${w}.png`, fullPage: true });
      await p.context().close();
    });
  }
});
