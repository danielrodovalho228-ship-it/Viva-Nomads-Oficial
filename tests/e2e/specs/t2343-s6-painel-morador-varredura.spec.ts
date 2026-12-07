import { mkdirSync, writeFileSync } from "node:fs";
import { test, expect, type Page } from "@playwright/test";
import { NO_LABORATORIO } from "../fixtures/laboratorio";
import { TAMANHOS, abrirComoConta, lerMassa, temContaVarredura } from "../fixtures/varredura";
import { caminhoEsperado } from "../fixtures/destino-da-conta";
import { CLASSES, escutarImagens, varrerPagina, type Classe } from "../fixtures/varredura-pagina";
import { areaDeToque } from "../fixtures/area-toque";

/*
  T2343 — Superfície 6 (painel do morador): levantamento contra a main com a conta INQUILINA do laboratório
  (contrato assinado, caução, bloco ativo e conferência de entrada). O modo demonstração não chega aqui: o Início
  do demo é sempre a visão do dono. Cada tela, 390 e 1280, página toda:
  - as seis classes da varredura (t306/t352);
  - vocabulário da casa (nada de hóspede, reserva, temporada, check-in, comissão, anfitrião);
  - um botão cheio por tela, no máximo (data-cta="primary");
  - letra visível abaixo de 12 px (H1) e alvo cuja área de toque real (helper do E1033) não chega a 44 × 44.
  É levantamento: os achados saem no log (linhas S6|…) e em tests/laboratorio/saida/s6-morador/, sem travar o PR.
*/
const MASSA = lerMassa();
const TELAS: { linha: string; rota: string }[] = [
  { linha: "morador-inicio", rota: "/dashboard" },
  { linha: "morador-estadia", rota: `/dashboard/estadia/${MASSA?.contrato ?? "sem-massa"}` },
  { linha: "morador-favoritos", rota: "/dashboard/favoritos" },
  { linha: "morador-buscas", rota: "/dashboard/buscas" },
  { linha: "morador-mensagens", rota: "/dashboard/mensagens" },
  { linha: "morador-pedidos", rota: "/dashboard/pedidos" },
  { linha: "morador-pedir", rota: "/pedidos/novo" },
  { linha: "morador-servico", rota: "/dashboard/servicos" },
  { linha: "morador-candidaturas", rota: "/dashboard/candidaturas" },
  { linha: "morador-visitas", rota: "/dashboard/visitas" },
  { linha: "morador-propostas", rota: "/dashboard/propostas" },
  { linha: "morador-solicitacoes", rota: "/dashboard/solicitacoes" },
  { linha: "morador-notificacoes", rota: "/dashboard/notificacoes" },
  { linha: "morador-conta", rota: "/dashboard/conta" },
];
const FORA_DO_VOCABULARIO = /\b(h[óo]spedes?|reservas?|temporada|check-?in|comiss[ãa]o|anfitri[ãa]o)\b/i;
const SAIDA = "tests/laboratorio/saida/s6-morador";

async function medidasDaCasa(page: Page): Promise<{ letraPequena: string[] }> {
  return page.evaluate(() => {
    const visivel = (e: Element) => {
      const s = getComputedStyle(e);
      const q = e.getBoundingClientRect();
      return s.visibility !== "hidden" && s.display !== "none" && q.width > 0 && q.height > 0;
    };
    const main = document.querySelector("main");
    if (!main) return { letraPequena: [] };
    const letraPequena = [...main.querySelectorAll("*")]
      .filter((e) => visivel(e) && [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent?.trim()))
      .filter((e) => parseFloat(getComputedStyle(e).fontSize) < 12)
      .map((e) => `${(e.textContent ?? "").trim().slice(0, 40)} (${getComputedStyle(e).fontSize})`);
    return { letraPequena: [...new Set(letraPequena)] };
  });
}

