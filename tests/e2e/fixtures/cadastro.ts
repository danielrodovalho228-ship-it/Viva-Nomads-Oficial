import { expect, type Page } from "@playwright/test";

/*
  Assistente de cadastro em 10 passos (mockups cadastro-imovel-01..10): o H1 de cada passo (`passo-titulo`), na ordem de
  src/lib/anuncio/etapas-ids.ts. Copiado de TELAS_ASSISTENTE (src/lib/anuncio/assistente-telas.ts) de propósito: se o
  texto da tela mudar sem querer, o teste avisa.
*/
// Asserção alterada (E1436 fatia 1, 11/12): a ordem nova dos 10 passos e o título de cada um são os do mockup
// e1436-cadastro-completo (ETAPAS_E1436). Detalhes e comodidades são o mesmo passo (o 4): "comodidades" fica como nome
// das partes 2 e 3 desse passo, para os specs que andam por elas. A etapa 9, Documentos e confiança, é nova.
export const TITULO_PASSO = {
  tipo: "Que tipo de imóvel é?",
  endereco: "Onde fica o imóvel?",
  fotos: "As fotos do imóvel",
  detalhes: "Detalhes e comodidades",
  comodidades: "Detalhes e comodidades",
  regras: "Regras da casa",
  preco: "Preço e custos",
  disponibilidade: "Disponibilidade",
  descricao: "Título e descrição",
  documentos: "Documentos e confiança",
  revisao: "Revise e publique",
} as const;
export type PassoCadastro = keyof typeof TITULO_PASSO;
/** Título de apoio para quem cruza a Descrição sem ter escrito um. */
export const TITULO_PADRAO_LAB = "Apartamento mobiliado de teste do laboratório";
/** Descrição de apoio (a Descrição pede pelo menos 60 caracteres para continuar). */
export const DESCRICAO_PADRAO_LAB = "Imóvel mobiliado de teste do laboratório, com cozinha equipada, roupa de cama e internet para trabalhar de casa.";

/** Posição (1 a 10) de cada passo, para conferir "Passo X de 10". */
export const NUMERO_PASSO: Record<PassoCadastro, number> = {
  tipo: 1, endereco: 2, fotos: 3, detalhes: 4, comodidades: 4, regras: 5, preco: 6, disponibilidade: 7, descricao: 8, documentos: 9, revisao: 10,
};

const ORDEM_PASSOS = Object.keys(TITULO_PASSO) as PassoCadastro[];

/** Foto de teste que o passo Fotos aceita (a mesma que os specs já usavam). */
export const FOTO_TESTE = "public/images/imoveis/ube/ube-001-sala.webp";

/** E133: o Passo 2 só segue com o mínimo de 8 fotos — 8 fotos de imóvel diferentes (a conferência não sinaliza). */
export const FOTOS_TESTE_MINIMO = ["sala", "cozinha", "banheiro", "quarto-1", "quarto-2", "varanda", "fachada", "home-office"].map(
  (c) => `public/images/imoveis/ube/ube-001-${c}.webp`,
);

/**
 * MUDANÇA DECLARADA (E1328, etapa D — Passo 2 do protótipo aprovado): a contagem é o contador do protótipo ("N de 8
 * mínimas", v2-fotos-contador). Durante o envio ele já soma as concluídas (E259): espera também o envio terminar (o botão
 * volta a "Adicionar fotos"), como a contagem antiga, que só mudava com a lista pronta.
 */
export async function fotosNoContador(page: Page, n: number, timeout = 60_000) {
  await expect(page.getByTestId("v2-fotos-contador")).toHaveText(`${n} de 8 mínimas`, { timeout });
  await expect(page.getByTestId("v2-fotos-adicionar")).toHaveText("Adicionar fotos", { timeout });
}

