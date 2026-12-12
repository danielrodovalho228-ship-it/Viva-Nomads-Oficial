import { expect, type Page } from "@playwright/test";

/**
 * Helpers do Pedido de Moradia (T5 e T11) — criação e LIMPEZA idempotente.
 *
 * A cidade vem da lista do IBGE (autocomplete "Cidade – UF"; o servidor
 * confere), então o marcador único do teste vai na APRESENTAÇÃO — texto que
 * aparece no card de "Meus pedidos" e no mural do dono. Só letras: um marcador
 * com muitos dígitos poderia ser lido como telefone pela trava de contato.
 * "Encerrar" = Marcar atendido (tira o pedido do mural ativo).
 */
export function marcadorPedido(): string {
  const letras = "abcdefghjkmnpqrstuvwxyz";
  let s = "";
  for (let i = 0; i < 8; i++) s += letras[Math.floor(Math.random() * letras.length)];
  return `teste${s}`;
}

/** Marcador que identifica QUALQUER pedido de teste (varredura no teardown). */
export const MARCADOR_RE = /\bteste[a-z]{8}\b/;

/** Data no formato do campo nativo (aaaa-mm-dd), `dias` a partir de hoje. */
export function dataIsoDaqui(dias: number): string {
  const d = new Date(Date.now() + dias * 86400000);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

interface PreencherOpts {
  /** Apresentação (marcador do teste, ou o texto com contato do T5). */
  apresentacao: string;
  cidade?: string;
  uf?: string;
  orcamento?: string;
}

/**
 * E1418 F1 (mockup pedido-moradia aprovado a 12/12/2026): o formulário passou a ter passos — 0 o começo, 1 onde e
 * quando, 2 quanto e quem vai, 3 os motivos, 4 rever e publicar. Leva a página até ao passo `alvo`, carregando em
 * "Começar o pedido", "Continuar" e "Rever o pedido". Se um passo não avança (falta um obrigatório), falha com o erro
 * que a tela mostrou.
 */
export async function irAoPassoDoPedido(page: Page, alvo: 1 | 2 | 3 | 4): Promise<void> {
  const form = page.getByTestId("pedido-formulario");
  // Até a página hidratar, a casca de espera (Suspense) também desenha o formulário: espera-se que fique um só.
  await expect(form).toHaveCount(1, { timeout: 30_000 });
  await expect(form).toHaveAttribute("data-passo", /\d/, { timeout: 30_000 });
  const passo = async () => Number(await form.getAttribute("data-passo"));
  for (let i = 0; i < 6; i++) {
    const p = await passo();
    if (p >= alvo) return;
    const botao = p === 0 ? "pedido-comecar" : p === 3 ? "pedido-rever" : "pedido-continuar";
    try {
      // Com domcontentloaded, o primeiro clique pode chegar antes da hidratação: repete-se até o passo mudar. Antes de
      // cada clique confere-se o passo, para nunca saltar dois.
      await expect(async () => {
        if ((await passo()) === p) await page.getByTestId(botao).click({ timeout: 2_000 });
        expect(await passo()).toBe(p + 1);
      }).toPass({ timeout: 30_000, intervals: [500, 1_000, 2_000] });
    } catch (e) {
      const aviso = await page.getByTestId("pedido-erro").first().innerText().catch(() => "");
      throw new Error(`O passo ${p} do pedido não avançou${aviso ? `: ${aviso}` : ""} (${String(e).slice(0, 120)})`);
    }
  }
}

/** E1418 F1: no passo 2, abre "Mais detalhes (opcional)" (o mínimo, as necessidades, a internet, o destino, a apresentação). */
export async function abrirMaisDetalhes(page: Page): Promise<void> {
  const d = page.getByTestId("pedido-mais-detalhes");
  if ((await d.getAttribute("open")) === null) await d.locator("summary").click();
  await expect(d).toHaveAttribute("open", "");
}

/** Preenche o formulário /pedidos/novo, passo a passo, e pára na revisão (sem publicar). */
export async function preencherPedido(page: Page, opts: PreencherOpts): Promise<void> {
  await page.goto("/pedidos/novo", { waitUntil: "networkidle" });
  await irAoPassoDoPedido(page, 1);
  // Prompt 12: um campo só de cidade com autocomplete; escolher na lista grava cidade + UF.
  const uf = opts.uf ?? "MG";
  const cidade = opts.cidade ?? "Uberlândia";
  // Digita o começo (o nome inteiro, se for único, já fica escolhido e a lista nem abre).
  await page.getByPlaceholder("Comece a digitar a cidade").fill(cidade.slice(0, 5));
  await page.getByRole("listbox", { name: "Cidades" }).getByRole("option", { name: `${cidade} – ${uf}` }).click();
  await page.getByTestId("pedido-data").fill(dataIsoDaqui(7));
  await irAoPassoDoPedido(page, 2);
  await page.getByTestId("pedido-orcamento").fill(opts.orcamento ?? "3200");
  await abrirMaisDetalhes(page);
  await page.getByPlaceholder(/Conte um pouco do seu perfil/i).fill(opts.apresentacao);
  // A apresentação com contacto (T5) trava aqui, no passo 2: o "Continuar" mostra o aviso e quem chama confere-o.
  await page.getByTestId("pedido-continuar").click();
  const form = page.getByTestId("pedido-formulario");
  await expect(page.getByTestId("pedido-erro").or(form.and(page.locator('[data-passo="3"]')))).toBeVisible({ timeout: 10_000 });
  if ((await form.getAttribute("data-passo")) !== "3") return;
  // Os motivos (até 3): o primeiro da lista, como o select pegava antes.
  await page.getByTestId("pedido-motivos").getByRole("button").first().click();
  await irAoPassoDoPedido(page, 4);
}

/** Publica (formulário já preenchido) e vai para "Meus pedidos". */
export async function publicarPreenchido(page: Page): Promise<void> {
  await irAoPassoDoPedido(page, 4);
  await page.getByTestId("pedido-publicar").click();
  try {
    await page.getByRole("heading", { name: "Pedido no ar" }).waitFor({ timeout: 20_000 });
  } catch (e) {
    // Mostra o erro que a tela exibiu (limite de pedidos, validação…).
    const aviso = await page.getByTestId("pedido-erro").first().innerText().catch(() => "");
    throw new Error(`Pedido não publicado${aviso ? `: ${aviso}` : ""} (${String(e).slice(0, 120)})`);
  }
  // E1418 F2: "Pedido no ar" leva a "O meu pedido"; o resto da suíte segue na lista (Os meus pedidos).
  await page.getByRole("button", { name: "Ver o meu pedido" }).click();
  await page.waitForURL(/\/dashboard\/pedidos\/[0-9a-f-]{36}/, { timeout: 20_000 });
  await page.goto("/dashboard/pedidos", { waitUntil: "domcontentloaded" });
}

/** Encerra (Marca atendido) o pedido que contém o marcador. Best-effort. */
export async function encerrarPedido(page: Page, marcador: string): Promise<void> {
  await page.goto("/dashboard/pedidos", { waitUntil: "networkidle" });
  const card = page.locator("section", { hasText: marcador });
  if ((await card.count()) === 0) return; // já limpo
  const btn = card.getByRole("button", { name: /Marcar atendido/i });
  if ((await btn.count()) === 0) return;
  await btn.first().click();
  await page.waitForTimeout(1500);
}

/** E1418 F1: no passo 3, escolhe os motivos pela ordem dada (até 3) e, se pedido, liga a partilha. Vai para a revisão. */
export async function escolherMotivosERever(page: Page, motivos: string[], partilhar = false): Promise<void> {
  await irAoPassoDoPedido(page, 3);
  for (const m of motivos) await page.getByTestId(`pedido-motivo-${m}`).click();
  if (partilhar) await page.getByTestId("pedido-partilhar").click();
  await irAoPassoDoPedido(page, 4);
}
