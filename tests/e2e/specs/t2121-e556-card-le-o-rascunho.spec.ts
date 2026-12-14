import { test, expect } from "@playwright/test";
import { NO_LABORATORIO, adm, apagarContas, criarConta, entrar, novaSenha, novoSufixo } from "../fixtures/laboratorio";
import { abrirPasso } from "../fixtures/rascunho-cadastro";
import { OBRIGATORIOS_ROTULOS, ROTULO_FALTA_INTERNET, ROTULO_FALTA_PRIVACIDADE } from "../../../src/lib/anuncio/prontidao";

/*
  T2121 — E556 @E556: Meus imóveis lê o rascunho pela mesma regra do editor.
  Regra decidida (E556; unitários e556-fatos-do-rascunho.test.ts e e556-fonte-unica.test.ts): no rascunho, as colunas
  internet_mbps, sem_cameras_interior e garantias_aceitas só são gravadas ao publicar. O card de Meus imóveis lê a
  internet, a privacidade e a garantia do draft_data (o que o editor mostra). Se o draft_data responde, vale a
  resposta, nunca a coluna vazia.
  Dois rascunhos com as MESMAS colunas vazias (internet_mbps nulo, sem câmeras = false, garantias_aceitas = []):
    - A: draft_data com 300 Mbps, "sem câmeras no interior" marcado e caução à vista → o card NÃO lista internet,
      privacidade nem garantia em "Falta para publicar";
    - B (controle): draft_data com as respostas vazias → o card lista os três (é a mesma tela, só muda o rascunho).
  390 e 1280 px.
  ASSERÇÃO ALTERADA (ORDEM-DUET-2038; E1331 no PR #4379 e E1322 no PR #4363): o cartão do rascunho diz QUANTO falta
  (`cartao-faltam`), nunca O QUE; os nomes moram no Passo 10. E a caução é a regra fixa (E1225, aplicada pela E1322 no
  PR #4363): a garantia nunca falta. A mesma
  prova no sítio novo:
    - o cartão de A conta exatamente 2 itens a menos que o de B (internet e privacidade; nem mais, nem menos);
    - no Passo 10, a conferência de B põe "internet" e "privacidade" nos itens que seguram a etapa; a de A, nenhum dos
      dois; "garantia" não segura nenhuma das duas.
*/
const senha = novaSenha();
const sufixo = novoSufixo();
const dono = { email: `dono.t2121.${sufixo}@lab.vivanomads.test`, nome: "Dora Rascunho Card", role: "owner" as const };
const ids: Record<string, string> = {};
const TITULO_A = `Rascunho T2121 respondido ${sufixo}`;
const TITULO_B = `Rascunho T2121 vazio ${sufixo}`;
const ITENS = ["internet", "privacidade"] as const;
const ROTULO = { internet: ROTULO_FALTA_INTERNET, privacidade: ROTULO_FALTA_PRIVACIDADE } as const;

async function rascunho(titulo: string, draftData: Record<string, unknown>): Promise<string> {
  const { data, error } = await adm()
    .from("properties")
    .insert({
      owner_id: ids.dono, title: titulo, description: "Rascunho do laboratório para conferir a leitura do draft_data em Meus imóveis.",
      property_type: "Apartamento", address: "Centro", city: "Uberlândia", state: "MG", bedrooms: 1, bathrooms: 1, area_m2: 40, max_guests: 2,
      min_period_days: 30, max_period_days: 180, monthly_price: 3000, status: "draft",
      internet_mbps: null, sem_cameras_interior: false, garantias_aceitas: [],
      draft_data: draftData,
    })
    .select("id")
    .single();
  if (error) throw error;
  return data.id as string;
}