/** Sobe as 8 fotos de teste no Passo 2 e espera a contagem (o "Continuar" só habilita com elas). */
export async function subirFotosMinimas(page: Page, timeout = 60_000) {
  await page.getByTestId("etapa-fotos").locator('input[type="file"]').first().setInputFiles(FOTOS_TESTE_MINIMO);
  await fotosNoContador(page, 8, timeout);
  await expect(page.getByTestId("cadastro-continuar")).toBeEnabled({ timeout });
}

/** Espera o assistente mostrar o passo: o H1 do passo e o "Passo X de 10" do topo. */
export async function noPasso(page: Page, passo: PassoCadastro, timeout = 20_000) {
  await expect(page.getByTestId("passo-titulo")).toHaveText(TITULO_PASSO[passo], { timeout });
  // Asserção alterada (E1436 fatia 1, 11/12): a barra diz "Etapa N de 10 · Nome", como no mockup e1436.
  await expect(page.getByTestId("v2-topo-texto")).toHaveText(new RegExp(`^Etapa ${NUMERO_PASSO[passo]} de 10 · `));
}

/**
 * Do passo `de` até o passo `ate` pelo "Continuar", conferindo cada passo do caminho. Nos 6 passos eram 2 cliques das
 * Comodidades à revisão; nos 10 são 5 (Regras, Descrição, Preço, Disponibilidade, Revisão), e o "Continuar" valida a
 * cada passo (título na Descrição; valor e garantia no Preço).
 */
export async function continuarAte(page: Page, de: PassoCadastro, ate: PassoCadastro) {
  let atual: PassoCadastro = de;
  for (const passo of ORDEM_PASSOS.slice(ORDEM_PASSOS.indexOf(de) + 1, ORDEM_PASSOS.indexOf(ate) + 1)) {
    // O título não nasce mais preenchido (a prévia diz "Título ainda não definido") e o Continuar da Descrição o exige:
    // quem passa por ali sem ter escrito um título escreve um, para o caminho seguir.
    if (atual === "descricao") {
      const titulo = page.getByTestId("cadastro-titulo");
      if (await titulo.isVisible().catch(() => false) && !(await titulo.inputValue().catch(() => "")).trim()) await titulo.fill(TITULO_PADRAO_LAB);
      // A Descrição também exige o texto (mín. 60 caracteres, f9753c6): quem passa sem ele escreve um de apoio.
      const descricao = page.getByTestId("cadastro-descricao");
      if (await descricao.isVisible().catch(() => false) && (await descricao.inputValue().catch(() => "")).trim().length < 60) await descricao.fill(DESCRICAO_PADRAO_LAB);
    }
    // E1328 (etapa D, Passo 1, W-3): o cadastro novo nasce sem tipo; quem sai do Passo 1 sem ter escolhido escolhe
    // Apartamento (o que antes vinha marcado), para o caminho seguir. O rascunho que já tem tipo fica como está.
    if (atual === "tipo" && !(await page.locator('[data-testid^="v2-tipo-"] input:checked').count())) await page.getByTestId("v2-tipo-apartamento").click();
    // E1436 (fatia 1): o Endereço vem logo depois do Tipo e o "Continuar" dele pede os campos; quem passa sem eles preenche-os.
    if (atual === "endereco") await preencherEnderecoLab(page);
    // E1328 (etapa D): o Passo 5 tem três partes, cada uma com o seu "Continuar"; só o da 3.ª deixa o passo.
    if (atual === "comodidades") await naParteComodidades(page, 3);
    // E1436 (fatia 1): as fotos vêm depois do endereço; quem passa por elas sem as 8 do mínimo sobe-as (como fazia o
    // caminho Tipo → Fotos → Endereço), para o anúncio poder publicar no fim do caminho.
    if (atual === "fotos" && !/^8 de 8/.test((await page.getByTestId("v2-fotos-contador").textContent().catch(() => "")) ?? "")) {
      await subirFotosMinimas(page);
      // A análise das fotos sugere os quartos (só no campo vazio) quando acaba. Sair antes deixava-a chegar depois da
      // ficha "O que tem dentro" preenchida para menos quartos: os quartos novos ficavam sem ficha e o Publicar travava
      // (t2157 intermitente no lab-critico do #4587). Espera o fim da análise, como o dono que vê "Pronto".
      await expect(page.getByTestId("ia-fotos")).toHaveAttribute("data-estado", /^(feita|sem_sugestoes|erro)$/, { timeout: 90_000 });
    }
    atual = passo;
    await page.getByTestId("cadastro-continuar").click();
    await noPasso(page, passo);
  }
}

