import { test, expect, type Page } from "@playwright/test";

/*
  t9625 — item 31 da lista-master (prova ao vivo do menu, 18/12, 21:09–21:27 CST; frente (a)) @E44: a pílula do seletor de
  modo cabe o nome inteiro de cada papel, sem corte nem sobreposição, nos três modos.
  O defeito visto ao vivo (ampliação a 1920): com três papéis, a pílula selecionada era estreita demais, "Proprietário"
  perdia o "o" final em branco fora dela, "Avaliador" tocava a borda direita e os ícones encostavam nos textos vizinhos.
  Medido no seletor REAL (o protótipo do laboratório, com a largura REAL do painel da casca: 308 no celular, 330 no
  computador — casca-estilo.ts):
  1. cada célula fica dentro da pílula;
  2. o nome de cada papel fica dentro da sua célula, com 6 px ou mais de cada lado;
  3. o polegar cobre a célula ativa inteira (o nome ativo, em branco, nunca sai dele);
  4. nenhum ícone encosta no texto de outra célula; com três células, nenhum ícone.
  A regra pura e as larguras medidas: src/lib/menu-unico/item31-pilula-cabe.test.ts.
*/
test.use({ storageState: { cookies: [], origins: [] } });

type Medida = { id: string; ativo: boolean; cel: [number, number]; texto: [number, number]; icone: [number, number] | null; polegar: [number, number] };

async function medir(p: Page): Promise<{ pilula: number; celulas: Medida[] }> {
  return p.getByTestId("mu-seletor-pilula").evaluate((pil) => {
    const r0 = pil.getBoundingClientRect();
    const pol = pil.querySelector('[data-testid="mu-seletor-polegar"]')!.getBoundingClientRect();
    const rel = (a: number, b: number): [number, number] => [a - r0.left, b - r0.left];
    const celulas = Array.from(pil.querySelectorAll<HTMLElement>(':scope > button, [data-testid="mu-seletor-anunciar"]')).map((c) => {
      const bc = c.getBoundingClientRect();
      // Só as letras (os nós de texto), sem o ícone nem o ponto.
      const letras: DOMRect[] = [];
      const andar = document.createTreeWalker(c, NodeFilter.SHOW_TEXT);
      for (let n = andar.nextNode(); n; n = andar.nextNode()) {
        if (!(n.textContent ?? "").trim()) continue;
        const f = document.createRange();
        f.selectNodeContents(n);
        letras.push(...Array.from(f.getClientRects()).filter((x) => x.width > 0));
      }
      const svg = c.querySelector("svg")?.getBoundingClientRect() ?? null;
      return {
        id: c.dataset.testid!.replace("mu-seletor-", ""),
        ativo: c.getAttribute("aria-checked") === "true",
        cel: rel(bc.left, bc.right),
        texto: rel(Math.min(...letras.map((x) => x.left)), Math.max(...letras.map((x) => x.right))),
        icone: svg ? rel(svg.left, svg.right) : null,
        polegar: rel(pol.left, pol.right),
      };
    });
    return { pilula: r0.width, celulas };
  });
}

const CASOS: { conta: string; modos: string[]; nomes: string[] }[] = [
  { conta: "dono&avaliador=1", modos: ["morador", "proprietario", "parceiro"], nomes: ["Morador", "Proprietário", "Avaliador"] },
  { conta: "morador&avaliador=1", modos: ["morador", "parceiro"], nomes: ["Morador", "Avaliador"] },
  { conta: "dono", modos: ["morador", "proprietario"], nomes: ["Morador", "Proprietário"] },
];

for (const [janela, painel] of [
  [390, 308],
  [1920, 330],
] as const) {
  test.describe(`t9625 — a pílula cabe o nome inteiro (${janela} px, painel de ${painel}) @E44`, () => {
    test.use({ viewport: { width: janela, height: 900 } });

    for (const caso of CASOS) {
      for (const modo of caso.modos) {
        test(`${caso.nomes.join(" · ")} — modo ${modo}`, async ({ page }) => {
          await page.goto(`/laboratorio/prototipos/seletor-de-modo?conta=${caso.conta}&modo=${modo}&largura=${painel}&candidaturas=2&mensagens=1`);
          const pilula = page.getByTestId("mu-seletor-pilula");
          await expect(pilula).toBeVisible();
          await expect(page.getByTestId("prototipo-seletor-painel")).toHaveCSS("width", `${painel}px`);
          // Os nomes inteiros, sem reticências nem corte no texto.
          for (const nome of caso.nomes) await expect(pilula.getByRole("radio", { name: nome, exact: true })).toHaveText(nome);
          const ativo = page.getByTestId(`mu-seletor-${modo}`);
          await expect(ativo).toHaveAttribute("aria-checked", "true");
          // O polegar parado (a transição de 450 ms acabou): a posição deixa de mudar.
          let antes = "";
          await expect
            .poll(async () => {
              const agora = (await medir(page)).celulas.find((c) => c.ativo)!.polegar.map((n) => n.toFixed(1)).join();
              const parado = agora === antes;
              antes = agora;
              return parado;
            }, { timeout: 5_000, intervals: [200] })
            .toBe(true);

          const { pilula: largura, celulas } = await medir(page);
          const tres = celulas.length >= 3;
          for (const c of celulas) {
            // 1. a célula dentro da pílula (a borda de 1 px e o p-1 ficam de fora).
            expect(c.cel[0], `${c.id}: a célula começa dentro da pílula`).toBeGreaterThanOrEqual(4.5);
            expect(c.cel[1], `${c.id}: a célula acaba dentro da pílula`).toBeLessThanOrEqual(largura - 4.5);
            // 2. o nome dentro da célula, com folga.
            expect(c.texto[0] - c.cel[0], `${c.id}: folga à esquerda do nome`).toBeGreaterThanOrEqual(6);
            expect(c.cel[1] - c.texto[1], `${c.id}: folga à direita do nome`).toBeGreaterThanOrEqual(6);
            // 4. o ícone: nenhum com três células; com duas, dentro da sua célula e antes do seu nome.
            if (tres) expect(c.icone, `${c.id}: sem ícone na pílula de três`).toBeNull();
            else if (c.icone) {
              expect(c.icone[0]).toBeGreaterThanOrEqual(c.cel[0]);
              expect(c.icone[1]).toBeLessThanOrEqual(c.texto[0]);
            }
            for (const outra of celulas) {
              if (outra === c || !c.icone) continue;
              const sobrepoe = c.icone[0] < outra.texto[1] && outra.texto[0] < c.icone[1];
              expect(sobrepoe, `o ícone de ${c.id} encosta no nome de ${outra.id}`).toBe(false);
            }
          }
          // 3. o polegar cobre a célula ativa inteira, e por isso o nome ativo (em branco).
          const a = celulas.find((c) => c.ativo)!;
          expect(a.polegar[0]).toBeLessThanOrEqual(a.texto[0] - 6);
          expect(a.polegar[1]).toBeGreaterThanOrEqual(a.texto[1] + 6);
          expect(Math.abs(a.polegar[0] - a.cel[0])).toBeLessThanOrEqual(1);
          expect(Math.abs(a.polegar[1] - a.cel[1])).toBeLessThanOrEqual(1);
          // A pílula compacta marca-se (a t2512 continua a medir a de duas células contra o mockup A).
          if (tres) await expect(pilula).toHaveAttribute("data-compacta", "sim");
          else await expect(pilula).not.toHaveAttribute("data-compacta");
        });
      }
    }
  });
}
