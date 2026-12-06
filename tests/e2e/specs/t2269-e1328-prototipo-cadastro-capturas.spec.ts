import { test, expect } from "@playwright/test";
import { mkdirSync, writeFileSync } from "node:fs";
import { PASTA_CAPTURAS, capturasDoPrototipo } from "../../../src/lib/prototipos/cadastro/fixtures";

/*
  t2269 — E1328 (Cadastro v2, etapa A): as capturas do protótipo das telas do cadastro, a 390×844 e a 1440×900, em
  cada etapa e cada estado (vazio, meio preenchido, com pendências, com erro; o Passo 5 nas três partes). São o mockup
  que o Daniel aprova e, depois, a linha de base da trava de fidelidade (diferença tolerada de 0,5%; zonas tapadas:
  "Guardado há…" e o mapa, marcados com data-testid="v2-guardado" e data-mascara="mapa"). Com cada imagem, o texto
  visível da página (.txt), que a t2281 compara exato.
  A rota só existe fora da produção (404 em produção). Página inteira, deslogada, sem animações.
  Regerar: TESTES_BASE_URL=… npx playwright test tests/e2e/specs/t2269-e1328-prototipo-cadastro-capturas.spec.ts --project=chromium --trace off
*/
test.use({ storageState: { cookies: [], origins: [] } });

mkdirSync(PASTA_CAPTURAS, { recursive: true });

for (const c of capturasDoPrototipo()) {
  test(`t2269: ${c.arquivo}`, async ({ page }) => {
    // O calendário do Passo 9 depende do dia de hoje: relógio fixo, para a linha de base se reproduzir em qualquer dia.
    await page.clock.setFixedTime(new Date("2026-12-04T12:00:00-03:00"));
    await page.setViewportSize({ width: c.largura, height: c.altura });
    await page.goto(c.rota);
    await expect(page.getByTestId("v2-moldura")).toBeVisible();
    await expect(page.getByTestId("v2-topo-texto")).toHaveText(new RegExp(`^${c.n} de 10 · `));
    if (c.estado === "erro") await expect(page.getByTestId("v2-erro").first()).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
    await page.waitForFunction(() => [...document.images].every((i) => i.complete));
    // Página inteira: o rodapé fixo vai para o fim do documento (como fica ao rolar até ao fim), em vez de ficar a meio da
    // imagem; e o indicador do modo de desenvolvimento do Next não entra na captura.
    await page.addStyleTag({ content: '[data-testid="v2-rodape"]{position:absolute !important} nextjs-portal{display:none !important}' });
    await page.screenshot({ path: `${PASTA_CAPTURAS}/${c.arquivo}`, fullPage: true, animations: "disabled" });
    // Mordida da Pista 3 (05/12, P10–P13): ao lado da imagem, o texto visível da página — a t2281 compara-o EXATO (uma
    // palavra trocada mexe em menos de 0,5% dos píxeis e passaria só pela imagem).
    writeFileSync(`${PASTA_CAPTURAS}/${c.arquivo.replace(/\.png$/, ".txt")}`, await page.locator("body").innerText());
  });
}