/**
 * Anúncio NOVO, do passo Tipo até o Endereço pelo "Continuar". Asserção alterada (E1436 fatia 1, 11/12): o endereço é o
 * Passo 2, logo depois do Tipo (antes vinha depois das fotos); as fotos sobem quando o caminho passar por elas
 * (continuarAte).
 */
export async function doTipoAoEndereco(page: Page) {
  await noPasso(page, "tipo");
  // E1328 (etapa D, Passo 1, W-3): o tipo nasce sem escolha — o dono escolhe (antes vinha "Apartamento" marcado).
  await page.getByTestId("v2-tipo-apartamento").click();
  await page.getByTestId("cadastro-continuar").click();
  await noPasso(page, "endereco");
}

/**
 * E1436 (fatia 1): o Endereço é a Etapa 2 e o "Continuar" dele pede rua, número, bairro e cidade. Preenche os quatro
 * campos vazios com um endereço de laboratório (o que já está escrito fica).
 */
export async function preencherEnderecoLab(page: Page, marca = "Laboratório") {
  const campos: [ReturnType<Page["getByTestId"]>, string][] = [
    [page.getByTestId("cadastro-rua"), `Rua ${marca}`],
    [page.getByTestId("cadastro-numero"), "100"],
    [page.locator('input[list="novo-bairros"]'), "Santa Mônica"],
    [page.getByTestId("cadastro-cidade"), "Uberlândia"],
  ];
  for (const [campo, valor] of campos) {
    if (!(await campo.inputValue().catch(() => "")).trim()) await campo.fill(valor);
  }
}

/**
 * Anúncio NOVO, do Tipo até as Fotos. Asserção alterada (E1436 fatia 1, 12/12): na ordem nova o Endereço fica entre os
 * dois (antes, as Fotos vinham logo depois do Tipo); o caminho escolhe Apartamento e preenche o endereço de laboratório.
 */
export async function doTipoAsFotos(page: Page) {
  await doTipoAoEndereco(page);
  await preencherEnderecoLab(page);
  await page.getByTestId("cadastro-continuar").click();
  await noPasso(page, "fotos");
}

/**
 * Abre o passo Endereço de um anúncio NOVO direto pela URL (?etapa=endereco), como os specs faziam com o 1º passo dos
 * 6 passos. Conta que já tem rascunho no servidor ganha o aviso "Você tem um anúncio em andamento" e a etapa da URL
 * não vale: aí "Começar outro" e o caminho pelo "Continuar" (Tipo → Fotos → Endereço).
 */
export async function abrirNoEndereco(page: Page, timeout = 20_000) {
  await page.goto("/dashboard/imoveis/novo?etapa=endereco", { waitUntil: "domcontentloaded" });
  const endereco = page.getByTestId("passo-titulo").filter({ hasText: TITULO_PASSO.endereco });
  const aviso = page.getByTestId("rascunho-aviso");
  await expect(endereco.or(aviso)).toBeVisible({ timeout });
  // E744 (tabela da Fable #3832, t534): com rascunho anterior, o título do Passo 3 pinta antes do aviso de rascunho
  // aparecer; decidir cedo seguia "no Passo 3" e o próximo Continuar caía nas Fotos. Espera a entrada assentar.
  await page.waitForLoadState("networkidle", { timeout: 10_000 }).catch(() => {});
  if (await aviso.isVisible()) {
    await aviso.getByRole("button", { name: "Começar outro" }).click();
    await doTipoAoEndereco(page);
  } else {
    await noPasso(page, "endereco");
  }
}

