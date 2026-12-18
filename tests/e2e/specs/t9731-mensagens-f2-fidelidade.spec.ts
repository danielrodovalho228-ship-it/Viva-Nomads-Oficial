import { test, expect } from "@playwright/test";
import sharp from "sharp";
import { TOLERANCIA_FIDELIDADE, diferencaDePixels } from "../../../src/lib/cadastro-v2/fidelidade";
import { TEXTOS_CONVERSA_V29 } from "../../../src/lib/mensagens/conversa-v29";

/*
  t9731 — Mensagens, §29 fatia 2 (telas 7, 9 e 14 do mockup mensagens-sequencia-completa-celular-17-12.html). A rota do
  laboratório (/laboratorio/prototipos/mensagens/<tela>) mostra o componente REAL da conversa
  (src/components/mensagens/conversa-v29.tsx) com o ensaio montado pelas regras (lib/mensagens/conversa-v29-ensaio.ts).
  É comparada com as capturas do mockup (docs/capturas/mensagens-f2, ver o LEIA-ME), a 390. Diferença tolerada: 0,5%, a
  mesma conta das outras travas de fidelidade. Nenhuma zona tapada. Os textos fixos do mockup conferem-se um a um, exatos.
  As telas 3, 4 e 10 estão no #4612 e as 11 e 15 no #4615; o computador é a última fatia (ordem do §29).
  Não pede login (a rota do laboratório é pública fora da produção).
*/
test.use({ storageState: { cookies: [], origins: [] } });

const PASTA = "docs/capturas/mensagens-f2";
const T = TEXTOS_CONVERSA_V29;

async function rgba(png: Buffer | string) {
  const { data, info } = await sharp(png).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  return { data: new Uint8Array(data), largura: info.width, altura: info.height };
}

const TEXTOS: Record<7 | 9 | 14, string[]> = {
  7: [T.voltar, "Paulo Mendes", "Casa 3 quartos · Tibery", T.estadiaEmCurso.toUpperCase(), "Até 10 de abril · Contrato VN-2611-0087", T.textoDoChamado, T.abrirChamado, "Ontem · A Marina abriu um chamado: a torneira da cozinha"],
  9: [T.voltar, "Paulo Mendes", "Estadia terminada em 10 de abril", "A estadia terminou e o acerto foi fechado sem descontos", T.avalieEstadia, T.avaliarAgora, T.notaEncerrada],
  14: [T.voltar, "Paulo Mendes", T.perguntaFechada, "seg, 9:12", T.linhaPerguntaFechada, "O Paulo não respondeu", T.textoSemResposta, T.enviarPedido, T.verParecidas],
};

test.describe("t9731 — Mensagens, fatia 2 (telas 7, 9 e 14) × o mockup, a 390 (0,5%) @S29", () => {
  for (const tela of [7, 9, 14] as const) {
    test(`tela ${tela} a 390 @S29`, async ({ page }) => {
      await page.setViewportSize({ width: 390, height: 1000 });
      await page.goto(`/laboratorio/prototipos/mensagens/${tela}`);
      await expect(page.getByTestId("mensagens-prototipo")).toHaveAttribute("data-tela", String(tela), { timeout: 30_000 });
      await page.evaluate(() => document.fonts.ready);
      await page.addStyleTag({ content: "nextjs-portal{display:none !important}" });
      const quadro = page.getByTestId("conversa-v29");

      const linhas = (await quadro.innerText()).split("\n").map((l) => l.trim()).filter(Boolean);
      expect(linhas.filter((l) => TEXTOS[tela].includes(l)), "os textos fixos do mockup, exatos e pela ordem").toEqual(TEXTOS[tela]);
      if (tela === 9) {
        await expect(page.getByTestId("conversa-v29-caixa")).toBeDisabled();
        await expect(page.getByTestId("conversa-v29-caixa")).toHaveAttribute("placeholder", T.conversaEncerrada);
      }

      const real = await rgba(await quadro.screenshot({ animations: "disabled" }));
      const base = await rgba(`${PASTA}/tela${tela}-390.png`);
      expect(`${real.largura}×${real.altura}`, "o tamanho do quadro é o da captura do mockup").toBe(`${base.largura}×${base.altura}`);
      const d = diferencaDePixels(real.data, base.data, real.largura, real.altura, []);
      test.info().annotations.push({ type: "fidelidade", description: `tela ${tela}: ${(d.fracao * 100).toFixed(3)}% (${d.diferentes} de ${d.comparados})` });
      expect(d.fracao, `tela ${tela}: ${(d.fracao * 100).toFixed(3)}% diferente`).toBeLessThanOrEqual(TOLERANCIA_FIDELIDADE);
    });
  }
});
