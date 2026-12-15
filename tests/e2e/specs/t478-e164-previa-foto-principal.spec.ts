import { test, expect, type Page } from "@playwright/test";
import { NO_LABORATORIO, adm, apagarContas, criarConta, entrar, novaSenha, novoSufixo } from "../fixtures/laboratorio";
import { FOTOS_TESTE_MINIMO, abrirCadastroNovo, noPasso, preencherEnderecoLab } from "../fixtures/cadastro";

/*
  T478 — E164 (QA ao vivo do Muse, 25/10): no Passo 2, a "Visualização do anúncio" mostrava a foto sinalizada e NÃO
  confirmada como "Foto principal do anúncio", enquanto o selo da própria foto dizia "Não pode ser a foto principal".
  A prévia (cartão lateral e "Ver no tamanho real") mostra só foto elegível: a primeira sem pendência, ou nenhuma.
  Selo e prévia concordam nos três estados: pendente, confirmada e trocada. Só no laboratório (a conferência usa a
  medida local de tela; o print é sinalizado).
  MUDANÇA DECLARADA (E1328, etapa D — Passo 2 do protótipo aprovado): a "foto principal" é a capa, a 1.ª casa da grelha
  (v2-foto-1, selo "Capa"); a sinalizada leva data-nao-imovel="1" na própria casa e, se estiver na 1.ª, o selo diz "Não
  pode ser a capa" (v2-capa-bloqueada); a contagem é o contador do protótipo ("N de 8 mínimas").
*/
const SAIDA = "tests/laboratorio/saida";
const PRINT = "docs/capturas/e44/exportar-1280.png";
const senha = novaSenha();
const sufixo = novoSufixo();
const dono = { email: `dono.t478.${sufixo}@lab.vivanomads.test`, nome: "Paula Prévia", role: "owner" as const };
const ids: Record<string, string> = {};

/** O src da foto principal da galeria (consulta direta, sem esperar elemento). */
const srcPrincipal = (p: Page) => p.evaluate(() => document.querySelector('[data-testid="v2-foto-1"] img')?.getAttribute("src") ?? null);

const enviar = (p: Page, arquivos: string | string[]) => p.getByTestId("etapa-fotos").locator('input[type="file"]').first().setInputFiles(arquivos);

/** O src da 1ª foto elegível do uploader (sem pendência de "não parece imóvel"), na ordem da galeria; null se nenhuma. */
async function primeiraElegivel(p: Page): Promise<string | null> {
  return p.evaluate(() => {
    const cards = Array.from(document.querySelectorAll<HTMLElement>('[data-testid="v2-fotos-grelha"] > li[data-testid^="v2-foto-"]'));
    for (const c of cards) {
      if (c.dataset.naoImovel === "1") continue;
      const img = c.querySelector("img");
      if (img) return img.getAttribute("src");
    }
    return null;
  });
}

async function conferePrevia(p: Page, estado: string) {
  const previa = p.getByTestId("novo-resumo");
  const esperada = await primeiraElegivel(p);
  if (esperada === null) {
    await expect(previa.getByTestId("previa-sem-foto"), `${estado}: sem foto elegível, a prévia fica sem foto`).toBeVisible();
    await expect(previa.getByTestId("previa-foto")).toHaveCount(0);
  } else {
    await expect(previa.getByTestId("previa-foto"), `${estado}: a prévia mostra a 1ª foto elegível`).toHaveAttribute("src", esperada);
  }
  // A sinalizada pendente nunca é a foto da prévia.
  // Consulta direta: sem sinalizada, um locator.getAttribute esperaria o elemento até o fim do teste.
  const pendente = await p.evaluate(() => document.querySelector('[data-nao-imovel="1"] img')?.getAttribute("src") ?? null);
  if (pendente && esperada !== null) await expect(previa.getByTestId("previa-foto")).not.toHaveAttribute("src", pendente);
  return esperada;
}

async function confereTamanhoReal(p: Page, esperada: string | null, estado: string) {
  await p.getByTestId("novo-resumo").getByTestId("previa-tamanho-real-abrir").click();
  const real = p.getByTestId("previa-tamanho-real");
  await expect(real).toBeVisible();
  const tile = real.getByTestId("galeria-mosaico").getByTestId("galeria-tile-0").locator("img").first();
  // Sem foto elegível, o tamanho real mostra o espaço da foto (sem imagem), como no anúncio sem fotos.
  if (esperada === null) await expect(real.getByTestId("galeria-mosaico").getByTestId("galeria-tile-0").locator("img")).toHaveCount(0);
  else expect(decodeURIComponent((await tile.getAttribute("src")) ?? ""), `${estado}: a 1ª foto do tamanho real`).toContain(esperada);
  await p.keyboard.press("Escape");
  await expect(real).toHaveCount(0);
}

