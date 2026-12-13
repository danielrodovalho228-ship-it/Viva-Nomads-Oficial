import { test, expect, type Page } from "@playwright/test";
import { randomBytes } from "node:crypto";
import { readFileSync } from "node:fs";
import { NO_LABORATORIO, adm, apagarContas, criarConta, criarImovelPronto, entrar, fotosReais, novaSenha, novoSufixo, pngDeTeste, aceitarTermoIaSePreciso } from "../fixtures/laboratorio";
import { emDiasBR } from "../fixtures/rascunho-cadastro";
import { abrirGrupoDisponibilidade, escolherPartida, continuarAte, noPasso, abrirCadastroNovo, abrirSecoesPasso10, preencherFichaDentro, confirmarPadraoMinimo, naParteComodidades, preencherObrigatoriosDaParte2, abrirGrupoComodidades, fotosNoContador } from "../fixtures/cadastro";

/*
  T186 — Assistente de cadastro em 10 passos (mockups cadastro-imovel-01..10; antes, os 6 passos do Prompt 43) +
  documento conferido na hora (prompt 11) + Negociação (prompt 17 §8), a 390 e 1280 px, com a IA, o OSM e o ViaCEP
  SIMULADOS (nada sai para a rede):
  1. Tipo: "Apartamento" marcado por padrão.
  2. Fotos: 8 fotos; a IA analisa sozinha ao terminar.
  3. Endereço: o CEP vem com foco e preenche rua, bairro e cidade (E104: só endereço).
  4. Detalhes: quartos e banheiros já vêm da IA (as fotos agora vêm antes); pessoas e área.
  5. Comodidades: comodidades pré-marcadas; "Pronto para trabalhar de casa" com o contador; grupo Segurança;
     declaração das câmeras; proximidades do OSM marcadas; padrão mínimo de conforto.
  6. Regras: regras da casa e tipo de entrada.
  7. Título e descrição: título e descrição com "Sugerido · confira".
  8. Preço: valor mensal com o preço sugerido da região (mediana de 3 anúncios reais); Negociação com desconto e
     limite privado.
  9. Disponibilidade: datas; campos dentro do cartão.
  10. Revise e publique: identidade (grupo fechado) e documento no "Antes de publicar" (E104, E1328), conferido na hora; publica. O anúncio mostra o que o dono confirmou, e o limite privado
     não aparece.
  E268-B: a conta entra direto pelo anúncio (sem a tela de intenção). A 1280 (conta zerada) recebe UM boas-vindas de
  dono no primeiro rascunho, e as gravações seguintes (rascunho, documento, publicação) não repetem; a 390 já tinha
  recebido o de morador ("Quero morar" + a chave de envio): ganha "anunciar" na intenção, sem outro boas-vindas.
  Laboratório: o Supabase local é http e a regra do editor só aceita fotos https na pasta do dono; por isso as fotos
  do rascunho são trocadas pelas de teste (como em criarImovelPronto) antes de publicar.
*/
const SAIDA = "tests/laboratorio/saida";
const FOTOS = ["sala", "quarto-1", "quarto-2", "cozinha", "banheiro", "home-office", "varanda", "fachada"].map((n) => `public/images/imoveis/ube/ube-001-${n}.webp`);

/** Documento FICTÍCIO do laboratório: PDF mínimo com o marcador do caso e bytes aleatórios (hash único). */
/** Matrícula FICTÍCIA do laboratório (tests/fixtures), com bytes extras: cada envio tem um hash próprio. */
function matriculaLab(): Buffer {
  return Buffer.concat([readFileSync("tests/fixtures/matricula-ficticia-dono.pdf"), Buffer.from(`% ${randomBytes(8).toString("hex")}\n`)]);
}

async function esperarSalvo(page: Page) {
  await page.waitForTimeout(2_500);
  await expect(page.getByText("Salvando…")).toHaveCount(0, { timeout: 15_000 });
  await expect(page.getByTestId("estado-salvamento")).toHaveText(/^Guardado/, { timeout: 15_000 }); // E1328 (etapa C), mudança declarada: "Salvo às" → "Guardado há N s" (rodapé)
}

