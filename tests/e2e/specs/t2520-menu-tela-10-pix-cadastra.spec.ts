import { test, expect } from "@playwright/test";
import { NO_LABORATORIO, adm, apagarContas, criarConta, criarImovelPronto, entrar, novaSenha, novoSufixo } from "../fixtures/laboratorio";
import { comCodigoDoEmail } from "../fixtures/confirmacao-dinheiro";

/*
  T2520 — menu, tela 10 (Conta › Taxas e pagamentos), a AÇÃO central, de ponta a ponta (Pista 3, ordem do Gerente:
  cobertura automática das ações das telas novas da Conta). Um proprietário com um anúncio ativo e SEM chave Pix:
    1. a tela 10 mostra os recebimentos por cadastrar (tom de atenção, "Cadastrar ›" para a Conta › Pagamentos);
    2. ele segue o "Cadastrar ›", cadastra a chave Pix (CPF) com o código da confirmação extra que chega ao e-mail;
    3. a chave fica gravada (a linha em recebimento_pix, só dígitos);
    4. de volta à tela 10, os recebimentos mostram a chave MASCARADA ("CPF: ***.982.247-**"), o tom passa a "ok" e a
       chave inteira não aparece em lado nenhum da página.
  O t2498 prova a tela com a chave já gravada pelo banco; este prova o caminho da pessoa. A 390 px.
  Unitários: src/lib/conta/taxas-e-pagamentos.test.ts (linhaDosRecebimentos) e src/lib/data/vazio-chave-pix.test.ts.
*/
const senha = novaSenha();
const sufixo = novoSufixo();
const dono = { email: `dono.t2520.${sufixo}@lab.vivanomads.test`, nome: "Paulo Mendes", role: "owner" as const };
const ids: { dono?: string; imovel?: string } = {};
const CPF = "529.982.247-25";
const CPF_DIGITOS = "52998224725";
const ROTA = "/dashboard/conta/taxas-e-pagamentos";

async function linhaPix() {
  const { data } = await adm().from("recebimento_pix").select("tipo, chave").eq("user_id", ids.dono!).maybeSingle();
  return data;
}

test.describe("T2520 — menu tela 10: cadastrar a chave Pix guarda e a tela 10 volta a mostrá-la mascarada", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório.");
  test.describe.configure({ mode: "serial", timeout: 180_000 });

  test.beforeAll(async () => {
    ids.dono = await criarConta(dono, senha);
    ids.imovel = await criarImovelPronto(ids.dono, `Casa do Tibery ${sufixo}`, { ativo: true, preco: 3000 });
    await adm().from("recebimento_pix").delete().eq("user_id", ids.dono);
  });
  test.afterAll(async () => {
    if (ids.dono) await adm().from("recebimento_pix").delete().eq("user_id", ids.dono);
    await apagarContas([ids.dono]);
  });

  test("390 px — sem chave: Cadastrar › na tela 10, grava com o código e volta mascarada", async ({ browser }) => {
    const p = await entrar(browser, dono.email, senha);
    await p.setViewportSize({ width: 390, height: 844 });

    // 1. Antes: nenhuma chave, a linha pede o cadastro.
    await p.goto(ROTA);
    const rec = p.getByTestId("taxas-recebimentos");
    await expect(rec).toHaveAttribute("data-tom", "atencao", { timeout: 20_000 });
    await expect(rec).toContainText("nenhuma chave Pix");
    await expect(p.getByTestId("taxas-recebimentos-ver")).toHaveText("Cadastrar ›");
    expect(await linhaPix()).toBeNull();

    // 2. O caminho da pessoa: o "Cadastrar ›" leva à Conta › Pagamentos, onde a chave se cadastra com o código.
    await p.getByTestId("taxas-recebimentos-ver").click();
    await expect(p).toHaveURL(/\/dashboard\/conta\/pagamentos$/, { timeout: 20_000 });
    const bloco = p.getByTestId("conta-pix");
    await expect(bloco).toBeVisible({ timeout: 30_000 });
    await bloco.getByTestId("conta-pix-tipo").selectOption("cpf");
    await bloco.getByTestId("conta-pix-chave").fill(CPF);
    await comCodigoDoEmail(bloco, "conta-pix", dono.email, () => bloco.getByTestId("conta-pix-salvar").click());
    await expect(bloco.getByTestId("conta-pix-salva")).toHaveText("CPF: ***.982.247-**", { timeout: 20_000 });

    // 3. Guardou: a linha no banco, só dígitos.
    await expect.poll(linhaPix, { timeout: 20_000 }).toEqual({ tipo: "cpf", chave: CPF_DIGITOS });

    // 4. De volta à tela 10 (navegação nova, leitura do servidor): a chave mascarada, o tom "ok", "Ver ›".
    await p.goto(ROTA);
    await expect(rec).toHaveAttribute("data-tom", "ok", { timeout: 20_000 });
    await expect(rec).toContainText("Chave Pix CPF: ***.982.247-**");
    await expect(p.getByTestId("taxas-recebimentos-ver")).toHaveText("Ver ›");
    await expect(p.getByTestId("taxas-recebimentos-ver")).toHaveAttribute("href", "/dashboard/conta/pagamentos");
    // A chave inteira não sai na página (nem formatada, nem só dígitos).
    const html = await p.content();
    expect(html).not.toContain(CPF);
    expect(html).not.toContain(CPF_DIGITOS);
    await p.context().close();
  });
});
