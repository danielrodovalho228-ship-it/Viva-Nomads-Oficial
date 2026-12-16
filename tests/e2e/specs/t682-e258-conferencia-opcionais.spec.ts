import { test, expect } from "@playwright/test";
import { abrirGrupoComodidades } from "../fixtures/cadastro";
import { NO_LABORATORIO, adm, apagarContas, criarConta, novaSenha, novoSufixo } from "../fixtures/laboratorio";
import { abrirPasso, prepararRascunho } from "../fixtures/rascunho-cadastro";
import { NOTA_SEM_DATA_INICIO } from "../../../src/lib/anuncio/assistente-dez-etapas";
import { ROTULO_FALTA_DISPONIBILIDADE } from "../../../src/lib/anuncio/nada-nasce-decidido";

/*
  T682 — E258 (travessia 1→10 do QA, 30/10). 1280 e 390, com prints.
   (a) Endereço "feito" sem CEP: a lista diz que o "O que tem por perto" fica de fora; com CEP, a nota some. O Passo 5
       diz a mesma regra (CEP e rua, no Passo 3; o CEP não segura a publicação).
   (b) Disponibilidade sem "Disponível a partir de" nem "Já está livre": ASSERÇÃO ALTERADA (ORDEM-DUET-2038, E1322 —
       "nada nasce decidido", PR #4363): antes o item vinha "feito" com a nota da data não informada (E616); agora o item
       falta e a linha diz o que falta, com o texto aprovado. Com a data, "Disponível a partir de dd/mm/aaaa" (não muda).
   (c) Passo 5: cada bloco diz como grava — Ruído e Extras no botão; acessibilidade a cada toque.
*/
const SAIDA = "tests/laboratorio/saida";
const senha = novaSenha();
const sufixo = novoSufixo();
const dono = { email: `dono.t682.${sufixo}@lab.vivanomads.test`, nome: "Nina Conferencia", role: "owner" as const };
const ids: { dono?: string; semCep?: string; comCep?: string } = {};
const BASE = { street: "Rua Santos Dumont", numero: "100", neighborhood: "Centro", city: "Uberlândia", uf: "MG", minPeriod: "30", maxPeriod: "180", monthlyPrice: "3200", bathrooms: "1", areaM2: "40", bedrooms: "1", etapaMax: 9 };

