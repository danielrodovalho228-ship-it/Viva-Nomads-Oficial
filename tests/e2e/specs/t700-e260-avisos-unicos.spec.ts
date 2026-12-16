import { test, expect, type Page } from "@playwright/test";
import { NO_LABORATORIO, adm, apagarContas, criarConta, novaSenha, novoSufixo } from "../fixtures/laboratorio";
import { abrirGrupoDisponibilidade, escolherPartida, noPasso } from "../fixtures/cadastro";
import { abrirPasso, emDiasBR, isoParaBR, prepararRascunho } from "../fixtures/rascunho-cadastro";
import { ROTULO_FALTA_CONFORTO } from "../../../src/lib/anuncio/prontidao";

/*
  T700 — E260 (QA, 30/10): cada pendência é dita UMA vez.
   (a) Passo 9: janela de 24 dias com mínimo de 30 e "Continuar" → o aviso aparece só junto das datas (`janela-curta`,
       com a explicação e a saída); o resumo "Para continuar, falta:" do topo não o repete. O Continuar segue recusando.
   (b) Passo 10: a lista do que falta (E1328: v2-revisao-falta) é a única fonte das pendências. Saem o "Falta confirmar: …" e o "Falta resolver:
       …"; o motivo do "Publicar anúncio" vira uma frase curta ("Resolva os N itens acima para publicar." — E271, texto do v2), sem repetir
       os itens, e tocar nele (telemóvel) desce até a lista.
  Nas duas larguras (1280 e 390).
*/
const CAPTURAS = "tests/laboratorio/saida";
const senha = novaSenha();
const sufixo = novoSufixo();
const dono = { email: `dono.t700.${sufixo}@lab.vivanomads.test`, nome: "Uma Vez", role: "owner" as const };
const ids: { dono?: string; janela?: string; revisao?: string } = {};
const LARGURAS = [1280, 390] as const;

/** Quantas vezes um trecho aparece no texto visível da página. */
const vezesNaTela = (p: Page, trecho: string) => p.evaluate((t) => document.body.innerText.split(t).length - 1, trecho);

const naTela = (p: Page, testid: string) =>
  p.getByTestId(testid).first().evaluate((el) => {
    const r = el.getBoundingClientRect();
    return r.bottom > 0 && r.top < window.innerHeight;
  });

