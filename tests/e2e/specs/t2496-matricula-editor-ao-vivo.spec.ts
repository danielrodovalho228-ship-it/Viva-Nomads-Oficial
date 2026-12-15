import { test, expect } from "@playwright/test";
import { NO_LABORATORIO, apagarContas, criarConta, criarImovelPronto, entrar, novaSenha, novoSufixo } from "../fixtures/laboratorio";

/*
  T2496 — Defeito 1 da prova ao vivo do Gerente (15/12): a matrícula no editor do anúncio.
  Ao vivo (chave MATRICULA_OBRIGATORIA desligada), o editor de um rascunho não dizia "matrícula" em lado nenhum. Agora,
  com a chave desligada, a matrícula aparece como melhoria ("Para melhorar (opcional)"), não barra o Publicar e leva à
  etapa Documentos do assistente, naquele anúncio. 390 e 1280. Só no laboratório, com a chave desligada (o padrão).
*/
const senha = novaSenha();
const sufixo = novoSufixo();
const contas: string[] = [];

test.describe("T2496 — a matrícula no editor, com a chave desligada", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório (banco local + chave de serviço).");
  test.skip(process.env.NEXT_PUBLIC_MATRICULA_OBRIGATORIA === "on", "Prova a chave desligada, como ao vivo.");
  test.describe.configure({ mode: "serial", timeout: 120_000 });

  for (const largura of [390, 1280] as const) {
    test(`a ${largura} px: o rascunho mostra a matrícula como melhoria, com a porta para a etapa Documentos`, async ({ browser }) => {
      const dono = await criarConta({ email: `dono.matricula.${largura}.${sufixo}@lab.vivanomads.test`, nome: "Rita Matrícula", role: "owner" }, senha);
      contas.push(dono);
      const imovel = await criarImovelPronto(dono, `Casa Matrícula ${largura} ${sufixo}`);
      const p = await entrar(browser, `dono.matricula.${largura}.${sufixo}@lab.vivanomads.test`, senha);
      await p.setViewportSize({ width: largura, height: largura === 390 ? 844 : 900 });
      await p.goto(`/dashboard/imoveis/${imovel}/editar`, { waitUntil: "domcontentloaded" });

      const link = p.getByTestId("melhorar-matricula_atualizada");
      await expect(link).toBeVisible({ timeout: 20_000 });
      await expect(link).toContainText(/matr[íi]cula/i);
      await expect(link).toHaveAttribute("href", `/dashboard/imoveis/novo?draft=${imovel}&etapa=documentos`);
      // Opcional: não entra no "Falta para publicar" nem ganha o link da porta.
      await expect(p.getByTestId("falta-matricula")).toHaveCount(0);

      await link.click();
      await expect(p.getByTestId("etapa-documentos")).toBeVisible({ timeout: 20_000 });
      await p.context().close();
    });
  }

  test.afterAll(async () => {
    await apagarContas(contas);
  });
});
