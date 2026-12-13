import { test, expect, type Browser } from "@playwright/test";
import {
  AVISO_SEGURANCA_PERGUNTA,
  BOTAO_ENVIAR_PERGUNTA,
  LINHA_IDENTIDADE_CONFIRMADA,
  LINHA_NOME_E_PERGUNTA,
  NOTA_SELO,
  ROTULO_PERGUNTA,
  TITULO_PERGUNTA,
} from "../../../src/lib/mensagens/pergunta-tela";
import { NO_LABORATORIO, adm, apagarContas, criarConta, criarImovelPronto, entrar, novaSenha, novoSufixo } from "../fixtures/laboratorio";

/*
  T2444 (antes t2441: o número colidia com o #4608/#4610) — Mensagens, fatia 2 (mockups mensagens-sequencia-completa, tela 10): a pergunta pelo anúncio.
  O formulário segue o desenho: título, o anúncio e a cidade, "A sua pergunta", o que o proprietário vai ver de quem
  pergunta (o nome e a pergunta; a identidade SÓ se confirmada — a conta do laboratório não tem), o aviso de
  segurança e "Enviar a pergunta". A porta é a mesma de hoje (requestLead "duvida"): a pergunta chega à conversa.
  390 e 1280.
*/
const senha = novaSenha();
const sufixo = novoSufixo();
const dono = { email: `dono.t2444.${sufixo}@lab.vivanomads.test`, nome: "Paulo Perguntado", role: "owner" as const };
const inq = { email: `inq.t2444.${sufixo}@lab.vivanomads.test`, nome: "Rita Perguntadora", role: "tenant" as const };
const ids: Record<string, string> = {};
const TITULO = `Casa da pergunta ${sufixo}`;

async function mensagensDaInq(): Promise<string[]> {
  const { data, error } = await adm().from("messages").select("body").eq("sender_id", ids.inq).eq("property_id", ids.imovel).order("created_at");
  if (error) throw error;
  return (data ?? []).map((m) => String(m.body));
}

async function abrirPergunta(browser: Browser, largura: number) {
  const p = await entrar(browser, inq.email, senha);
  await p.setViewportSize({ width: largura, height: largura === 390 ? 844 : 900 });
  await p.goto(`/imoveis/${ids.imovel}`, { waitUntil: "domcontentloaded" });
  const card = p.getByTestId("sobre-proprietario");
  await expect(card).toBeVisible({ timeout: 30_000 });
  await card.getByRole("button", { name: "Enviar mensagem" }).click();
  const dialogo = p.getByRole("dialog").filter({ has: p.getByRole("heading", { name: TITULO_PERGUNTA }) });
  await expect(dialogo).toBeVisible();
  return { p, dialogo };
}

test.describe("T2444 — Mensagens fatia 2: a pergunta pelo anúncio (tela 10) @mensagens-f2", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório.");
  // O formulário novo está atrás da flag (OFF em produção até o #4585, Pista 3 #4612). O laboratório liga-a — a PL-6
  // (pergunta-ligacao.test.ts) falha se lab-critico.yml ou laboratorio.yml deixarem de a ligar, por isso este skip
  // nunca esconde a spec no lab.
  test.skip(process.env.NEXT_PUBLIC_MENSAGENS_PERGUNTA_F2 !== "on", "Só com a flag MENSAGENS_PERGUNTA_F2 ligada.");
  test.describe.configure({ mode: "serial", timeout: 150_000 });

  test.beforeAll(async () => {
    ids.dono = await criarConta(dono, senha);
    ids.inq = await criarConta(inq, senha);
    ids.imovel = await criarImovelPronto(ids.dono, TITULO, { ativo: true });
  });

  test.afterAll(async () => {
    await apagarContas([ids.dono, ids.inq].filter(Boolean));
  });

  for (const largura of [390, 1280] as const) {
    test(`${largura}: o formulário segue o desenho e a prévia do selo só mostra o confirmado`, async ({ browser }) => {
      const { p, dialogo } = await abrirPergunta(browser, largura);
      await expect(dialogo.getByTestId("pergunta-contexto")).toHaveText(`${TITULO} · Uberlândia`);
      await expect(dialogo.getByLabel(ROTULO_PERGUNTA)).toBeEditable();
      const selo = dialogo.getByTestId("pergunta-selo-previa");
      await expect(selo).toContainText("O que Paulo vai ver");
      await expect(selo).toContainText(LINHA_NOME_E_PERGUNTA);
      await expect(selo).toContainText(NOTA_SELO);
      // A conta do laboratório não tem identidade confirmada: a linha não aparece (só o confirmado vai ao outro lado).
      await expect(selo).not.toContainText(LINHA_IDENTIDADE_CONFIRMADA);
      await expect(dialogo.getByTestId("pergunta-aviso-seguranca")).toHaveText(AVISO_SEGURANCA_PERGUNTA);
      // Antes de escrever, o envio fica desligado (a regra de sempre: 3 letras no mínimo).
      await expect(dialogo.getByRole("button", { name: BOTAO_ENVIAR_PERGUNTA })).toBeDisabled();
      await p.context().close();
    });
  }

  test("390: a pergunta enviada chega à conversa pela porta de sempre", async ({ browser }) => {
    const { p, dialogo } = await abrirPergunta(browser, 390);
    const pergunta = `Aceita pets? O quintal é fechado? ${sufixo}`;
    const antes = await mensagensDaInq();
    await dialogo.getByLabel(ROTULO_PERGUNTA).fill(pergunta);
    await dialogo.getByRole("button", { name: BOTAO_ENVIAR_PERGUNTA }).click();
    await expect(dialogo).toBeHidden({ timeout: 20_000 });
    await expect.poll(async () => (await mensagensDaInq()).slice(antes.length), { timeout: 20_000 }).toEqual([pergunta]);
    await p.context().close();
  });
});
