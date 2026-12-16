import { test, expect, type Page } from "@playwright/test";
import { NO_LABORATORIO, adm, apagarContas, criarConta, entrar, novaSenha, novoSufixo } from "../fixtures/laboratorio";
import { FOTOS_TESTE_MINIMO, abrirCadastroNovo, noPasso, preencherEnderecoLab } from "../fixtures/cadastro";

/*
  T523 — E133 (#1373), guarda permanente da Pista C: o limite exato e a TROCA, que a t468 não cobre (ela vai de 2 para 9
  fotos e só passa pela confirmação).
   1. Com 7 fotos do imóvel a contagem diz "Falta 1 foto para publicar" e o "Continuar" segue livre (E602: as fotos
      seguram o publicar, não a navegação); com a 8ª, a trava some.
   2. Um print enviado PRIMEIRO (sozinho na posição 1) não fica como principal quando chegam as 8 fotos do imóvel, não
      oferece "Usar como foto principal" e trava o passo; removido (a troca), o passo libera sem confirmação e avança.
  A 390 e 1280 px. Só no laboratório (a conferência do print usa a medida local de tela, como na t468).
  MUDANÇA DECLARADA (E1328, etapa D — Passo 2 do protótipo aprovado): a contagem é o contador do protótipo ("7 de 8
  mínimas"); o que falta para publicar diz-se no "Para publicar, falta:" da moldura (a frase "Falta 1 foto" não se
  repete no passo); a capa é a 1.ª casa da grelha (v2-foto-1, selo "Capa"); a foto sinalizada leva data-nao-imovel="1";
  "Usar como capa" só aparece depois de tocar na foto, e nunca na sinalizada.
*/
const SAIDA = "tests/laboratorio/saida";
const PRINT = "docs/capturas/e44/exportar-1280.png";
const senha = novaSenha();
const sufixo = novoSufixo();
const dono = { email: `dono.t523.${sufixo}@lab.vivanomads.test`, nome: "Sete Fotos", role: "owner" as const };
const ids: Record<string, string> = {};

const continuar = (p: Page) => p.getByTestId("cadastro-continuar");
const enviar = (p: Page, arquivos: string | string[]) => p.getByTestId("etapa-fotos").locator('input[type="file"]').first().setInputFiles(arquivos);

async function abrirPassoFotos(p: Page) {
  // E132-A (#1396): o cadastro novo abre a Qualificação antes do Passo 1 — "Responder depois" leva ao Tipo.
  await abrirCadastroNovo(p);
  // E1328 (etapa D, Passo 1, W-3): o tipo nasce sem escolha — o dono escolhe (antes vinha "Apartamento" marcado).
  await p.getByTestId("v2-tipo-apartamento").click();
  await continuar(p).click();
  // Asserção alterada (E1436 fatia 1, 12/12): na ordem nova o Endereço (Etapa 2) vem antes das Fotos.
  await noPasso(p, "endereco");
  await preencherEnderecoLab(p);
  await continuar(p).click();
  await noPasso(p, "fotos");
}

test.describe("T523 — E133: 7 trava, 8 libera; print não vira principal e a troca destrava", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório.");
  test.describe.configure({ mode: "serial", timeout: 240_000 });

  test.beforeAll(async () => {
    ids.dono = await criarConta(dono, senha);
    await adm().from("profiles").update({ is_teste: true }).eq("id", ids.dono);
  });
  test.afterAll(async () => {
    await apagarContas([ids.dono]);
  });

  for (const w of [390, 1280] as const) {
    test(`1. a ${w} px: 7 fotos pedem a 8ª para publicar, sem travar o Continuar`, async ({ browser }) => {
      const p = await entrar(browser, dono.email, senha);
      await p.setViewportSize({ width: w, height: w === 390 ? 844 : 900 });
      await abrirPassoFotos(p);
      await enviar(p, FOTOS_TESTE_MINIMO.slice(0, 7));
      await expect(p.getByTestId("v2-fotos-contador")).toHaveText("7 de 8 mínimas", { timeout: 60_000 });
      // MUDANÇA DECLARADA (E1328, etapa D — Passo 10, decisão do coordenador de 06/12): a frase nova da lista (pendenciasParaPublicar).
      await expect(p.getByTestId("v2-para-publicar-falta")).toContainText("Mais 1 foto (mínimo 8)");
      await expect(p.getByTestId("fotos-trava")).toHaveCount(0);
      await expect(continuar(p)).toBeEnabled();
      await enviar(p, FOTOS_TESTE_MINIMO[7]);
      await expect(p.getByTestId("v2-fotos-contador")).toHaveText("8 de 8 mínimas", { timeout: 60_000 });
      await expect(p.getByTestId("fotos-trava")).toHaveCount(0);
      await expect(continuar(p)).toBeEnabled();
      await continuar(p).click();
      // Asserção alterada (E1436 fatia 1, 12/12): depois das Fotos (Etapa 3) vêm os Detalhes (Etapa 4).
      await noPasso(p, "detalhes");
      await p.context().close();
    });

    test(`2. a ${w} px: print enviado primeiro não fica principal; removido, o passo libera`, async ({ browser }) => {
      const p = await entrar(browser, dono.email, senha);
      await p.setViewportSize({ width: w, height: w === 390 ? 844 : 900 });
      await abrirPassoFotos(p);
      await enviar(p, PRINT);
      await expect(p.getByTestId("aviso-foto-nao-imovel")).toBeVisible({ timeout: 60_000 });
      await enviar(p, FOTOS_TESTE_MINIMO);
      await expect(p.getByTestId("v2-fotos-contador")).toHaveText("9 de 8 mínimas", { timeout: 60_000 });
      // A capa é uma foto do imóvel; o print não oferece "Usar como capa".
      await expect(p.getByTestId("v2-foto-1")).not.toHaveAttribute("data-nao-imovel", "1");
      await expect(p.getByTestId("v2-foto-1")).toContainText("Capa");
      const sinalizada = p.locator('[data-nao-imovel="1"]');
      await expect(sinalizada).toHaveCount(1);
      await sinalizada.locator('[data-testid^="v2-foto-tocar-"]').click();
      await expect(p.getByTestId("foto-acoes")).toBeVisible();
      await expect(p.getByTestId("foto-usar-como-capa")).toHaveCount(0);
      await p.getByTestId("foto-fechar").click();
      await expect(p.getByTestId("fotos-trava")).toHaveAttribute("data-trava", "sinalizadas");
      await expect(continuar(p)).toBeDisabled();
      await p.screenshot({ path: `${SAIDA}/t523-print-primeiro-${w}.png`, fullPage: true });
      // A troca: remover o print, sem confirmar nada.
      await p.getByTestId("foto-nao-imovel-remover").click();
      await expect(p.getByTestId("v2-fotos-contador")).toHaveText("8 de 8 mínimas", { timeout: 30_000 });
      await expect(sinalizada).toHaveCount(0);
      await expect(continuar(p)).toBeEnabled();
      await continuar(p).click();
      // Asserção alterada (E1436 fatia 1, 12/12): depois das Fotos (Etapa 3) vêm os Detalhes (Etapa 4).
      await noPasso(p, "detalhes");
      await p.context().close();
    });
  }
});