test.describe("T478 — E164: a prévia nunca mostra a foto sinalizada pendente como principal", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório.");
  test.describe.configure({ mode: "serial", timeout: 420_000 }); // cada envio espera a conferência da foto (até 60 s)

  test.beforeAll(async () => {
    ids.dono = await criarConta(dono, senha);
    await adm().from("profiles").update({ is_teste: true }).eq("id", ids.dono);
  });
  test.afterAll(async () => {
    await apagarContas([ids.dono]);
  });

  test("a 1280 px: pendente, confirmada e trocada — selo e prévia concordam", async ({ browser }) => {
    const p = await entrar(browser, dono.email, senha);
    await p.setViewportSize({ width: 1280, height: 900 });
    // E132-A (#1396): o cadastro novo abre a Qualificação antes do Passo 1 — "Responder depois" leva ao Tipo.
    await abrirCadastroNovo(p);
    // E1328 (etapa D, Passo 1, W-3): o tipo nasce sem escolha — o dono escolhe (antes vinha "Apartamento" marcado).
    await p.getByTestId("v2-tipo-apartamento").click();
    await p.getByTestId("cadastro-continuar").click();
    // Asserção alterada (E1436 fatia 1, 12/12): na ordem nova o Endereço (Etapa 2) vem antes das Fotos.
    await noPasso(p, "endereco");
    await preencherEnderecoLab(p);
    await p.getByTestId("cadastro-continuar").click();
    await noPasso(p, "fotos");

    // 1. Só a foto sinalizada: o selo diz que ela não pode ser a principal; a prévia fica sem foto.
    await enviar(p, PRINT);
    await expect(p.getByTestId("aviso-foto-nao-imovel")).toBeVisible({ timeout: 60_000 });
    await expect(p.getByTestId("v2-capa-bloqueada")).toHaveText("Não pode ser a capa");
    expect(await conferePrevia(p, "só a sinalizada")).toBeNull();
    await p.screenshot({ path: `${SAIDA}/t478-so-sinalizada-1280.png` });
    await confereTamanhoReal(p, null, "só a sinalizada");

    // 2. Pendente + fotos do imóvel: a prévia mostra a 1ª elegível, nunca a sinalizada.
    await enviar(p, FOTOS_TESTE_MINIMO.slice(0, 2));
    await expect(p.getByTestId("v2-fotos-contador")).toHaveText("3 de 8 mínimas", { timeout: 60_000 });
    // T478c (sexta volta da Pista 3): o contador soma as fotos enviadas antes de a conferência das fotos acabar; nesse
    // intervalo a grelha só tem a sinalizada. Espera a grelha mostrar as 3 antes de ler a prévia.
    await expect(p.locator('[data-testid^="v2-foto-tocar-"]')).toHaveCount(3, { timeout: 60_000 });
    const pendente = await conferePrevia(p, "pendente");
    expect(pendente).not.toBeNull();
    await p.screenshot({ path: `${SAIDA}/t478-pendente-1280.png` });
    await confereTamanhoReal(p, pendente, "pendente");

    // 3. Confirmada ("É do imóvel"): a foto volta a valer; prévia e selo seguem a ordem da galeria.
    await p.getByTestId("foto-nao-imovel-confirmar").click();
    await p.getByTestId("foto-nao-imovel-confirmar-confirmar").click();
    await expect(p.getByTestId("foto-conteudo-confirmada")).toBeVisible();
    await expect(p.locator('[data-nao-imovel="1"]')).toHaveCount(0);
    await expect(p.getByTestId("v2-capa-bloqueada")).toHaveCount(0);
    const confirmada = await conferePrevia(p, "confirmada");
    await expect.poll(() => srcPrincipal(p), { timeout: 15_000, message: "confirmada: a prévia mostra a foto marcada como principal" }).toBe(confirmada);
    await p.screenshot({ path: `${SAIDA}/t478-confirmada-1280.png` });
    await p.context().close();
  });

  test("a 1280 px: trocada — remover a sinalizada deixa prévia e principal iguais", async ({ browser }) => {
    const p = await entrar(browser, dono.email, senha);
    await p.setViewportSize({ width: 1280, height: 900 });
    // E132-A (#1396): o cadastro novo abre a Qualificação antes do Passo 1 — "Responder depois" leva ao Tipo.
    await abrirCadastroNovo(p);
    // E1328 (etapa D, Passo 1, W-3): o tipo nasce sem escolha — o dono escolhe (antes vinha "Apartamento" marcado).
    await p.getByTestId("v2-tipo-apartamento").click();
    await p.getByTestId("cadastro-continuar").click();
    // Asserção alterada (E1436 fatia 1, 12/12): na ordem nova o Endereço (Etapa 2) vem antes das Fotos.
    await noPasso(p, "endereco");
    await preencherEnderecoLab(p);
    await p.getByTestId("cadastro-continuar").click();
    await noPasso(p, "fotos");
    await enviar(p, [PRINT, FOTOS_TESTE_MINIMO[0]]);
    await expect(p.getByTestId("v2-fotos-contador")).toHaveText("2 de 8 mínimas", { timeout: 60_000 });
    await expect(p.getByTestId("aviso-foto-nao-imovel")).toBeVisible({ timeout: 60_000 });
    await conferePrevia(p, "pendente (2 fotos)");
    await p.getByTestId("foto-nao-imovel-remover").click();
    await expect(p.getByTestId("v2-fotos-contador")).toHaveText("1 de 8 mínimas", { timeout: 30_000 });
    await expect(p.locator('[data-nao-imovel="1"]')).toHaveCount(0);
    const trocada = await conferePrevia(p, "trocada");
    await expect.poll(() => srcPrincipal(p), { timeout: 15_000 }).toBe(trocada);
    await expect(p.getByTestId("v2-foto-1")).toContainText("Capa");
    await p.screenshot({ path: `${SAIDA}/t478-trocada-1280.png` });
    await p.context().close();
  });
});