/**
 * E104: quem opera, identidade e documento do imóvel moram na Revisão (o Passo 3 é só endereço). Com o rascunho já
 * gravado (?draft= na URL), reabre o mesmo rascunho no Passo 10 e espera a Revisão.
 * E1328 (etapa D — Passo 10, decisão do coordenador de 06/12): a Revisão do desenho aprovado — sem o cartão
 * "Antes de publicar" em acordeão; os blocos (quem opera, identidade, declarações e o "Antes de publicar" com o
 * documento e o aceite) ficam sempre à vista. Devolve a Revisão inteira.
 */
export async function irParaAntesDePublicar(page: Page, timeout = 30_000) {
  // Asserção alterada (E1436 fatia 1, 11/12): quem opera, a identidade, o documento do imóvel e as declarações saem da
  // Revisão para a etapa 9, Documentos e confiança. Reabre o mesmo rascunho nessa etapa e devolve-a.
  await expect(page).toHaveURL(/draft=/, { timeout });
  const url = new URL(page.url());
  url.searchParams.set("etapa", "documentos");
  await page.goto(url.pathname + url.search, { waitUntil: "domcontentloaded" });
  await noPasso(page, "documentos", timeout);
  await abrirSecoesPasso10(page);
  return page.getByTestId("etapa-documentos");
}

export type SecaoPasso10 = "operacao" | "identidade" | "documento" | "declaracoes";

/** O bloco de cada seção na Revisão (o mesmo mapa do "Resolver" da página, BLOCO_PASSO10). */
export const BLOCO_PASSO10: Record<SecaoPasso10, string> = {
  operacao: "v2-revisao-operacao",
  identidade: "v2-identidade-revisao",
  documento: "revisao-documento",
  declaracoes: "v2-revisao-declaracoes",
};

/**
 * E251 → E1328: as seções eram um acordeão; agora ficam sempre à vista (nada a abrir). Mantém a assinatura para quem
 * chama e confere que cada bloco pedido está à vista.
 */
export async function abrirSecoesPasso10(page: Page, secoes: SecaoPasso10[] = ["operacao", "identidade", "documento", "declaracoes"]) {
  for (const s of secoes) await expect(page.getByTestId(BLOCO_PASSO10[s])).toBeVisible({ timeout: 20_000 });
}

/** Volta passo a passo pelo "Voltar" do rodapé (sem recarregar: o que a tela guardou na memória continua). */
export async function voltarAte(page: Page, ate: PassoCadastro) {
  // E1328 (etapa D): o "Voltar" anda também pelas três partes do Passo 5 (mais dois cliques).
  for (let i = 0; i < ORDEM_PASSOS.length + 2; i++) {
    if ((await page.getByTestId("passo-titulo").textContent()) === TITULO_PASSO[ate]) break;
    await page.getByTestId("cadastro-voltar").click();
    await page.waitForTimeout(150);
  }
  await noPasso(page, ate);
}

/**
 * Abre um cadastro NOVO como o dono abre ("Anunciar" → /dashboard/imoveis/novo): com rascunho anterior, "Começar outro";
 * na Qualificação (E132-A, antes do Passo 1), "Responder depois". Termina no Passo 1 (Tipo).
 */
export async function abrirCadastroNovo(page: Page, waitUntil: "domcontentloaded" | "networkidle" = "domcontentloaded") {
  await page.goto("/dashboard/imoveis/novo", { waitUntil });
  const titulo = page.getByTestId("passo-titulo");
  const comecarOutro = page.getByRole("button", { name: "Começar outro" });
  const qualificacao = page.getByTestId("qualificacao");
  await titulo.or(comecarOutro).or(qualificacao).first().waitFor({ state: "visible", timeout: 30_000 });
  if (await comecarOutro.isVisible()) await comecarOutro.click();
  await titulo.or(qualificacao).first().waitFor({ state: "visible", timeout: 30_000 });
  if (await qualificacao.isVisible()) await page.getByTestId("qualificacao-depois").click();
  await noPasso(page, "tipo", 30_000);
}

