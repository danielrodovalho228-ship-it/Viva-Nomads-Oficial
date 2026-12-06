import { test, expect } from "@playwright/test";
import { NO_LABORATORIO, apagarContas, criarConta, entrar, novaSenha, novoSufixo } from "../fixtures/laboratorio";
import { noPasso } from "../fixtures/cadastro";

/*
  T2125 — E699 @E699: as travas da publicação aparecem desde o PASSO 1 do cadastro.
  Regra decidida (E699; unitário travas-publicacao.test.ts): quem começa o cadastro vê, já no Passo 1, o cartão "Para
  publicar, a Viva pede duas coisas", com a Confirmação de identidade e o Documento do imóvel (matrícula), cada um com o
  seu estado. O cartão não trava nada. O "Resolver" da identidade leva:
    - para a verificação (/dashboard/verificacao) quando a conta tem CPF;
    - para o CPF na conta (/dashboard/conta/dados#documento) quando não tem.
  Duas contas novas de proprietário (identidade não confirmada, nenhum documento enviado): uma com CPF e outra sem.
  Cadastro novo, Passo 1 (Tipo). 390 e 1280 px.
  E1328 (etapa D — Passo 1): o cartão mora no grupo fechado "O que a publicação vai pedir" (W-1) e a identidade é a
  linha opcional do fim do bloco (E1324: já não é trava); as duas contas veem "Identidade não enviada".
*/
const senha = novaSenha();
const sufixo = novoSufixo();
const comCpf = { email: `dono.t2125a.${sufixo}@lab.vivanomads.test`, nome: "Ivo Identidade", role: "owner" as const };
const semCpf = { email: `dono.t2125b.${sufixo}@lab.vivanomads.test`, nome: "Iara Sem Documento", role: "owner" as const };
const ids: string[] = [];

const CASOS = [
  { conta: comCpf, nome: "com CPF" },
  { conta: semCpf, nome: "sem CPF" },
] as const;

test.describe("T2125 — E699: o cartão das travas da publicação já no Passo 1 @E699", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório.");
  test.describe.configure({ mode: "serial", timeout: 120_000 });

  test.beforeAll(async () => {
    ids.push(await criarConta(comCpf, senha, true));
    ids.push(await criarConta(semCpf, senha, false));
  });
  test.afterAll(async () => {
    await apagarContas(ids);
  });

  for (const largura of [390, 1280] as const) {
    for (const caso of CASOS) {
      test(`${largura} px — conta ${caso.nome}: Passo 1 com o documento em "falta" (grupo fechado) e a identidade opcional "não enviada"`, async ({ browser }) => {
        const p = await entrar(browser, caso.conta.email, senha);
        await p.setViewportSize({ width: largura, height: largura === 390 ? 844 : 900 });
        await p.goto("/dashboard/imoveis/novo?etapa=tipo", { waitUntil: "domcontentloaded" });
        await noPasso(p, "tipo", 30_000);

        // MUDANÇA DECLARADA (E1328, etapa D — Passo 1): W-1, o cartão das travas (antes acima dos tipos, com o título "Para
        // publicar, a Viva pede…") mora no grupo fechado "O que a publicação vai pedir", depois da linha da identidade; abre-se
        // pelo título. E a identidade já não é trava (E1324): no Passo 1 ela é a linha v2-identidade-passo1 — opcional, com
        // o estado vindo do servidor —, sem item nem "Resolver" no cartão (o caminho por CPF/verificação mora na Revisão).
        const conteudo = p.getByTestId("v2-conteudo");
        const linhaIdentidade = conteudo.getByTestId("v2-identidade-passo1");
        await expect(linhaIdentidade, "a identidade é conferida (não fica só em \"Identidade.\")").toHaveText(
          "Verificar a sua identidade é opcional e não impede a publicação. Identidade não enviada.",
          { timeout: 20_000 },
        );
        const grupo = conteudo.getByTestId("v2-grupo-documento");
        await expect(grupo.locator(":scope > summary")).toHaveText("O que a publicação vai pedir");
        await expect(grupo, "o grupo nasce fechado (W-1)").not.toHaveAttribute("open", /.*/);
        expect((await grupo.boundingBox())!.y, "o grupo vem depois da linha da identidade").toBeGreaterThan((await linhaIdentidade.boundingBox())!.y);
        await grupo.locator(":scope > summary").click();

        const cartao = grupo.getByTestId("travas-publicacao");
        await expect(cartao, "o cartão das travas já no Passo 1").toBeVisible({ timeout: 20_000 });
        await expect(cartao).toContainText("Você pode ir preenchendo o anúncio e enviar o documento quando quiser; ele só trava a publicação.");
        await expect(cartao.getByTestId("trava-identidade"), "a identidade não é trava (E1324)").toHaveCount(0);

        const documento = cartao.getByTestId("trava-documento");
        await expect(documento).toHaveAttribute("data-estado", "falta");
        await expect(documento).toContainText("Documento do imóvel (matrícula) — falta");

        // Não trava nada: o Passo 1 segue com o Continuar.
        await expect(p.getByTestId("cadastro-continuar")).toBeEnabled();
        await p.context().close();
      });
    }
  }
});