/** Sem rolagem lateral, medida depois da animação de entrada da etapa; se sobrar, diz qual elemento passa da tela. */
async function semRolagemLateral(page: Page) {
  await page.waitForFunction(() => document.getAnimations().every((a) => a.playState !== "running"), undefined, { timeout: 10_000 }).catch(() => {});
  const r = await page.evaluate(() => {
    const sobra = document.documentElement.scrollWidth - window.innerWidth;
    const largo = [...document.querySelectorAll<HTMLElement>("body *")]
      // Ignora o que está dentro de um contêiner com rolagem/corte próprio (ex.: a fileira de etapas no celular).
      .filter((el) => {
        if (el.getBoundingClientRect().right <= window.innerWidth + 1 || el.offsetParent === null) return false;
        for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) if (getComputedStyle(p).overflowX !== "visible") return false;
        return true;
      })
      .map((el) => `${el.tagName.toLowerCase()}[${el.getAttribute("data-testid") ?? ""}].${String(el.className).slice(0, 60)} → ${Math.round(el.getBoundingClientRect().right)}px`)
      .slice(0, 5);
    return { sobra, largo };
  });
  expect(r.sobra, `passa da tela: ${r.largo.join(" | ")}`).toBeLessThanOrEqual(1);
}

/** Todo campo da etapa fica dentro do cartão (Q9). Mede tudo de uma vez, já sem a animação de entrada da etapa. */
async function camposDentroDoCartao(page: Page, etapa: string) {
  await page.waitForFunction((id) => {
    const el = document.querySelector(`[data-testid="${id}"]`);
    return !!el && el.getAnimations({ subtree: true }).every((a) => a.playState !== "running");
  }, etapa);
  const fora = await page.getByTestId(etapa).evaluate((cartao) => {
    const c = cartao.getBoundingClientRect();
    return [...cartao.querySelectorAll<HTMLElement>("input, select, textarea")]
      .filter((el) => el.offsetParent !== null)
      .map((el) => ({ r: el.getBoundingClientRect(), html: el.outerHTML.slice(0, 160) }))
      .filter(({ r }) => r.width > 0 && (r.left < c.left - 1 || r.right > c.right + 1))
      .map(({ r, html }) => `${html} (${Math.round(r.left)}–${Math.round(r.right)} fora de ${Math.round(c.left)}–${Math.round(c.right)})`);
  });
  expect(fora, "campo fora do cartão").toEqual([]);
}