/** Alvos com caixa abaixo de 44 px conferidos com o helper único do E1033 (o que o dedo acerta, ::after incluído). */
async function alvosSemArea(page: Page): Promise<string[]> {
  const fora: string[] = [];
  for (const alvo of await page.locator("main").first().locator("a, button, [role=button], select").all()) {
    const caixa = await alvo.boundingBox().catch(() => null);
    if (!caixa || caixa.width < 2 || caixa.height < 2 || (caixa.width >= 44 && caixa.height >= 44)) continue;
    const area = await areaDeToque(alvo).catch(() => null);
    if (!area || area.ok) continue;
    const nome = ((await alvo.innerText().catch(() => "")) || (await alvo.getAttribute("aria-label")) || "?").trim().slice(0, 30);
    fora.push(`${nome} (${Math.round(caixa.width)}×${Math.round(caixa.height)})`);
  }
  return [...new Set(fora)];
}

test.describe("T2343 — S6: painel do morador com a conta INQUILINA, 390 e 1280 (levantamento)", () => {
  test.skip(!NO_LABORATORIO, "precisa do laboratório (contas de teste)");
  test.beforeEach(({}, info) => {
    test.skip(info.project.name !== "chromium", "roda só no projeto chromium (os dois tamanhos saem dentro do teste)");
  });

  for (const t of TELAS) {
    test(`${t.linha} (${t.rota.replace(/[0-9a-f-]{36}/, ":id")})`, async ({ browser }) => {
      test.setTimeout(180_000);
      test.skip(!MASSA || !temContaVarredura("INQUILINA"), "sem a conta INQUILINA na massa");
      const relatorio: Record<string, unknown> = {};
      for (const tam of TAMANHOS) {
        const { page } = await abrirComoConta(browser, "INQUILINA", tam.nome);
        try {
          const respostas = escutarImagens(page);
          const r = await page.goto(t.rota, { waitUntil: "domcontentloaded", timeout: 40_000 });
          expect(r?.status() ?? 0, `${t.linha} @${tam.nome}: HTTP`).toBeLessThan(400);
          await expect.poll(() => new URL(page.url()).pathname, { message: `${t.linha} @${tam.nome}: caiu fora da tela`, timeout: 15_000 }).toBe(caminhoEsperado(t.rota, tam.width));
          await page.locator("main").first().waitFor({ timeout: 20_000 }).catch(() => {});
          const achados = await varrerPagina(page, respostas);
          for (const classe of Object.keys(CLASSES) as Classe[]) {
            for (const a of achados[classe]) console.log(`S6|${classe}|${tam.nome}|${t.linha}|${a}`);
          }
          const texto = (await page.locator("main").first().innerText().catch(() => "")) ?? "";
          const palavra = texto.match(FORA_DO_VOCABULARIO)?.[0] ?? null;
          if (palavra) console.log(`S6|vocabulario|${tam.nome}|${t.linha}|${palavra}`);
          const cheios = await page.locator('main [data-cta="primary"]').filter({ visible: true }).count();
          if (cheios > 1) console.log(`S6|botoes-cheios|${tam.nome}|${t.linha}|${cheios}`);
          const casa = await medidasDaCasa(page);
          for (const l of casa.letraPequena) console.log(`S6|letra<12|${tam.nome}|${t.linha}|${l}`);
          const alvoPequeno = await alvosSemArea(page);
          for (const a of alvoPequeno) console.log(`S6|alvo<44|${tam.nome}|${t.linha}|${a}`);
          relatorio[tam.nome] = { achados, vocabulario: palavra, botoesCheios: cheios, ...casa, alvoPequeno };
          mkdirSync(SAIDA, { recursive: true });
          await page.screenshot({ path: `${SAIDA}/${t.linha}-${tam.nome}.png`, fullPage: true });
        } finally {
          await page.context().close();
        }
      }
      writeFileSync(`${SAIDA}/${t.linha}.json`, JSON.stringify({ linha: t.linha, relatorio }, null, 2));
    });
  }
});
