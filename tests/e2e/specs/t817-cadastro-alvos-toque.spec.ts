import { test, expect, type Page } from "@playwright/test";
import { areaDeToque } from "../fixtures/area-toque";
import { NO_LABORATORIO, adm, apagarContas, criarConta, entrarNaPagina, novaSenha, novoSufixo } from "../fixtures/laboratorio";
import { noPasso } from "../fixtures/cadastro";
import { comServicos } from "../fixtures/servicos-publicos";

/*
  T817 — varredura 02/11 (Pista A): no cadastro do anúncio, num aparelho de toque (390 e 768 px), os controles pequenos
  têm alvo de 44 px — interruptores dos blocos opcionais (Regras), "−"/"+" e o número dos contadores (Detalhes), "Ver fotógrafos
  na cidade do imóvel" (Fotos), "Adicionar faixa de desconto" (Preço) e "Faltam N itens…" (Revisão). Sem rolagem lateral.
*/
const SAIDA = "tests/laboratorio/saida";
const senha = novaSenha();
const sufixo = novoSufixo();
const dono = { email: `dono.t817.${sufixo}@lab.vivanomads.test`, nome: "Tina Toque", role: "owner" as const };
const ids: Record<string, string> = {};
/** E1033: a área de toque REAL (9 pontos da caixa 44×44 com elementFromPoint), não a altura do ::after. */
const alvo = async (p: Page, sel: string) => (await areaDeToque(p.locator(sel).first())).faltam;

test.describe("T817 — cadastro: alvos de toque de 44 px", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório.");
  test.describe.configure({ mode: "serial", timeout: 150_000 });
  test.beforeAll(async () => {
    ids.dono = await criarConta(dono, senha);
    await adm().from("profiles").update({ is_teste: true }).eq("id", ids.dono);
  });
  test.afterAll(async () => {
    await apagarContas([ids.dono]);
  });

  for (const w of [390, 768] as const) {
    test(`a ${w} px (toque): os controles pequenos do cadastro com 44 px`, async ({ browser }) => {
      const ctx = await browser.newContext({ viewport: { width: w, height: w === 390 ? 844 : 1024 }, hasTouch: true, isMobile: true });
      const p = await entrarNaPagina(await ctx.newPage(), dono.email, senha);
      const passos: [string, string][] = [
        ["detalhes", '[data-testid="contador"] button'],
        ["detalhes", '[data-testid="contador-miolo"]'],
        ["regras", '[data-testid$="-toggle"][role="switch"]'],
        // E1368 (portas internas): as portas para os serviços seguem a flag (fixtures/servicos-publicos.ts); escondidas, saem daqui.
        ...comServicos<[string, string]>(["fotos", '[data-testid="porta-fotografo-link"]']),
        ["preco", '[data-testid="adicionar-faixa"]'],
        // MUDANÇA DECLARADA (E1328, etapa D — Passo 10, decisão do coordenador de 06/12): o motivo que se toca é o
        // v2-publicar-motivo, só no telemóvel (<640 px, logo acima do rodapé); a partir de 640 px o motivo é texto no
        // rodapé, ao lado do "Publicar anúncio" (v2-publicar-motivo-rodape, não é controle) — a 768 não há alvo a medir.
        ["revisao", '[data-testid="v2-publicar-motivo"]:visible'],
      ];
      for (const [etapa, sel] of passos) {
        await p.goto(`/dashboard/imoveis/novo?etapa=${etapa}`, { waitUntil: "domcontentloaded" });
        await noPasso(p, etapa as Parameters<typeof noPasso>[1], 30_000);
        // MUDANÇA DECLARADA (E1328, etapa D — Passo 2, regra W-1): o link dos fotógrafos mora no grupo fechado
        // "Fotógrafo profissional"; o dono abre o grupo antes de tocar no link.
        if (etapa === "fotos") await p.getByTestId("v2-grupo-fotografo").locator("summary").click();
        const n = await p.locator(sel).count();
        test.skip(n === 0 && etapa !== "preco" && etapa !== "revisao", `Sem ${sel} na etapa ${etapa}.`);
        if (n === 0) continue; // "Adicionar faixa" some no limite de faixas; o motivo só aparece se falta algo
        expect(await alvo(p, sel), `${etapa}: ${sel}`).toEqual([]);
        expect(await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(1);
        await p.screenshot({ path: `${SAIDA}/t817-${etapa}-${w}.png` });
      }
      await ctx.close();
    });
  }
});
