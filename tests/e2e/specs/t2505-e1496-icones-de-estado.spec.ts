import { test, expect, type Locator, type Page } from "@playwright/test";
import { NO_LABORATORIO, apagarContas, criarConta, entrar, novaSenha, novoSufixo } from "../fixtures/laboratorio";

/*
  T2505 — E1496, achado do Daniel no uso real (15/12, print de /dashboard/conta/dados): no cartão "Quando cada dado é
  pedido", o estado de cada linha é o ícone de estado do conjunto do site (lucide: o certo dentro de um círculo no feito,
  o círculo no pendente), nunca um glifo solto nem o certo nu. Os ícones têm o mesmo tamanho e a mesma coluna nas
  quatro linhas, e o texto de estado à direita fica alinhado num ponto só (E67c). O mesmo na lista dos papéis
  (Conta › Como você usa a Viva), que a varredura achou com o certo nu. A 390 e a 1280 px.
  Pista 4 (IC-1, IC-2): a cor separa o feito (o verde da marca, #1C6B3A) do pendente, e o ícone fica na mesma altura
  em relação ao título em todas as linhas.
  Unitário: src/components/account/e1496-icones-de-estado.test.ts.
*/
const senha = novaSenha();
const sufixo = novoSufixo();
const eva = { email: `eva.t2505.${sufixo}@lab.vivanomads.test`, nome: "Eva Lima", role: "tenant" as const };
const ids: { eva?: string } = {};
const VERDE_FOREST = "rgb(28, 107, 58)"; // #1C6B3A
const GLIFOS =/[✓✔✗✘○●◯☐☑☒◉✅❌]/;

/** O ícone de estado de cada linha: a classe do lucide, a caixa e se há glifo de texto na linha. */
async function estados(linhas: Locator, atributo: "data-feito" | "data-ativo") {
  return linhas.evaluateAll(
    (els, [attr, glifos]) =>
      els.map((li) => {
        const svg = li.querySelector("svg");
        const r = svg?.getBoundingClientRect();
        // O título da linha: o primeiro texto do bloco ao lado do ícone.
        const titulo = svg?.nextElementSibling?.firstElementChild ?? null;
        const rt = titulo?.getBoundingClientRect();
        return {
          feito: li.getAttribute(attr as string) === "1",
          classe: svg ? [...svg.classList].find((c) => /^lucide-/.test(c)) ?? null : null,
          w: r ? Math.round(r.width) : 0,
          h: r ? Math.round(r.height) : 0,
          x: r ? Math.round(r.left) : -1,
          cor: svg ? getComputedStyle(svg).color : null,
          dy: r && rt ? Math.round(r.top - rt.top) : null,
          glifo: new RegExp(glifos as string).test(li.textContent ?? ""),
        };
      }),
    [atributo, GLIFOS.source],
  );
}

function conferir(lista: Awaited<ReturnType<typeof estados>>) {
  expect(lista.length).toBeGreaterThan(0);
  for (const e of lista) {
    expect(e.classe, JSON.stringify(e)).toBe(e.feito ? "lucide-circle-check" : "lucide-circle");
    expect(e.glifo, JSON.stringify(e)).toBe(false);
    expect([e.w, e.h]).toEqual([16, 16]);
  }
  expect(new Set(lista.map((e) => e.x)).size, "a mesma coluna").toBe(1);
  // IC-1 (Pista 4): a cor separa o feito do pendente; o feito é o verde da marca (--color-forest, #1C6B3A).
  const feitos = lista.filter((e) => e.feito);
  const pendentes = lista.filter((e) => !e.feito);
  expect(feitos.length, "há um feito").toBeGreaterThan(0);
  expect(pendentes.length, "há um pendente").toBeGreaterThan(0);
  for (const e of feitos) expect(e.cor, JSON.stringify(e)).toBe(VERDE_FOREST);
  for (const e of pendentes) expect(e.cor, JSON.stringify(e)).not.toBe(VERDE_FOREST);
  // IC-2 (Pista 4): o ícone fica na mesma altura em relação ao título em todas as linhas.
  expect(lista.every((e) => e.dy !== null), "cada ícone tem o título ao lado").toBe(true);
  expect(new Set(lista.map((e) => e.dy)).size, `o mesmo top − top do título: ${JSON.stringify(lista.map((e) => e.dy))}`).toBe(1);
}

async function semEstouro(p: Page) {
  expect(await p.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1);
}

test.describe("T2505 — E1496: os estados com os ícones do conjunto, sem glifo solto", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório.");
  test.describe.configure({ mode: "serial", timeout: 180_000 });

  test.beforeAll(async () => {
    ids.eva = await criarConta(eva, senha);
  });
  test.afterAll(async () => {
    await apagarContas([ids.eva]);
  });

  for (const largura of [390, 1280] as const) {
    test(`${largura} px — "Quando cada dado é pedido" (Conta › Meus dados)`, async ({ browser }) => {
      const p = await entrar(browser, eva.email, senha);
      await p.setViewportSize({ width: largura, height: largura === 390 ? 844 : 900 });
      await p.goto("/dashboard/conta/dados");
      const cartao = p.getByTestId("degraus-perfil");
      await expect(cartao).toBeVisible({ timeout: 20_000 });
      const linhas = cartao.locator("li[data-degrau]");
      const lista = await estados(linhas, "data-feito");
      conferir(lista);
      // Um feito e um pendente, pelo menos: o e-mail da conta de laboratório já vem confirmado; a identidade, não.
      expect(lista.some((e) => e.feito)).toBe(true);
      expect(lista.some((e) => !e.feito)).toBe(true);
      // E67c: o texto de estado à direita começa no mesmo ponto em todas as linhas.
      const xs = await cartao.getByTestId("degrau-estado").evaluateAll((els) => els.map((e) => Math.round(e.getBoundingClientRect().left)));
      expect(new Set(xs).size).toBe(1);
      await semEstouro(p);
    });

    test(`${largura} px — os papéis (Conta › Como você usa a Viva)`, async ({ browser }) => {
      const p = await entrar(browser, eva.email, senha);
      await p.setViewportSize({ width: largura, height: largura === 390 ? 844 : 900 });
      await p.goto("/dashboard/conta/papeis");
      const linhas = p.locator("li[data-papel]");
      await expect(linhas.first()).toBeVisible({ timeout: 20_000 });
      const lista = await estados(linhas, "data-ativo");
      conferir(lista);
      expect(lista.some((e) => e.feito)).toBe(true);
      await semEstouro(p);
    });
  }
});