test.describe("T2121 — E556: o card de Meus imóveis lê internet, privacidade e garantia do rascunho @E556 @chave-build", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório (precisa de sessão e da chave de serviço).");
  // ORDEM-2159 (A): 120 s → 240 s — o orçamento da espera (até 90 s) mais as duas aberturas do Passo 10 (30 s cada).
  test.describe.configure({ mode: "serial", timeout: 240_000 });

  test.beforeAll(async () => {
    ids.dono = await criarConta(dono, senha);
    await adm().from("profiles").update({ preferred_mode: "owner", papel_ativo: "proprietario" }).eq("id", ids.dono);
    ids.a = await rascunho(TITULO_A, {
      internetMbps: "300",
      privacidade: { semCamerasInterior: true },
      garantias: { caucao_avista: true, caucao_parcelada: false, seguro_fianca: false },
    });
    ids.b = await rascunho(TITULO_B, {
      internetMbps: "",
      privacidade: { semCamerasInterior: false },
      garantias: { caucao_avista: false, caucao_parcelada: false, seguro_fianca: false },
    });
  });

  test.afterAll(async () => {
    for (const k of ["a", "b"]) if (ids[k]) await adm().from("properties").delete().eq("id", ids[k]);
    await apagarContas([ids.dono]);
  });

  for (const largura of [390, 1280] as const) {
    test(`${largura} px — o respondido conta 2 a menos; o Passo 10 diz quais (internet e privacidade), garantia nunca`, async ({ browser }) => {
      const p = await entrar(browser, dono.email, senha);
      await p.setViewportSize({ width: largura, height: largura === 390 ? 844 : 900 });

      const cardA = p.getByTestId("meu-anuncio").filter({ hasText: TITULO_A });
      const cardB = p.getByTestId("meu-anuncio").filter({ hasText: TITULO_B });
      // ORDEM-2159 (A): a espera é pela condição real. Meus imóveis é desenhado no servidor; a prontidão de cada rascunho
      // vem da leitura do draft_data (property_private_details, repetida uma vez). Se as duas leituras falham (carga), o
      // produto tira ESSE rascunho do mapa (E556: nunca um número de outra fonte) e o card sai sem `prontidao` — nessa
      // página ela nunca aparece, por mais que se espere. A condição real é, então, "uma página cuja leitura dos dois
      // rascunhos chegou": cada volta é um pedido novo ao servidor (uma leitura nova), e a volta só vale quando os DOIS
      // cards estão na página. As asserções da contagem e do Passo 10 não mudam e correm sobre essa página.
      // Orçamento honesto para a corrida completa (fatias sob carga): 90 s de voltas, cada uma com 20 s para a página.
      let voltas = 0;
      await expect(async () => {
        voltas += 1;
        await p.goto("/dashboard/imoveis", { waitUntil: "domcontentloaded" });
        await expect(cardA, "o card do rascunho A está em Meus imóveis").toBeVisible({ timeout: 20_000 });
        await expect(cardB, "o card do rascunho B está em Meus imóveis").toBeVisible({ timeout: 20_000 });
        // A página já chegou inteira (os dois cards estão nela): a prontidão está ou não está — sem espera aqui.
        await expect(cardA.getByTestId("prontidao"), "o card do rascunho A mostra a prontidão").toBeVisible({ timeout: 1_000 });
        await expect(cardB.getByTestId("prontidao"), "o card do rascunho B mostra a prontidão").toBeVisible({ timeout: 1_000 });
      }, "Meus imóveis leu o rascunho de A e de B (prontidão nos dois cards) dentro do orçamento").toPass({ timeout: 90_000, intervals: [1_000, 2_000, 5_000] });
      test.info().annotations.push({ type: "t2121-voltas", description: `${largura} px: ${voltas} pedido(s) a Meus imóveis até a leitura dos dois rascunhos chegar` });
      // Asserção alterada (E1425, telas 6 e 7, decisão do Gerente de 13/12/2026): o cartão nomeia o passo que falta e já não
      // conta itens. A prova de que o cartão lê o draft_data passa à percentagem, da mesma função (pendenciasParaPublicar):
      // A, com internet e privacidade respondidas no rascunho, está mais perto de publicar do que B. Os itens exatos
      // (os dois, nem mais nem menos) continuam provados no Passo 10, em baixo.
      const pct = async (card: typeof cardA) => {
        const txt = ((await card.getByTestId("cartao-pct").textContent()) ?? "").trim();
        const m = /^(\d+)%$/.exec(txt);
        expect(m, `percentagem legível: "${txt}"`).not.toBeNull();
        return Number(m![1]);
      };
      const a = await pct(cardA);
      const b = await pct(cardB);
      // As colunas são iguais; só o draft_data muda. A resposta do rascunho tira internet e privacidade.
      expect(a, `A=${a}% B=${b}%: o rascunho respondido está mais perto de publicar`).toBeGreaterThan(b);
      await p.context().close();

      // O QUE falta, no Passo 10 (onde os nomes moram): controle B com os dois, A sem nenhum; garantia em nenhum.
      // MUDANÇA DECLARADA (E1328, etapa D — Passo 10, decisão do coordenador de 06/12): a lista do que falta
      // (v2-revisao-falta) diz cada item pelo rótulo da prontidão, agrupado pelo passo — sem a conferência por etapa
      // (lista-conferencia, data-itens). Lêem-se os rótulos.
      const itensDoPasso10 = async (id: string) => {
        const q = await abrirPasso(browser, { email: dono.email, senha }, id, "revisao", largura);
        const falta = q.getByTestId("v2-revisao-falta");
        await expect(falta).toBeVisible({ timeout: 30_000 });
        const textos = (await falta.locator("li li").allInnerTexts()).join("\n");
        await q.context().close();
        return textos;
      };
      const itensB = await itensDoPasso10(ids.b);
      const itensA = await itensDoPasso10(ids.a);
      for (const item of ITENS) expect(itensB, `controle: ${item} segura o rascunho vazio`).toContain(ROTULO[item]);
      for (const item of ITENS) expect(itensA, `${item} não pode faltar no rascunho respondido`).not.toContain(ROTULO[item]);
      expect(itensA + itensB, "a caução é a regra fixa (E1225; E1322 no PR #4363): a garantia nunca falta").not.toContain(OBRIGATORIOS_ROTULOS[7]);
    });
  }
});