/**
 * E744 (tabela da Fable #3832): no Passo 5, a ficha "O que tem dentro" (E660) é obrigatória para publicar — uma cama de
 * casal e a resposta do ar em cada quarto, roupa de cama e banho e cozinha equipada. Preenche pela tela, como o dono.
 */
export async function preencherFichaDentro(page: Page) {
  // E1328 (etapa D): as camas moram na parte 1 do Passo 5 (a vista do protótipo). Coordenador (06/12): "Adicionar outra
  // cama" abre a escolha do tipo e só acrescenta depois de escolhido — aqui, a de casal. O resto da ficha (ar, enxoval,
  // cozinha) mora na parte 2, aberto, ao lado do padrão mínimo (decisão do coordenador no #4425: obrigatório nunca
  // fica num grupo fechado).
  await naParteComodidades(page, 1);
  const cartoes = page.locator('[data-testid^="v2-quarto-"]');
  await expect(cartoes.first()).toBeVisible({ timeout: 20_000 });
  const n = await cartoes.count();
  for (let i = 0; i < n; i++) {
    const cartao = page.getByTestId(`v2-quarto-${i + 1}`);
    if ((await cartao.locator(`[data-testid^="v2-contador-q${i + 1}-cama-"]`).count()) === 0) {
      await cartao.getByTestId(`v2-adicionar-cama-${i + 1}`).click();
      await cartao.getByTestId(`v2-tipo-cama-${i + 1}-casal`).click();
    }
    await expect(cartao.getByTestId(`v2-contador-q${i + 1}-cama-0`)).toBeVisible();
  }
  await naParteComodidades(page, 2);
  const ficha = page.getByTestId("v2-ficha").getByTestId("ficha-dentro");
  await ficha.scrollIntoViewIfNeeded();
  await expect(ficha).toBeVisible({ timeout: 20_000 });
  for (let i = 0; i < n; i++) {
    await ficha.getByTestId(`ficha-quarto-${i}`).getByRole("radiogroup", { name: /ar-condicionado/ }).getByRole("radio", { name: "Sim" }).click();
  }
  await ficha.getByRole("radiogroup", { name: "Roupa de cama e banho inclusa" }).getByRole("radio", { name: "Sim" }).click();
  await ficha.getByRole("radiogroup", { name: "Cozinha equipada" }).getByRole("radio", { name: "Sim" }).click();
  await expect(ficha.getByTestId("ficha-faltas")).toHaveCount(0);
}

/**
 * E1328 (Cadastro v2, etapa C): o indicador do salvamento mora no rodapé da moldura nova e conta o tempo desde a última
 * gravação ("Guardado há 12 s", "Guardado há 3 min"; depois de uma hora, "Guardado às HH:MM"). Confere que ele está lá e
 * que conta a partir de uma gravação feita entre `desde` e `ate` (ms) — a regra 5 do E614, em tempo relativo.
 */
export async function guardadoEntre(page: Page, desde: number, ate: number, mensagem = "o indicador do salvamento") {
  const estado = page.getByTestId("estado-salvamento");
  await expect(estado, `${mensagem}: visível`).toHaveText(/^Guardado há \d+ (s|min)$/, { timeout: 20_000 });
  const texto = (await estado.textContent()) ?? "";
  const agora = Date.now();
  const m = texto.match(/^Guardado há (\d+) (s|min)$/)!;
  const segundos = Number(m[1]) * (m[2] === "min" ? 60 : 1);
  // Folga: o relógio do indicador anda de segundo em segundo; em minutos, arredonda para baixo.
  const folga = m[2] === "min" ? 60 : 3;
  expect(segundos, `${mensagem}: "${texto}" conta desde a última gravação`).toBeGreaterThanOrEqual(Math.floor((agora - ate) / 1000) - folga);
  expect(segundos, `${mensagem}: "${texto}" conta desde a última gravação`).toBeLessThanOrEqual(Math.ceil((agora - desde) / 1000) + 3);
}

