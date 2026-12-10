// Rodada 19 da vigia (Pista C, 25/10, lote A): varredura completa na main com o PROP-1 (#1337), a 390 e 1280 px.
import { mkdirSync, writeFileSync } from "node:fs";
import { test, expect, type Page } from "@playwright/test";
import { authFile } from "../fixtures/auth";
import { NO_LABORATORIO } from "../fixtures/laboratorio";
import { TAMANHOS, abrirComoConta, lerMassa, temContaVarredura, type ChaveConta, type Massa } from "../fixtures/varredura";
import { caminhoEsperado } from "../fixtures/destino-da-conta";
import { CLASSES, escutarImagens, varrerPagina, type Classe } from "../fixtures/varredura-pagina";
import { comServicos } from "../fixtures/servicos-publicos";

/*
  T353 — VARREDURA DA PÁGINA INTEIRA, BLOCO 18 (Pista C, 24/10). O mesmo protocolo da t306 (seis classes: imagem
  vazia ou quebrada, elemento fixo por cima, estouro horizontal, texto cortado, grade desalinhada e carregamento real de
  cada imagem; página toda rolada, 390 e 1280 px) nas telas dos merges da manhã de 24/10: a porta do auth (#1228: /auth
  e /auth/reset), a busca de fotógrafos com o aviso de busca vazia (E52 item 3, #1229) e a Conta/Perfil da moradora e
  do dono (o #1230, A1 da Conta, ainda não entrou: varre a versão da main e volta a varrer depois do merge). Toda tela
  precisa responder HTTP abaixo de 400. Só no laboratório.
*/
type Conta = ChaveConta | "ADMIN" | "VISITANTE";
interface Tela {
  conta: Conta;
  papel: string;
  rota: (m: Massa) => string;
  nome: string;
  /** Leva a tela ao estado a varrer (ex.: o aviso da busca vazia) antes da varredura. */
  antes?: (page: Page) => Promise<void>;
}
const TELAS: Tela[] = [
  // Públicas primeiro.
  { conta: "VISITANTE", papel: "visitante", rota: () => "/auth", nome: "Porta do auth (#1228)" },
  { conta: "VISITANTE", papel: "visitante", rota: () => "/auth/reset", nome: "Nova senha (#1228)" },
  ...comServicos<Tela>({ conta: "VISITANTE", papel: "visitante", rota: () => "/parceiros/fotografos", nome: "Fotógrafos" }),
  ...comServicos<Tela>({
    conta: "VISITANTE",
    papel: "visitante",
    rota: () => "/parceiros/fotografos",
    nome: "Fotógrafos com a busca vazia (E52, #1229)",
    antes: async (page) => {
      const busca = page.getByTestId("fotografos-busca");
      await busca.getByRole("button", { name: "Buscar" }).click({ timeout: 20_000 });
      await expect(page.getByTestId("fotografos-busca-vazia")).toBeVisible({ timeout: 10_000 });
    },
  }),
  // Logadas.
  { conta: "INQUILINA", papel: "inquilina", rota: () => "/dashboard/conta/perfil", nome: "Perfil" },
  { conta: "DONO17", papel: "proprietário", rota: () => "/dashboard/conta/perfil", nome: "Perfil" },
  { conta: "INQUILINA", papel: "inquilina", rota: () => "/dashboard/conta", nome: "Conta" },
];

const MASSA = lerMassa();
const SAIDA = "tests/laboratorio/saida/varredura-bloco18";
const slug = (s: string) => s.normalize("NFD").replace(/[^\w]+/g, "-").replace(/^-|-$/g, "").toLowerCase();

test.describe("T353 — varredura da página inteira, bloco 18 (porta do auth, fotógrafos e Conta/Perfil) (390 e 1280 px)", () => {
  test.skip(!NO_LABORATORIO, "precisa do laboratório (contas da massa da varredura)");
  test.beforeEach(({}, info) => {
    test.skip(info.project.name !== "chromium", "roda só no projeto chromium (os dois tamanhos saem dentro do teste)");
    expect(MASSA, "laboratório sem a massa da varredura (scripts/lab/massa-varredura.mjs)").not.toBeNull();
  });

  for (const t of TELAS) {
    test(`${t.papel} — ${t.nome}: as seis classes, rolando a página inteira`, async ({ browser }) => {
      test.setTimeout(180_000);
      test.skip(t.conta !== "ADMIN" && t.conta !== "VISITANTE" && !temContaVarredura(t.conta), `sem a conta ${t.conta} na massa`);
      const rota = t.rota(MASSA!);
      const relatorio: Record<string, Record<string, string[]>> = {};
      for (const tam of TAMANHOS) {
        let page: Page;
        if (t.conta === "VISITANTE") {
          const ctx = await browser.newContext({ storageState: { cookies: [], origins: [] }, viewport: { width: tam.width, height: tam.height } });
          page = await ctx.newPage();
        } else if (t.conta === "ADMIN") {
          const ctx = await browser.newContext({ storageState: authFile("admin"), viewport: { width: tam.width, height: tam.height } });
          page = await ctx.newPage();
        } else {
          page = (await abrirComoConta(browser, t.conta, tam.nome)).page;
        }
        try {
          const respostas = escutarImagens(page);
          const resposta = await page.goto(rota, { waitUntil: "domcontentloaded", timeout: 40_000 });
          expect(resposta?.status() ?? 0, `${t.papel} — ${t.nome} @${tam.nome}: HTTP`).toBeLessThan(400);
          await expect.poll(() => new URL(page.url()).pathname, { message: `${t.papel} — ${t.nome} @${tam.nome}: caiu fora da tela (login ou redirecionamento)`, timeout: 15_000 }).toBe(caminhoEsperado(rota, tam.width));
          await page.locator("main").first().waitFor({ timeout: 20_000 }).catch(() => {});
          if (t.antes) await t.antes(page);
          const achados = await varrerPagina(page, respostas);
          relatorio[tam.nome] = achados;
          for (const classe of Object.keys(CLASSES) as Classe[]) {
            await test.step(`${classe} @${tam.nome}`, async () => {
              for (const a of achados[classe]) console.log(`VARREDURA|${classe}|${tam.nome}|${t.papel}|${rota.replace(/[0-9a-f-]{36}/g, ":id")}|${a}`);
              expect.soft(achados[classe], `${t.papel} — ${t.nome} @${tam.nome} — ${classe}: ${CLASSES[classe]}`).toEqual([]);
            });
          }
        } finally {
          await page.context().close();
        }
      }
      mkdirSync(SAIDA, { recursive: true });
      writeFileSync(`${SAIDA}/${slug(`${t.papel}-${t.nome}`)}.json`, JSON.stringify({ papel: t.papel, tela: t.nome, achados: relatorio }, null, 2));
    });
  }
});