test.describe("T682 — E258: a conferência explica o opcional vazio; o Passo 5 diz como cada bloco grava", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório.");
  test.describe.configure({ mode: "serial", timeout: 180_000 });

  test.beforeAll(async () => {
    ids.dono = await criarConta(dono, senha);
    await adm().from("profiles").update({ is_teste: true }).eq("id", ids.dono);
    ids.semCep = await prepararRascunho(ids.dono, `Studio sem CEP ${sufixo}`, { ...BASE, cep: "" });
    ids.comCep = await prepararRascunho(ids.dono, `Studio com CEP ${sufixo}`, { ...BASE, cep: "38400-060", availableFrom: "2026-12-01" });
  });
  test.afterAll(async () => {
    await apagarContas([ids.dono]);
  });

  for (const w of [1280, 390] as const) {
    // MUDANÇA DECLARADA (E1328, etapa D — Passo 10, decisão do coordenador de 06/12): a lista da Revisão só mostra os
    // passos COM pendência (pendenciasParaPublicar) — já não há linha "feita" nem as notas do opcional vazio
    // (conferencia-nota-*). Prova-se o que ficou: sem CEP, o Endereço (Passo 3) não entra no que falta (o opcional vazio não
    // segura a publicação); sem data de início, o Passo 9 só pede a data (resposta obrigatória desde o E1322); e nenhuma
    // nota aparece na lista.
    test(`(a)(b) ${w} px — Passo 10: o opcional vazio não entra no que falta`, async ({ browser }) => {
      const p = await abrirPasso(browser, { email: dono.email, senha }, ids.semCep!, "revisao", w);
      const lista = p.getByTestId("v2-revisao-falta");
      await expect(lista).toBeVisible({ timeout: 30_000 });
      await expect(p.locator("#falta-titulo")).not.toHaveText("");
      // Asserção alterada (E1436 fatia 1, 12/12): na ordem nova o Endereço é o Passo 2 e a Disponibilidade o Passo 7.
      await expect(lista.getByTestId("v2-revisao-passo-2")).toHaveCount(0);
      // A data de início é resposta obrigatória desde o E1322 (nada nasce decidido): o Passo 9 aparece só com esse item,
      // na frase da prontidão — nunca com a nota do opcional vazio.
      await expect(lista.getByTestId("v2-revisao-passo-7").locator("li")).toHaveText([new RegExp(`^${ROTULO_FALTA_DISPONIBILIDADE}`)]);
      await expect(p.locator('[data-testid^="conferencia-nota-"]')).toHaveCount(0);
      await expect(lista).not.toContainText("O que tem por perto");
      await expect(lista).not.toContainText(NOTA_SEM_DATA_INICIO);
      await lista.scrollIntoViewIfNeeded();
      await p.screenshot({ path: `${SAIDA}/t682-conferencia-sem-${w}.png`, fullPage: w === 390 });
      await p.context().close();

      const q = await abrirPasso(browser, { email: dono.email, senha }, ids.comCep!, "revisao", w);
      const listaQ = q.getByTestId("v2-revisao-falta");
      await expect(listaQ).toBeVisible({ timeout: 30_000 });
      await expect(listaQ.getByTestId("v2-revisao-passo-2")).toHaveCount(0);
      await expect(listaQ.getByTestId("v2-revisao-passo-7")).toHaveCount(0);
      await expect(q.locator('[data-testid^="conferencia-nota-"]')).toHaveCount(0);
      await listaQ.scrollIntoViewIfNeeded();
      await q.screenshot({ path: `${SAIDA}/t682-conferencia-com-${w}.png`, fullPage: w === 390 });
      await q.context().close();
    });

    test(`(a)(c) ${w} px — Passo 5: o aviso do por perto e a regra de gravar de cada bloco`, async ({ browser }) => {
      const p = await abrirPasso(browser, { email: dono.email, senha }, ids.semCep!, "comodidades", w);
      // MUDANÇA DECLARADA (E1328, etapa D — regra W-1): o que há perto, o nível (ruído e extras) e a acessibilidade
      // (estrutura) são grupos fechados da 5.3; abre-se cada grupo antes de olhar o bloco (como na t685). O texto do
      // aviso e a regra de gravar não mudam.
      const perto = await abrirGrupoComodidades(p, "perto");
      // Asserção alterada (E1436 fatia 1, 11/12): nova ordem dos passos.
      await expect(perto.getByTestId("proximidades-aguardando")).toContainText("quando o endereço tiver CEP e rua (Passo 2). O CEP não segura a publicação", { timeout: 30_000 });
      await abrirGrupoComodidades(p, "nivel");
      await abrirGrupoComodidades(p, "acessibilidade");
      for (const b of ["bloco-nivel-ruido-toggle", "bloco-nivel-extras-toggle", "bloco-estrutura-toggle"]) {
        const t = p.getByTestId(b);
        if ((await t.getAttribute("aria-checked")) === "false") {
          await t.evaluate((el) => el.scrollIntoView({ block: "center" }));
          await t.click({ timeout: 10_000 });
        }
      }
      // E606: um modelo só no Passo 5 — a mesma frase nos três blocos.
      await expect(p.getByTestId("ruido-como-salva")).toHaveText("Cada toque salva na hora.");
      await expect(p.getByTestId("extras-como-salva")).toHaveText("Cada toque salva na hora.");
      await expect(p.getByTestId("estrutura-como-salva")).toHaveText("Cada toque salva na hora.");
      await p.getByTestId("ruido-form").scrollIntoViewIfNeeded();
      await p.screenshot({ path: `${SAIDA}/t682-passo5-${w}.png` });
      await p.context().close();
    });
  }
});