test.describe("T186 — Assistente em 10 passos com IA, OSM e documento simulados", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório (integrações simuladas).");
  test.describe.configure({ mode: "serial" });
  test.setTimeout(300_000);

  const senha = novaSenha();
  const sufixo = novoSufixo();
  const bairro = `Bairro Lab ${sufixo}`;
  const ids: Record<string, string | undefined> = {};

  test.beforeAll(async () => {
    // 3 anúncios ATIVOS e reais de 2 quartos no mesmo bairro: a mediana (3.200) é o preço sugerido.
    ids.vizinho = await criarConta({ email: `vizinho.cad.${sufixo}@lab.vivanomads.test`, nome: "Vera Vizinha Sobrenome", role: "owner" }, senha);
    for (const [letra, preco] of [["A", 3000], ["B", 3200], ["C", 3400]] as const) {
      const id = await criarImovelPronto(ids.vizinho, `Comparável ${letra} ${sufixo}` /* sem o preço no título: com um sufixo só de dígitos, viraria "telefone" para a trava de contato */, { ativo: true, preco });
      await adm().from("properties").update({ bedrooms: 2, address: bairro, city: "Uberlândia" }).eq("id", id);
    }
  });
  test.afterAll(async () => {
    const donos = [ids.dono390, ids.dono1280].filter((x): x is string => !!x);
    if (donos.length) {
      await adm().from("emails_teste").delete().in("usuario_id", donos);
      await adm().from("automacoes_envios").delete().in("usuario_id", donos);
    }
    await apagarContas([ids.dono390, ids.dono1280, ids.vizinho]);
  });

  for (const largura of [390, 1280]) {
    test(`${largura}px — do CEP ao anúncio publicado`, async ({ browser }) => {
      const email = `dono.cad${largura}.${sufixo}@lab.vivanomads.test`;
      // Sem dígitos no nome: "Cadastro1280" vira "telefone" para a validação de nome e o servidor recusa publicar.
      const nome = `Clara ${largura === 390 ? "Celular" : "Computador"} Sobrenome`;
      const donoId = await criarConta({ email, nome, role: "owner" }, senha);
      ids[`dono${largura}`] = donoId;
      // E268-B: caixa de teste ligada; a 390 já recebeu o boas-vindas de morador (intenção "morar" + a chave de envio).
      await adm().from("profiles").update({ is_teste: true, intencao: null, papel_ativo: null }).eq("id", donoId);
      if (largura === 390) {
        await adm().from("profiles").update({ intencao: ["morar"] }).eq("id", donoId);
        await adm().from("automacoes_envios").insert({ chave: `boas_vindas:${donoId}`, tipo: "boas_vindas", usuario_id: donoId });
      }
      const page = await entrar(browser, email, senha);
      await page.setViewportSize({ width: largura, height: 900 });
      await page.addInitScript(() => {
        try {
          sessionStorage.setItem("vivanomads-qualification", JSON.stringify({ eligible: true, baseBadge: false, tHome: false, tWork: false, score: 3 }));
        } catch {
          /* sem sessionStorage */
        }
      });
      // ViaCEP simulado (o laboratório não sai para a rede).
      await page.route("https://viacep.com.br/ws/**", (r) =>
        r.fulfill({ json: { cep: "38400-100", logradouro: "Rua do Laboratório", bairro, localidade: "Uberlândia", uf: "MG" } }),
      );

      const continuar = page.getByTestId("cadastro-continuar");

      // Asserção alterada (E1436 fatia 1, 11/12): a ordem nova do cadastro (Tipo → Endereço → Fotos → Detalhes → Comodidades → Regras → Preço → Disponibilidade →
      // Descrição → Documentos → Revisão). Os blocos de cada passo são os mesmos; só mudam de lugar. O documento, quem opera
      // e as declarações passam da Revisão à etapa 9, Documentos e confiança.
      // ── Passo 1: Tipo ───────────────────────────────────────────────────
      await abrirCadastroNovo(page, "domcontentloaded");
      await noPasso(page, "tipo");
      // MUDANÇA DECLARADA (E1328, etapa D — Passo 1): W-3, nada nasce decidido — o cadastro novo começa SEM tipo (antes,
      // "apartamento" vinha marcado); o Continuar sem tipo não avança e diz o que falta; o dono escolhe Apartamento.
      await expect(page.getByTestId("v2-conteudo").locator('input[type="radio"][name="tipo"]:checked')).toHaveCount(0);
      await continuar.click();
      await expect(page.getByTestId("v2-erro")).toHaveText("Escolha um tipo para continuar.");
      await expect(page.getByTestId("passo-erros")).toContainText("Escolha um tipo para continuar.");
      await noPasso(page, "tipo");
      await page.getByTestId("v2-tipo-apartamento").click();
      await expect(page.getByTestId("v2-tipo-apartamento").locator("input")).toBeChecked();
      await semRolagemLateral(page);
      await page.screenshot({ path: `${SAIDA}/t186-1-tipo-${largura}.png`, fullPage: true });
      await continuar.click();

      // ── Passo 3: Endereço ───────────────────────────────────────────────
      await noPasso(page, "endereco");
      const cep = page.getByTestId("cadastro-cep");
      await expect(cep).toBeFocused();
      await cep.fill("38400100");
      await expect(cep).toHaveValue("38400-100");
      await expect(page.getByTestId("cadastro-rua")).toHaveValue("Rua do Laboratório", { timeout: 10_000 });
      await expect(page.getByTestId("cadastro-bairro")).toHaveValue(bairro);
      // DECISÃO do Gerente (mordida da pilha, #4433): o campo da cidade MOSTRA a UF, "Uberlândia (MG)"; o valor GRAVADO continua só a cidade.
      await expect(page.getByTestId("cadastro-cidade")).toHaveValue("Uberlândia (MG)");
      await page.getByTestId("cadastro-numero").fill("102");
      await esperarSalvo(page); // o rascunho existe: o documento fica ligado a ele
      // E268-B: o primeiro rascunho declarou a intenção de anunciar.
      await expect.poll(async () => (await adm().from("profiles").select("intencao").eq("id", donoId).single()).data?.intencao, { timeout: 20_000 }).toEqual(largura === 390 ? ["morar", "anunciar"] : ["anunciar"]);

      // E104: o Passo 3 é só endereço (identidade e documento ficam no "Antes de publicar" da Revisão).
      await expect(page.getByTestId("etapa-identidade")).toHaveCount(0);
      await expect(page.getByTestId("documento-vinculo")).toHaveCount(0);
      await camposDentroDoCartao(page, "etapa-onde-fica");
      await semRolagemLateral(page);
      await page.screenshot({ path: `${SAIDA}/t186-3-endereco-${largura}.png`, fullPage: true });
      await continuar.click();

      // ── Passo 2: Fotos (a IA analisa sozinha) ───────────────────────────
      await noPasso(page, "fotos");
      await page.getByTestId("etapa-fotos").locator('input[type="file"]').first().setInputFiles(FOTOS);
      await fotosNoContador(page, 8, 60_000); // MUDANÇA DECLARADA (E1328, etapa D — Passo 2): o contador do protótipo
      await expect(page.getByTestId("ia-fotos")).toHaveAttribute("data-estado", "feita", { timeout: 60_000 });
      // MUDANÇA DECLARADA (E1328, etapa D — decisão do coordenador no #4425, W-3, e Passo 2): nada fica marcado por causa da
      // foto. A mesa que a IA (simulada) viu aparece POR MARCAR no grupo "O que achamos nas fotos" (aberto sozinho), com a
      // frase do coordenador; só o toque do dono a marca.
      await expect(page.getByTestId("v2-grupo-sugestoes")).toHaveAttribute("open", "");
      const sugeridas = page.getByTestId("v2-grupo-sugestoes").getByTestId("v2-sugeridas-foto");
      await expect(sugeridas).toContainText("Pela sua foto, parece que o imóvel tem isto. Confirme o que estiver certo.");
      await expect(sugeridas.getByTestId("v2-sugerida-mesa_trabalho").getByRole("checkbox")).not.toBeChecked();
      await sugeridas.getByTestId("v2-sugerida-mesa_trabalho").getByRole("checkbox").click();
      await expect(page.getByTestId("v2-sugerida-mesa_trabalho")).toHaveCount(0);
      // MUDANÇA DECLARADA (E1328, etapa D — Passo 2): o aviso dos metadados mora no grupo fechado "Leitura das fotos" (W-1).
      // Asserção alterada (E1436 fatia central, 13/12: a análise das fotos está aberta no passo, como no mockup e1436).
      await expect(page.getByTestId("fotos-analise").getByTestId("aviso-metadados")).toBeVisible();
      // Q7: a frase dos metadados é uma linha de texto só (não vira colunas).
      expect(await page.getByTestId("aviso-metadados").evaluate((el) => getComputedStyle(el).display)).toBe("block");
      await semRolagemLateral(page);
      await page.screenshot({ path: `${SAIDA}/t186-2-fotos-${largura}.png`, fullPage: true });
      await continuar.click();

      // ── Passo 4: Detalhes ───────────────────────────────────────────────
      await noPasso(page, "detalhes");
      // As fotos vêm antes agora: a IA (simulada) já sugeriu 2 quartos e 1 banheiro. Sem a área, não avança e diz o que falta.
      await expect(page.getByTestId("cadastro-quartos")).toHaveValue("2");
      await expect(page.getByTestId("cadastro-banheiros")).toHaveValue("1");
      // A área pode já vir preenchida (sugestão da IA ou rascunho anterior da conta): esvazia para provar a trava.
      await page.getByTestId("cadastro-area").fill("");
      await continuar.click();
      // E135: a mensagem aparece no campo e na caixa "Para continuar, falta:".
      // MUDANÇA DECLARADA (E1328, etapa D — Passo 4; mordida da pilha, #4436): a frase é a do passo aprovado
      // (ERRO_DA_ETAPA[4]), "A área precisa ser maior que 0 m²." — antes "Informe a área do imóvel (m²).".
      await expect(page.getByTestId("passo-erros")).toContainText("A área precisa ser maior que 0 m².");
      await page.getByTestId("cadastro-banheiros").fill("1");
      await page.getByTestId("cadastro-capacidade").fill("4");
      await page.getByTestId("cadastro-area").fill("52");
      // MUDANÇA DECLARADA (E1328, etapa D — Passo 4): o bloco do passo é a grelha do desenho aprovado (v2-detalhes).
      await camposDentroDoCartao(page, "v2-detalhes");
      await semRolagemLateral(page);
      await page.screenshot({ path: `${SAIDA}/t186-4-detalhes-${largura}.png`, fullPage: true });
      // Asserção alterada (E1436 fatia central, 13/12: detalhes e comodidades são uma tela só no Passo 4; não há Continuar entre eles).

      // ── Passo 5: Comodidades ────────────────────────────────────────────
      await noPasso(page, "comodidades");
      // MUDANÇA DECLARADA (E1328, etapa D, regra W-1): o Passo 5 em três partes — 5.1 as camas; 5.2 o padrão mínimo (59-A)
      // com a internet (FILTROS-1, E39: publicar exige a velocidade) e a declaração das câmeras; 5.3 os extras por categoria
      // (o bloco "Pronto para trabalhar de casa" saiu: os itens de trabalho são a categoria Trabalho dos extras) e os
      // opcionais em grupos fechados — o que há perto. A ficha "O que tem dentro" (E660/E744) mora na 5.2, aberta
      // (decisão do coordenador no #4425).
      await preencherFichaDentro(page);
      await confirmarPadraoMinimo(page);
      await preencherObrigatoriosDaParte2(page);
      await naParteComodidades(page, 3);
      // MUDANÇA DECLARADA (E1328, etapa D — Passo 5 do protótipo): o aviso "Preenchemos pelo que aparece nas fotos" não
      // está no desenho aprovado do Passo 5.
      await expect(page.getByTestId("ia-resumo")).toHaveCount(0);
      // A mesa marcada pelo toque do dono no Passo 2 está nos extras; o Passo 5 não repete as sugestões das fotos.
      await expect(page.getByTestId("v2-sugeridas-foto")).toHaveCount(0);
      await page.getByTestId("v2-extras-trabalho").locator("summary").click();
      await expect(page.getByTestId("v2-extra-mesa_trabalho").getByRole("checkbox")).toBeChecked();
      await expect(page.getByTestId("v2-extras-trabalho")).toContainText("escolhido");
      await page.getByTestId("v2-extra-home_office").getByRole("checkbox").check();
      await expect(page.getByTestId("v2-extra-home_office").getByRole("checkbox")).toBeChecked();
      // Proximidades do OSM (simuladas): todas marcadas — no grupo fechado "O que há perto".
      await abrirGrupoComodidades(page, "perto");
      const prox = page.getByTestId("proximidade-item");
      await expect(prox).toHaveCount(8, { timeout: 20_000 }); // PERTO-B: escola entrou (8 tipos)
      for (const p of await prox.all()) await expect(p).toHaveAttribute("data-mostrar", "1");
      await prox.filter({ hasText: "Academia" }).getByTestId("proximidade-mostrar").click(); // PERTO-A: desliga "Mostrar" em uma
      await prox.filter({ hasText: "Academia" }).getByTestId("proximidade-ocultar-confirmar").click(); // E605: confirmação do padrão TOGGLE
      // Nenhuma imagem decorativa no meio do formulário.
      await expect(page.getByTestId("etapa-encontramos").locator("img")).toHaveCount(0);
      // O grupo Segurança é uma categoria dos extras (fechada; abre e marca).
      await page.getByTestId("v2-extras-seguranca").locator("summary").click();
      await page.getByTestId("v2-extra-detector_fumaca").getByRole("checkbox").check();
      await expect(page.getByTestId("v2-extra-detector_fumaca").getByRole("checkbox")).toBeChecked();
      await camposDentroDoCartao(page, "etapa-encontramos");
      await semRolagemLateral(page);
      await page.screenshot({ path: `${SAIDA}/t186-5-comodidades-${largura}.png`, fullPage: true });
      await continuar.click();

      // ── Passo 6: Regras ─────────────────────────────────────────────────
      await noPasso(page, "regras");
      // MUDANÇA DECLARADA (E1328, etapa D — Passo 6): o passo é o bloco do desenho aprovado (v2-regras).
      await expect(page.getByTestId("v2-regras")).toContainText("Aceita pets");
      // 61-B: o tipo de entrada é obrigatório para publicar o anúncio novo.
      await page.getByTestId("tipo-entrada-porteiro").check();
      await semRolagemLateral(page);
      await page.screenshot({ path: `${SAIDA}/t186-6-regras-${largura}.png`, fullPage: true });
      await continuar.click();

      // ── Passo 8: Preço ──────────────────────────────────────────────────
      await noPasso(page, "preco");
      // E1322 (asserção alterada): o preço e o consumo nascem vazios; a sugestão fica ao lado e o dono a usa pelo botão.
      await expect(page.getByTestId("preco-regiao")).toContainText(/Sugestão para imóveis parecidos: R\$\s?3\.200/, { timeout: 15_000 });
      await expect(page.getByTestId("cadastro-preco")).toHaveValue("");
      await page.getByTestId("usar-sugestao-preco").click();
      await expect(page.getByTestId("cadastro-preco")).toHaveValue("3.200");
      // ORDEM-DUET-1866: o modo do consumo também nasce sem escolha — o dono escolhe o valor fixo e usa a sugestão.
      await expect(page.getByTestId("cadastro-consumo")).toHaveCount(0);
      await page.getByTestId("consumo-fixed").click();
      await expect(page.getByTestId("cadastro-consumo")).toHaveValue("");
      // ORDEM-DUET-1872 (X4): a sugestão diz os quartos REAIS deste imóvel (2), não 1.
      await expect(page.getByText(/Sugestão para imóveis com 2 quartos: R\$\s?220 por mês\./)).toBeVisible();
      await page.getByTestId("usar-sugestao-consumo").click();
      await expect(page.getByTestId("cadastro-consumo")).toHaveValue("220"); // 2 quartos
      // Negociação: aceita, só "meses"; 6% a partir de 6 meses; limite privado de R$ 2.950.
      await page.getByTestId("negociar-sim").click();
      await page.getByTestId("negociavel-meses").click();
      await page.getByTestId("adicionar-faixa").click();
      await page.getByLabel("Meses da faixa 1").fill("6");
      await page.getByLabel("Desconto da faixa 1").fill("6");
      await page.getByTestId("limite-valor-minimo").fill("2950");
      await camposDentroDoCartao(page, "etapa-preco");
      await semRolagemLateral(page);
      await page.screenshot({ path: `${SAIDA}/t186-8-preco-${largura}.png`, fullPage: true });
      await continuar.click();

      // ── Passo 9: Disponibilidade ────────────────────────────────────────
      await noPasso(page, "disponibilidade");
      // MUDANÇA DECLARADA (E1328, etapa D — Passo 9 do protótipo aprovado): nada escolhido de início (W-3); a partida
      // escolhe-se em "Escolher a data", no calendário em linha; o "até" (opcional) é o campo dd/mm/aaaa com máscara e o
      // calendário num botão, no grupo fechado "Disponível até" (W-1). Antes: os dois campos lado a lado (Q9).
      await expect(page.getByTestId("v2-ja-livre").locator("input")).not.toBeChecked();
      await expect(page.getByTestId("v2-escolher-data").locator("input")).not.toBeChecked();
      await escolherPartida(page, emDiasBR(30));
      await abrirGrupoDisponibilidade(page, "ate");
      const ate = page.getByTestId("disponivel-ate");
      await expect(ate).toHaveAttribute("type", "text");
      await expect(page.getByTestId("disponivel-ate-calendario")).toBeVisible();
      const [aaaa, mm, dd] = emDiasBR(120).split("-");
      await ate.pressSequentially(`${dd}${mm}${aaaa}`);
      await expect(ate).toHaveValue(`${dd}/${mm}/${aaaa}`);
      await camposDentroDoCartao(page, "etapa-disponibilidade");
      await semRolagemLateral(page);
      await page.screenshot({ path: `${SAIDA}/t186-9-disponibilidade-${largura}.png`, fullPage: true });
      await continuar.click();

      // ── Passo 7: Título e descrição ─────────────────────────────────────
      await noPasso(page, "descricao");
      // O título e a descrição saíram das Comodidades para este passo; seguem sugeridos pela IA ("Sugerido · confira").
      // ASSERÇÃO ALTERADA (ORDEM-DUET-2165, frente 3): d34b6ce9c9 (Passo 7 no assistente real com o desenho aprovado)
      // tirou o aviso "ia-resumo" do Passo 7 — a trava e1328-passo7.render.test.ts proíbe-o. O que veio das fotos segue
      // marcado campo a campo ("Sugerido · confira", marca-sugerido ≥ 2 logo abaixo).
      await expect(page.getByTestId("ia-resumo")).toHaveCount(0);
      const titulo = await page.getByTestId("cadastro-titulo").inputValue();
      expect(titulo.length).toBeGreaterThan(10);
      expect(titulo.length).toBeLessThanOrEqual(60);
      // ASSERÇÃO ALTERADA (ORDEM-DUET-2165, frente 3): d34b6ce9c9 tirou o invólucro "etapa-descricao"; o Passo 7 mora no
      // v2-conteudo do assistente. As duas marcas "Sugerido" (título e descrição) e os campos dentro do cartão valem iguais.
      expect(await page.getByTestId("v2-conteudo").getByTestId("marca-sugerido").count()).toBeGreaterThanOrEqual(2); // título e descrição
      await camposDentroDoCartao(page, "v2-conteudo");
      await semRolagemLateral(page);
      await page.screenshot({ path: `${SAIDA}/t186-7-descricao-${largura}.png`, fullPage: true });
      await continuar.click();

      // ── Etapa 9: Documentos e confiança (E1436) ─────────────────────────
      await noPasso(page, "documentos");
      // Asserção alterada (E1436 fatia 1, 11/12): o documento, a identidade, quem opera e as declarações moram aqui (antes, na Revisão).
      await abrirSecoesPasso10(page);
      // E1322: quem opera nasce sem resposta — o dono responde.
      const operacao = page.getByTestId("v2-revisao-operacao");
      await expect(operacao.getByRole("radio", { name: "É meu (próprio)" })).not.toBeChecked();
      await operacao.getByRole("radio", { name: "É meu (próprio)" }).click();
      // E1328: verificar a identidade é o grupo fechado "Verificar a identidade" (opcional), na etapa 9, depois do bloco: o documento só se confere com a identidade confirmada.
      const grupoIdentidade = page.getByTestId("v2-grupo-identidade");
      if ((await grupoIdentidade.getAttribute("open")) === null) await grupoIdentidade.locator(":scope > summary").click();
      await expect(grupoIdentidade).toHaveAttribute("open", "");
      const identidade = grupoIdentidade.getByTestId("etapa-identidade");
      await expect(identidade).toHaveAttribute("data-estado", "pendente", { timeout: 15_000 });
      await identidade.getByTestId("identidade-confirmar").click();
      await expect(identidade.getByTestId("identidade-confirmada")).toBeVisible({ timeout: 20_000 });
      await page.getByTestId("revisao-documento").getByTestId("documento-vinculo").locator('input[type="file"]').first().setInputFiles({ name: "matricula-ficticia.pdf", mimeType: "application/pdf", buffer: matriculaLab() });
      await expect(page.getByTestId("documento-estado")).toHaveAttribute("data-estado", "aprovado", { timeout: 30_000 });
      await expect(page.getByTestId("documento-estado")).toContainText("Documentação conferida");
      await semRolagemLateral(page);
      await page.screenshot({ path: `${SAIDA}/t186-9-documentos-${largura}.png`, fullPage: true });
      await continuar.click();
      // ── Passo 10: Revise e publique ─────────────────────────────────────
      await noPasso(page, "revisao");
      // Endereço (Passo 3) → identidade → matrícula (decisão do Daniel, 18/10), na Revisão (E104).
      // E1328 (etapa D — Passo 10): a Revisão do desenho aprovado, com os blocos sempre à vista (sem acordeão).
      const revisao = page.getByTestId("etapa-revisar");
      await expect(revisao).toBeVisible();
      // MUDANÇA DECLARADA (E1328, etapa D — Passo 10, decisão do coordenador de 06/12): não há estado por seção (o ✓ da
      // seção do acordeão saiu); o documento conferido sai da lista "Faltam N itens" (pendenciasParaPublicar).
      const falta = page.getByTestId("v2-revisao-falta");
      await expect(falta).toBeVisible();
      await expect(falta).not.toContainText("Documento do imóvel aprovado");
      // MUDANÇA DECLARADA (E1328, etapa D — Passo 10, decisão do coordenador de 06/12): a prévia lateral (≥1024 px) é a
      // prévia inteira — sem o cartão com os três preços e o desconto dentro da Revisão (o desconto é conferido no anúncio
      // público, abaixo); no telemóvel, "Ver prévia".
      if (largura >= 1024) await expect(page.getByTestId("novo-resumo").getByTestId("previa-titulo")).toBeVisible();
      else await expect(page.getByTestId("previa-ver-passo")).toBeVisible();
      await expect(revisao).not.toContainText("Total por mês (com contas)");
      await expect(revisao).not.toContainText("6% de desconto a partir de 6 meses");
      await page.screenshot({ path: `${SAIDA}/t186-10-revisao-${largura}.png`, fullPage: true });
      // CADASTRO-MOLDURA: sem botão de salvar — o rascunho salva sozinho e o "Sair" do topo volta a Meus imóveis.
      await esperarSalvo(page);
      await page.getByTestId("assistente-sair").click();
      await page.waitForURL(/\/dashboard\/imoveis\?saiu=assistente$/, { timeout: 30_000 });

      // Laboratório: fotos https de teste no rascunho (a regra do editor só aceita https na pasta do dono).
      const { data: rasc } = await adm().from("properties").select("id, draft_data").eq("owner_id", donoId).eq("status", "draft").single();
      const imovelId = rasc!.id as string;
      const fotos = [];
      for (let i = 0; i < 8; i++) {
        const caminho = `${donoId}/${imovelId}-${i}.png`;
        await adm().storage.from("property-photos").upload(caminho, pngDeTeste(i), { contentType: "image/png", upsert: true });
        fotos.push({ id: `lab-${i}`, url: `https://lab.vivanomads.test/storage/v1/object/public/property-photos/${caminho}`, name: "", path: caminho, demo: false });
      }
      await adm().from("properties").update({ draft_data: { ...(rasc!.draft_data as object), photos: fotos } }).eq("id", imovelId);
      // Ao reabrir pelo rascunho, a qualificação vem do SERVIDOR (não do sessionStorage): grava o checklist
      // "Antes de anunciar" respondido, como a tela /qualificar deixaria, na linha que o envio do documento criou.
      const { data: qual } = await adm().from("qualification_checklists").select("id, formulario").eq("owner_id", donoId).eq("property_id", imovelId).maybeSingle();
      expect(qual, "o envio do documento ligou o checklist ao rascunho").toBeTruthy();
      const formulario = (qual!.formulario ?? {}) as { elig?: Record<string, unknown> };
      const { error: eQual } = await adm()
        .from("qualification_checklists")
        .update({
          formulario: { versao: 1, ...formulario, elig: { ...(formulario.elig ?? {}), furnished: true, accepts30days: true, iptuOk: true, habitable: true, isOwnerOrAgent: true, condoAllows: "yes" } },
        })
        .eq("id", qual!.id);
      expect(eQual).toBeNull();

      await page.goto(`/dashboard/imoveis/novo?draft=${imovelId}&etapa=revisao`, { waitUntil: "domcontentloaded" });
      await noPasso(page, "revisao");
      await aceitarTermoIaSePreciso(page);
      // Sem o padrão mínimo confirmado, a linha de Comodidades da lista de conferência leva a ele (E260: a lista é a
      // única fonte das pendências): se o rascunho reabrir sem ele, confirma por esse caminho e volta à revisão.
      // Asserção alterada (E1436 fatia 1, 12/12): o padrão mínimo é da etapa 4 (Detalhes e comodidades), cujo "Resolver" é o do grupo detalhes.
      const resolver = page.getByTestId("conferencia-resolver-detalhes");
      const publicar = page.getByTestId("publicar-anuncio");
      await expect(publicar.and(page.locator(":enabled")).or(resolver)).toBeVisible({ timeout: 20_000 });
      if (await resolver.isVisible()) {
        await resolver.click();
        // MUDANÇA DECLARADA (E1328, etapa D): o Passo 5 em três partes — o "Resolver" abre o padrão mínimo (5.2).
        await confirmarPadraoMinimo(page);
        await continuarAte(page, "comodidades", "revisao");
      }
      await expect(publicar).toBeEnabled({ timeout: 20_000 });
      await page.getByTestId("publicar-anuncio").click();
      await page.waitForURL(/\/dashboard\/imoveis$/, { timeout: 30_000 });
      const { data: pub } = await adm().from("properties").select("status, title, bedrooms, bathrooms, max_guests, monthly_price, negociacao").eq("id", imovelId).single();
      expect(pub!.status).toBe("active");
      expect(pub!.title).toBe(titulo);
      expect([pub!.bedrooms, pub!.bathrooms, pub!.max_guests, Number(pub!.monthly_price)]).toEqual([2, 1, 4, 3200]);
      expect(pub!.negociacao).toMatchObject({ aceita: true, itens: ["meses"], descontos: [{ mesesMin: 6, pct: 6 }] });

      // O anúncio público mostra o que o dono confirmou — e nunca o limite privado.
      await fotosReais(imovelId, donoId);
      const publico = await browser.newContext({ viewport: { width: largura, height: 900 }, storageState: { cookies: [], origins: [] } });
      const p2 = await publico.newPage();
      await p2.goto(`/imoveis/${imovelId}`, { waitUntil: "domcontentloaded" });
      await expect(p2.getByRole("heading", { level: 1 })).toHaveText(titulo, { timeout: 20_000 });
      await expect(p2.getByTestId("desconto-estadia").first()).toHaveText("6% de desconto a partir de 6 meses");
      await expect(p2.locator("main")).toContainText("Farmácia Central (exemplo do laboratório)");
      await expect(p2.locator("main")).not.toContainText("Academia Movimento");
      const html = await p2.content();
      expect(html).not.toContain("2.950");
      expect(html).not.toMatch(/valor_?[mM]inimo|limpezas_?[mM]ax/);
      await p2.screenshot({ path: `${SAIDA}/t186-7-anuncio-publicado-${largura}.png`, fullPage: false });
      await publico.close();
      await page.context().close();

      // E268-B: UM boas-vindas de dono por conta (a 1280); a 390, que já tinha o de morador, não recebe outro.
      const boasVindas = async () => (await adm().from("emails_teste").select("assunto").eq("usuario_id", donoId).eq("evento", "boas_vindas")).data ?? [];
      if (largura === 1280) {
        await expect.poll(async () => (await boasVindas()).length, { timeout: 30_000 }).toBe(1);
        expect((await boasVindas())[0].assunto).toBe("Boas-vindas: como anunciar o seu imóvel · Viva Nomads");
        const { data: perfil } = await adm().from("profiles").select("papel_ativo").eq("id", donoId).single();
        expect(perfil?.papel_ativo).toBe("proprietario");
      } else {
        await new Promise((r) => setTimeout(r, 3_000));
        expect(await boasVindas()).toHaveLength(0);
      }
    });
  }
});
