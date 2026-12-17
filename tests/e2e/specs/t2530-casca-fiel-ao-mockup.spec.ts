import { test, expect, type Locator, type Page } from "@playwright/test";
import { NO_LABORATORIO, adm, apagarContas, criarConta, entrar, novaSenha, novoSufixo } from "../fixtures/laboratorio";
import { abrirGrupo, abrirMenu, barraDeBaixo, faixa, painelDoMenu } from "../fixtures/menu-unico";
import { VALORES_DO_MOCKUP as V } from "../../../src/lib/menu-unico/casca-estilo";

/*
  T2530 — seguimento da casca da Conta (SEQ-2 a SEQ-5, SEQ-7 a SEQ-11; ordem do coordenador via Gerente, 16/12): a
  casca do menu único medida, a 390 e a 1280, contra os valores dos mockups aprovados (menus-laterais-celular.html e
  menus-laterais-desktop.html, ramo `mockups`, 139ae1d3; varredura da Pista 4 7734995504), lidos de uma só fonte:
  VALORES_DO_MOCKUP em src/lib/menu-unico/casca-estilo.ts. Mede o estilo calculado pelo navegador (cor, tamanho, peso,
  raio, sombra, largura), não a classe: o que o olho vê.
  1. Numa tela REAL da Conta (dono no laboratório): o sino, a foto, o ≡, o painel (largura e sombra), o item, a folha,
     a marca do atual, a seta, o ×, o cartão do perfil; a 1280 as ligações da faixa; a 390 a barra de baixo, sem aba
     atual (decisão do Gerente: nas telas da Conta nenhuma aba fica atual).
  2. No protótipo (rota pública do laboratório, com contagens de exemplo): o contador do sino e a aba atual da barra,
     que a tela real de um dono novo não tem.
  A comparação de píxeis de 0,5% com as capturas de referência é a da t2472 (protótipo) e da t2404 (casca real).
  Decisões que afastam do mockup, anotadas na fonte: 11 px nos rótulos e no contador (regra 75); o logótipo oficial.
*/
const senha = novaSenha();
const sufixo = novoSufixo();
const dono = { email: `dono.t2530.${sufixo}@lab.vivanomads.test`, nome: "Rui Casca", role: "owner" as const };
const ids: string[] = [];
const TELA = "/dashboard/conta/taxas-e-pagamentos";

async function naLargura(p: Page, largura: number) {
  await p.setViewportSize({ width: largura, height: largura === 390 ? 844 : 900 });
}

type Medida = { largura: number; altura: number; cor: string; fundo: string; tamanho: number; peso: string; raio: string; sombra: string; borda: string; bordaCor: string; traco: string };
async function medir(l: Locator): Promise<Medida> {
  await expect(l).toBeVisible();
  return l.evaluate((el) => {
    const s = getComputedStyle(el);
    const r = el.getBoundingClientRect();
    return {
      largura: Math.round(r.width * 10) / 10,
      altura: Math.round(r.height * 10) / 10,
      cor: s.color,
      fundo: s.backgroundColor,
      tamanho: parseFloat(s.fontSize),
      peso: s.fontWeight,
      raio: s.borderTopLeftRadius,
      sombra: s.boxShadow,
      borda: `${s.borderTopWidth} ${s.borderTopStyle} ${s.borderTopColor}`,
      bordaCor: s.borderTopColor,
      traco: s.stroke,
    };
  });
}

/** O que o navegador calcula, nesta página, para a borda escrita no mockup (ex.: "1.5px solid rgb(216, 226, 222)"). */
async function bordaDoMockup(p: Page, borda: string): Promise<string> {
  return p.evaluate((b) => {
    const d = document.createElement("div");
    d.style.border = b;
    document.body.appendChild(d);
    const s = getComputedStyle(d);
    const r = `${s.borderTopWidth} ${s.borderTopStyle} ${s.borderTopColor}`;
    d.remove();
    return r;
  }, borda);
}