test.describe("T700 — E260: avisos únicos nos Passos 9 e 10", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório.");
  test.describe.configure({ mode: "serial", timeout: 180_000 });
  test.use({ actionTimeout: 15_000, navigationTimeout: 30_000 });

  test.beforeAll(async () => {
    ids.dono = await criarConta(dono, senha);
    ids.janela = await prepararRascunho(ids.dono, `Studio t700 janela ${sufixo}`, { minPeriod: "30" });
    ids.revisao = await prepararRascunho(ids.dono, `Studio t700 revisão ${sufixo}`);
    // Sem o padrão mínimo confirmado: a linha de Comodidades fica pendente na lista.
    const { error } = await adm().from("conforto_declaracoes").delete().eq("property_id", ids.revisao);
    expect(error).toBeNull();
  });
  test.afterAll(async () => {
    await apagarContas([ids.dono!]);
  });

  for (const largura of LARGURAS) {
    test(`(a) ${largura} px: a janela curta é dita uma vez só, junto das datas`, async ({ browser }) => {
      const p = await abrirPasso(browser, { email: dono.email, senha }, ids.janela!, "disponibilidade", largura);
      // MUDANÇA DECLARADA (E1328, etapa D — Passo 9): a partida no calendário em linha; o "até" e o calendário de bloqueios em grupos fechados.
      await escolherPartida(p, emDiasBR(2));
      await abrirGrupoDisponibilidade(p, "ate");
      await p.getByTestId("disponivel-ate").fill(isoParaBR(emDiasBR(26)));
      const aviso = p.getByTestId("janela-curta");
      await expect(aviso).toContainText("são 24 dias — menos que a duração mínima de 30 dias", { timeout: 15_000 });
      await expect(aviso).toContainText("ou deixe sem data final");
      await p.getByTestId("cadastro-continuar").click();
      await noPasso(p, "disponibilidade");
      // Recusado, sem resumo repetido no topo; o aviso inline vem à vista.
      await expect(p.getByTestId("passo-erros")).toHaveCount(0);
      await expect.poll(() => naTela(p, "janela-curta"), { message: `@${largura}: o aviso vem à vista`, timeout: 5_000 }).toBe(true);
      expect(await vezesNaTela(p, "menos que a duração mínima de"), "o aviso aparece UMA vez").toBe(1);
      await aviso.evaluate((el) => el.scrollIntoView({ block: "center" }));
      await p.screenshot({ path: `${CAPTURAS}/t700-passo9-${largura}.png` });
      await p.context().close();
    });
  }

  for (const largura of LARGURAS) {
    test(`(b) ${largura} px: as pendências moram só na lista de conferência; o motivo aponta para ela`, async ({ browser }) => {
      const p = await abrirPasso(browser, { email: dono.email, senha }, ids.revisao!, "revisao", largura);
      // MUDANÇA DECLARADA (E1328, etapa D — Passo 10, decisão do coordenador de 06/12): a lista é a seção
      // v2-revisao-falta, um grupo por passo COM pendência ("5. Comodidades" + um item por pendência, sem o "Falta:"
      // da linha antiga), e as pendências do Passo 10 (documento, quem opera, declarações, aceite) são itens do grupo
      // do Passo 10 — já não há seções com estado. O aceite, agora na lista, entra no número do motivo.
      const lista = p.getByTestId("v2-revisao-falta");
      // Asserção alterada (E1436 fatia 1, 12/12): as comodidades juntam-se aos detalhes no Passo 4 (id "detalhes").
      const passo5 = lista.getByTestId("v2-revisao-passo-4");
      await expect(passo5).toBeVisible({ timeout: 20_000 });
      await expect(passo5).toContainText(ROTULO_FALTA_CONFORTO);
      // Sem os blocos repetidos.
      await expect(p.getByTestId("publicar-falta")).toHaveCount(0);
      expect(await vezesNaTela(p, "Falta confirmar"), "sem 'Falta confirmar'").toBe(0);
      expect(await vezesNaTela(p, "Falta resolver"), "sem 'Falta resolver'").toBe(0);
      // O motivo: quantos itens a lista tem, sem nomear item nenhum dela. No computador ao lado do "Publicar anúncio"
      // (rodapé); no telemóvel (<640 px) logo acima do rodapé.
      const telemovel = largura < 640;
      const motivo = p.getByTestId(telemovel ? "v2-publicar-motivo" : "v2-publicar-motivo-rodape");
      // Asserção alterada (cadastro v2 lote 2, 11/12): o texto aprovado do protótipo (REVISAO.publicarMotivo).
      await expect(motivo).toHaveText(/^Resolva (?:o item|os (\d+) itens) acima para publicar\.$/);
      const n = Number((await motivo.innerText()).match(/\d+/)?.[0] ?? 1); // "Resolva o item acima…" = 1
      const itensNaLista = await lista.locator('[data-testid^="v2-revisao-passo-"] li').count();
      expect(n, "o número do motivo = itens da lista (Passos 1 a 10)").toBe(itensNaLista);
      // Asserção alterada (etapa 10, 11/12): o título da lista é "Para publicar, falta: N".
      await expect(p.locator("#falta-titulo")).toHaveText(`Para publicar, falta: ${n}`);
      for (const nome of ["padrão mínimo", "Padrão mínimo", "documento", "declarações", "aceite"]) await expect(motivo).not.toContainText(nome);
      await motivo.evaluate((el) => el.scrollIntoView({ block: "center" }));
      await p.screenshot({ path: `${CAPTURAS}/t700-passo10-motivo-${largura}.png` });
      if (telemovel) {
        // Tocar no motivo desce até a lista.
        await p.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
        await motivo.click();
        await expect.poll(() => naTela(p, "v2-revisao-falta"), { message: `@${largura}: o motivo desce até a lista`, timeout: 5_000 }).toBe(true);
      } else {
        // MUDANÇA DECLARADA (E1328, etapa D — Passo 10, decisão do coordenador de 06/12): no computador o motivo é texto
        // no rodapé, ao lado do "Publicar anúncio" (o motivo que se toca é só do telemóvel); a lista abre a Revisão.
        await expect(p.getByTestId("v2-publicar-motivo")).toBeHidden();
        await p.evaluate(() => window.scrollTo(0, 0));
        await expect.poll(() => naTela(p, "v2-revisao-falta"), { message: `@${largura}: a lista no topo da Revisão`, timeout: 5_000 }).toBe(true);
      }
      await p.waitForTimeout(600);
      await p.screenshot({ path: `${CAPTURAS}/t700-passo10-lista-${largura}.png` });
      // O "Resolver" da linha leva ao passo (o caminho para resolver continua na lista).
      // Asserção alterada (E1436 fatia 1, 12/12): Detalhes e comodidades são um grupo só; o "Resolver" leva ao primeiro
      // item que falta nele — aqui os banheiros e a área, na parte dos Detalhes.
      await p.getByTestId("conferencia-resolver-detalhes").click();
      await expect(p.getByTestId("v2-topo-texto")).toHaveText(/^Etapa 4 de 10 · /, { timeout: 20_000 });
      await expect(p.getByTestId("cadastro-area")).toBeVisible({ timeout: 20_000 });
      await p.context().close();
    });
  }
});
