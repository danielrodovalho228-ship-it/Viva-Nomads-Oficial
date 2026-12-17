import { test, expect } from "@playwright/test";
import { NO_LABORATORIO } from "../fixtures/laboratorio";
import { TAMANHOS, abrirComoConta, lerMassa, temContaVarredura } from "../fixtures/varredura";
import { caminhoEsperado } from "../fixtures/destino-da-conta";
import { telasS6 } from "../fixtures/s6-telas";
import { medirCompactos } from "../fixtures/compactos-toque";

/*
  T2345 — S6-4 (coordenador, 07/12): os botões compactos mantêm os 40 px à vista e a área de toque EFETIVA chega a
  44 px por uma extensão invisível no próprio componente, sem mudar o layout e sem sobreposição entre vizinhos.
  Nenhuma exceção registada. A 390 px, nas 14 telas da Superfície 6 com a conta INQUILINA: cada alvo com caixa entre
  36 e 43,5 px tem a área real de 44 × 44 (helper do E1033) e a área efetiva dele não se sobrepõe à de outro compacto.
*/
const CELULAR = TAMANHOS.find((t) => t.nome === "390")!;

test.describe("T2345 — S6-4: compactos com área de toque de 44 px a 390 (INQUILINA)", () => {
  test.skip(!NO_LABORATORIO, "precisa do laboratório (contas de teste)");
  test.beforeEach(({}, info) => {
    test.skip(info.project.name !== "chromium", "roda só no projeto chromium (o tamanho sai dentro do teste)");
  });

  for (const t of telasS6()) {
    test(`${t.linha} (${t.rota.replace(/[0-9a-f-]{36}/, ":id")})`, async ({ browser }) => {
      test.setTimeout(150_000);
      test.skip(!lerMassa() || !temContaVarredura("INQUILINA"), "sem a conta INQUILINA na massa");
      const tam = CELULAR;
      const { page } = await abrirComoConta(browser, "INQUILINA", tam.nome);
      try {
        const r = await page.goto(t.rota, { waitUntil: "domcontentloaded", timeout: 40_000 });
        expect(r?.status() ?? 0, `${t.linha}: HTTP`).toBeLessThan(400);
        // ASSERÇÃO ALTERADA (ordem 664): t.destino é a tela que só leva a outra por decisão registrada (morador-pedir: E1391 D4,
        // PR #4529); sem destino, o de sempre (caminhoEsperado).
        await expect.poll(() => new URL(page.url()).pathname, { message: `${t.linha} @${tam.nome}: caiu fora da tela`, timeout: 15_000 }).toBe(t.destino ?? caminhoEsperado(t.rota, tam.width));
        await page.locator("main").first().waitFor({ timeout: 20_000 }).catch(() => {});
        await page.waitForLoadState("networkidle", { timeout: 10_000 }).catch(() => {});
        const m = await medirCompactos(page);
        console.log(`S6-4|${t.linha}|compactos=${m.total}|sem-area=${m.semArea.length}|sobrepostos=${m.sobrepostos.length}`);
        expect(m.semArea, `${t.linha}: compacto sem área de toque de 44 px`).toEqual([]);
        expect(m.sobrepostos, `${t.linha}: áreas de toque sobrepostas`).toEqual([]);
      } finally {
        await page.context().close();
      }
    });
  }
});