test.describe("T2530 — a casca do menu único fiel ao mockup, a 390 e a 1280 (SEQ-2..5, SEQ-7..11)", () => {
  test.describe.configure({ mode: "serial", timeout: 240_000 });

  test.describe("na tela real da Conta", () => {
    test.skip(!NO_LABORATORIO, "Só no laboratório.");
    test.beforeAll(async () => {
      ids.push(await criarConta(dono, senha));
      await adm().from("profiles").update({ is_teste: true }).in("id", ids);
    });
    test.afterAll(async () => {
      await apagarContas(ids);
    });

    for (const largura of [390, 1280] as const) {
      test(`${largura} px: a faixa, o painel e a barra com os valores do mockup`, async ({ browser }) => {
        const p = await entrar(browser, dono.email, senha);
        await naLargura(p, largura);
        await p.goto(TELA, { waitUntil: "domcontentloaded" });
        await expect(p.locator("h1:visible")).toHaveCount(1, { timeout: 30_000 });
        await p.evaluate(() => document.fonts.ready);
        const f = faixa(p);

        await test.step("SEQ-2: o sino, círculo de 34 com a borda de 1,5", async () => {
          const m = await medir(f.getByTestId("mu-sino-circulo"));
          expect([m.largura, m.altura]).toEqual([V.sino.lado, V.sino.lado]);
          // A borda de 1,5 px do mockup: o Chromium arredonda a largura da borda ao píxel do aparelho (a 1x dá 1 px), e o
          // mockup aberto no mesmo navegador também. Compara-se com uma amostra da borda do mockup na mesma página.
          expect(m.borda).toBe(await bordaDoMockup(p, V.sino.borda));
          expect(m.fundo).toBe(V.sino.fundo);
          expect(m.raio).not.toBe("0px");
          expect((await medir(f.getByTestId("mu-sino-circulo").locator("svg"))).cor).toBe(V.sino.traco);
        });
        await test.step("SEQ-3: a foto de 34, #0E7C86, iniciais brancas a 800", async () => {
          const m = await medir(f.getByTestId("mu-foto").getByTestId("mu-bolinha"));
          expect([m.largura, m.altura]).toEqual([V.foto.lado, V.foto.lado]);
          expect([m.fundo, m.cor, m.peso, m.tamanho]).toEqual([V.foto.fundo, V.foto.cor, V.foto.peso, V.foto.tamanho]);
        });
        await test.step("SEQ-4: o ≡ num quadrado de 38, raio 10, #0B5136, traço branco", async () => {
          const m = await medir(f.getByTestId("mu-abrir-menu-quadrado"));
          expect([m.largura, m.altura, m.raio, m.fundo]).toEqual([V.menu.lado, V.menu.lado, V.menu.raio, V.menu.fundo]);
          expect((await medir(f.getByTestId("mu-abrir-menu-quadrado").locator("svg"))).cor).toBe(V.menu.traco);
        });
        if (largura === 1280) {
          await test.step("SEQ-5: as ligações da faixa a 13 px #5D7280", async () => {
            const abas = f.getByTestId("mu-faixa-aba");
            const n = await abas.count();
            expect(n, "a faixa do computador tem ligações").toBeGreaterThan(0);
            for (let i = 0; i < n; i++) {
              const m = await medir(abas.nth(i));
              expect(m.tamanho).toBe(V.abaDaFaixa.tamanho);
              if ((await abas.nth(i).getAttribute("aria-current")) !== "page") expect(m.cor).toBe(V.abaDaFaixa.cor);
            }
          });
        } else {
          await test.step("SEQ-11: a barra de baixo, rótulos a 11 px #5D7280, ícones de 21, nenhuma aba atual na Conta", async () => {
            const abas = barraDeBaixo(p).getByTestId("mu-aba");
            const n = await abas.count();
            expect(n).toBeGreaterThan(0);
            await expect(barraDeBaixo(p).locator('[aria-current="page"]')).toHaveCount(0);
            for (let i = 0; i < n; i++) {
              expect((await medir(abas.nth(i))).cor).toBe(V.aba.cor);
              expect((await medir(abas.nth(i).locator("[data-rotulo]"))).tamanho).toBe(V.aba.tamanho);
              const ic = await medir(abas.nth(i).locator("svg").first());
              expect([ic.largura, ic.altura]).toEqual([V.aba.icone, V.aba.icone]);
            }
          });
        }

        const painel = await abrirMenu(p);
        await test.step("SEQ-7: o painel com a largura e a sombra do mockup", async () => {
          await expect.poll(async () => (await medir(painel)).largura).toBe(largura === 390 ? V.painel.celular : V.painel.computador);
          // O Tailwind v4 compõe a sombra com camadas de anel vazias (transparentes, 0 px) à frente; o que se vê é a camada
          // que sobra, que tem de ser exatamente a do mockup (e uma só).
          const camadas = (await medir(painel)).sombra.split(/,(?![^(]*\))/).map((c) => c.trim()).filter((c) => !/^rgba\(0, 0, 0, 0\) 0px 0px 0px 0px$/.test(c));
          expect(camadas).toEqual([largura === 390 ? V.painel.sombraCelular : V.painel.sombraComputador]);
        });
        await test.step("SEQ-9: o × a #0A5C63", async () => {
          expect((await medir(painel.getByTestId("mu-fechar"))).cor).toBe(V.fechar.cor);
        });
        await test.step("SEQ-10: o cartão do perfil", async () => {
          const c = painel.getByTestId("mu-cartao-perfil");
          const m = await medir(c);
          expect([m.fundo, m.bordaCor, m.raio]).toEqual([V.cartao.fundo, V.cartao.borda, V.cartao.raio]);
          const foto = await medir(c.getByTestId("mu-bolinha"));
          expect([foto.largura, foto.altura]).toEqual([V.cartao.foto, V.cartao.foto]);
          const nome = await medir(c.getByText(dono.nome, { exact: true }));
          expect([nome.tamanho, nome.cor]).toEqual([V.cartao.nome.tamanho, V.cartao.nome.cor]);
          const ver = await medir(c.getByText("Ver perfil", { exact: true }));
          expect([ver.tamanho, ver.cor]).toEqual([V.cartao.ver.tamanho, V.cartao.ver.cor]);
        });
        await test.step("SEQ-8: o item 16,5/600 e a folha 15,5/500 a tinta; a seta #5D7280; a marca do atual #0B5136 a 800", async () => {
          const grupo = painelDoMenu(p).getByTestId("mu-grupo-conta");
          const item = await medir(grupo);
          expect([item.tamanho, item.peso, item.cor]).toEqual([V.item.tamanho, V.item.peso, V.item.cor]);
          expect((await medir(grupo.locator("svg").last())).cor).toBe(V.seta.cor);
          const filhos = await abrirGrupo(p, "conta");
          const folhas = filhos.getByTestId("mu-folha");
          const n = await folhas.count();
          expect(n).toBeGreaterThan(1);
          let atuais = 0;
          for (let i = 0; i < n; i++) {
            const m = await medir(folhas.nth(i));
            expect(m.tamanho).toBe(V.folha.tamanho);
            if ((await folhas.nth(i).getAttribute("aria-current")) === "page") {
              atuais++;
              expect([m.cor, m.peso], "a folha da tela atual").toEqual([V.marcaDoAtual.cor, V.marcaDoAtual.peso]);
            } else {
              expect([m.cor, m.peso]).toEqual([V.folha.cor, V.folha.peso]);
            }
          }
          expect(atuais, `a folha de ${TELA} é a atual`).toBe(1);
          await expect(filhos.locator(`[data-href="${TELA}"]`)).toHaveAttribute("aria-current", "page");
        });
        await p.context().close();
      });
    }
  });

  test.describe("no protótipo (contagens de exemplo)", () => {
    test.use({ storageState: { cookies: [], origins: [] } });
    for (const largura of [390, 1280] as const) {
      test(`${largura} px: o contador do sino a 11 px #C2410C a 800${largura === 390 ? "; a aba atual #0B5136 a 800" : ""}`, async ({ page }) => {
        await naLargura(page, largura);
        await page.goto("/laboratorio/prototipos/menu-unico/proprietario");
        await expect(page.getByTestId("mu-casca")).toBeVisible({ timeout: 30_000 });
        const circulo = faixa(page).getByTestId("mu-sino-circulo");
        // O contador é o único <span> filho do círculo (o outro filho é o <svg> do sino).
        const c = await medir(circulo.locator(":scope > span"));
        expect([c.fundo, c.cor, c.peso, c.tamanho]).toEqual([V.contagem.fundo, V.contagem.cor, V.contagem.peso, V.contagem.tamanho]);
        if (largura === 390) {
          const atual = barraDeBaixo(page).locator('[data-testid="mu-aba"][aria-current="page"]');
          await expect(atual).toHaveCount(1);
          const m = await medir(atual);
          expect([m.cor, m.peso]).toEqual([V.aba.corAtual, V.aba.pesoAtual]);
          expect((await medir(atual.locator("[data-rotulo]"))).tamanho).toBe(V.aba.tamanho);
        }
      });
    }
  });
});