/**
 * E1328 (Cadastro v2, etapa D): o Passo 5 em três partes ("Comodidades · N de 3"): 1 quartos e camas, 2 o padrão mínimo,
 * 3 os extras e os opcionais em grupos fechados (a ficha, o nível, perto, acessibilidade; regra W-1). A internet e a
 * privacidade moram na 2, ao lado do padrão mínimo. Anda pelo
 * "Continuar"/"Voltar" do rodapé até à parte pedida.
 */
export async function naParteComodidades(page: Page, parte: 1 | 2 | 3) {
  const conteudo = page.locator('[data-testid="v2-conteudo"][data-parte]');
  await expect(conteudo).toBeVisible({ timeout: 20_000 });
  for (let i = 0; i < 3; i++) {
    const atual = Number(await conteudo.getAttribute("data-parte"));
    if (atual === parte) break;
    // E1436 (fatia 1): os detalhes e a parte 1 das comodidades são a mesma tela (a etapa 4), e o "Continuar" da parte 1
    // valida os detalhes — "Pessoas" vazio segura. Quem abre a etapa pela URL sem o ter preenchido preenche-o, como o
    // caminho antigo fazia ao sair dos Detalhes (o mesmo padrão do título e da descrição em continuarAte).
    if (atual === 1 && parte > 1) {
      const pessoas = page.getByTestId("cadastro-capacidade");
      if (await pessoas.isVisible().catch(() => false) && !Number((await pessoas.inputValue().catch(() => "")).trim())) await pessoas.fill("2");
      // Idem para o banheiro (mín. 1) e a área (> 0), que a mesma validação pede e o rascunho de teste pode não ter.
      const banheiros = page.getByTestId("v2-contador-banheiros");
      // O contador dos banheiros é um campo (cadastro-banheiros): o número está no value, não no texto — lido do texto
      // dava sempre 0 e somava um banheiro a quem já tinha 1 (t186 no lab-critico do #4587: 2 em vez de 1).
      const nBanheiros = page.getByTestId("cadastro-banheiros");
      const valorBanheiros = (await nBanheiros.count()) ? await nBanheiros.inputValue() : ((await banheiros.textContent()) ?? "").match(/\d+/)?.[0] ?? "0";
      if ((await banheiros.count()) && Number(valorBanheiros || "0") < 1) await banheiros.getByRole("button", { name: "Mais banheiros" }).click();
      const area = page.getByTestId("cadastro-area");
      if (await area.isVisible().catch(() => false) && !Number((await area.inputValue().catch(() => "")).trim())) await area.fill("40");
    }
    await page.getByTestId(atual < parte ? "cadastro-continuar" : "cadastro-voltar").click();
    await expect(conteudo).toHaveAttribute("data-parte", String(atual < parte ? atual + 1 : atual - 1));
  }
  await expect(page.getByTestId("v2-sobretitulo")).toHaveText(`Comodidades · ${parte} de 3`);
}

/** E1328 (etapa D): confirma os 12 itens do padrão mínimo na parte 2 do Passo 5 (o "Confirmo todos" saiu com o protótipo). */
export async function confirmarPadraoMinimo(page: Page) {
  await naParteComodidades(page, 2);
  const lista = page.getByTestId("conforto-checklist");
  const caixas = lista.locator('input[type="checkbox"]');
  await expect(caixas).toHaveCount(12);
  await expect(caixas.first()).toBeEnabled({ timeout: 20_000 });
  for (let i = 0; i < 12; i++) if (!(await caixas.nth(i).isChecked())) await caixas.nth(i).check();
  await expect(lista).toHaveAttribute("data-faltam", "0");
}

/** E1328 (etapa D, regra W-1): a internet (Mbps) e a declaração "sem câmeras dentro", ao lado do padrão mínimo (5.2). */
export async function preencherObrigatoriosDaParte2(page: Page, mbps = "300") {
  await naParteComodidades(page, 2);
  await page.getByLabel("Velocidade da internet em Mbps").fill(mbps);
  const semCameras = page.getByTestId("v2-obrigatorios").getByTestId("declaracao-sem-cameras");
  await semCameras.scrollIntoViewIfNeeded();
  if ((await semCameras.getAttribute("aria-checked")) !== "true") await semCameras.click();
  await expect(semCameras).toHaveAttribute("aria-checked", "true");
}

/** E1328 (etapa D, regra W-1): abre um grupo fechado da 5.3 ("nivel", "perto", "acessibilidade") e devolve-o. */
export async function abrirGrupoComodidades(page: Page, id: "nivel" | "perto" | "acessibilidade") {
  await naParteComodidades(page, 3);
  const grupo = page.getByTestId(`v2-grupo-${id}`);
  if ((await grupo.getAttribute("open")) === null) await grupo.locator(":scope > summary").click();
  await expect(grupo).toHaveAttribute("open", "");
  return grupo;
}

/*
  MUDANÇA DECLARADA (E1328, etapa D — Passo 9 do protótipo aprovado): a partida ("Disponível a partir de") deixou de ser
  um campo de texto — escolhe-se em "Escolher a data", no calendário em linha (v2-calendario, o CalendarioBR pt-BR). Os
  opcionais (o "até", a duração, o calendário de bloqueios, as faixas) moram em grupos fechados (W-1).
*/
/** Escolhe a partida no calendário em linha do Passo 9 (abre "Escolher a data" se preciso e anda até o mês do dia). */
export async function escolherPartida(page: Page, iso: string) {
  const cal = page.getByTestId("v2-calendario");
  if ((await cal.count()) === 0) await page.getByTestId("v2-escolher-data").click();
  await expect(cal).toBeVisible();
  for (let i = 0; i < 36 && (await cal.locator(`[data-dia="${iso}"]`).count()) === 0; i++) {
    const primeiro = (await cal.locator("[data-dia]").first().getAttribute("data-dia")) ?? "";
    await page.getByTestId(iso < primeiro ? "v2-calendario-anterior" : "v2-calendario-proximo").click();
  }
  await cal.locator(`[data-dia="${iso}"]`).click();
  await partidaEscolhida(page, iso);
}
/** A partida escolhida: o dia marcado no calendário em linha. */
export async function partidaEscolhida(page: Page, iso: string, timeout = 15_000) {
  await expect(page.getByTestId("v2-calendario").locator(`[data-dia="${iso}"]`).locator("xpath=..")).toHaveAttribute("aria-selected", "true", { timeout });
}
/** Abre um grupo fechado do Passo 9 ("ate", "prazo", "calendario", "faixas"), se ainda não estiver aberto. */
export async function abrirGrupoDisponibilidade(page: Page, id: "ate" | "prazo" | "calendario" | "faixas") {
  const g = page.getByTestId(`v2-grupo-${id}`);
  if ((await g.getAttribute("open")) === null) await g.locator(":scope > summary").click();
  await expect(g).toHaveAttribute("open", "");
}

/*
  MUDANÇA DECLARADA (E1328, etapa D — Passo 6 do protótipo aprovado): o passo é a RegrasVista (os interruptores "Aceita
  pets", "Aceita crianças", "Permite fumar" e "Permite festas", role="switch", e "Como se entra no imóvel?"); o "Mobiliado"
  mora no Passo 5. Os opcionais do real moram em grupos fechados depois do conteúdo (W-1): as condições dos pets (só com
  pets ligado), a convivência (silêncio, visitas, outras regras) e o recado para quem pede (mensagem e o que considerar).
*/
/** Abre um grupo fechado do Passo 6 ("pets", "convivencia", "pedido"), se ainda não estiver aberto, e devolve-o. */
export async function abrirGrupoRegras(page: Page, id: "pets" | "convivencia" | "pedido") {
  const g = page.getByTestId(`v2-grupo-${id}`);
  if ((await g.getAttribute("open")) === null) await g.locator(":scope > summary").click();
  await expect(g).toHaveAttribute("open", "");
  return g;
}
