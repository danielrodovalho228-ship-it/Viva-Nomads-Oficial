import { test, expect, type Browser, type Page } from "@playwright/test";
import { spawn, type ChildProcess } from "node:child_process";
import { createWriteStream, existsSync } from "node:fs";
import sharp from "sharp";
import { PDFDocument } from "pdf-lib";
import { NO_LABORATORIO, adm, apagarContas, criarConta, criarImovelPronto, entrar, novaSenha, novoSufixo } from "../fixtures/laboratorio";
import { LINHA_DA_FRONTEIRA } from "../../../src/lib/caucao/resposta";
import { rotuloDoAcerto } from "../../../src/lib/caucao/devolucao-maquina";
import {
  BOTAO_NAO_RECEBI,
  TITULO_DO_REGISTO,
  TITULO_ENCERRADA_SEM_DEVOLUCAO,
  botaoDoRegisto,
  estadoDaLinha,
  linhaDaDevolucaoParcial,
  linhaDaLista,
  linhaDoTotalDevolvido,
  rotuloDoValorAgora,
  textoConfirmarRegisto,
  textoEncerradaSemDevolucao,
} from "../../../src/lib/caucao/devolucao-itens";

/*
  T1819 — E1261 PR 4 (ESPEC-E1261 v21, 10.1 e 10.11; lote 30; ORDEM-DUET 1443, a t1819 aprovada): a devolução no regime
  dos itens pela TELA, com a chave dos prazos ligada (chave de build: só no job @chave-build). Sucessora da t1810, que
  continua a provar o regime antigo com a chave desligada (V4, D9: sem a chave, a leitura nova não corre e a tela é a de
  hoje).
   1. o formulário do dono sem valor escrito: "Valor a devolver agora" é a parte que ninguém discute (R$ 500), a conta, a
      confirmação; registado, o dono lê a linha da devolução parcial (V8) e o formulário some (uma de cada vez);
   2. o morador lê a linha da devolução parcial (V8), a linha da fronteira acima dos botões e "Não recebi este valor"
      (V7); confirma;
   3. a lista das devoluções nas duas telas (D21): "Devolução 1 …" e o total devolvido; a disputa segue com o resto, e o
      dono já não tem formulário (o devido agora é zero com a disputa aberta);
   4. lote 39: a caução fechada no zero (o acordo de R$ 0) — o cartão "Caução encerrada sem devolução", com a forma do
      acordo, nos dois papéis, e nunca "R$ 0,00 devolvidos".
  As telas leem o dia do corte, que só o 2.º servidor tem (porta 3147); a sessão é a mesma. Simulação declarada: o
  contrato, a caução, o parecer, os itens e o envio das respostas são gravados pelo laboratório. Laboratório.
*/
const PORTA = 3147;
const BASE = `http://localhost:${PORTA}`;
const SEGREDO = `lab-t1819-${Math.random().toString(36).slice(2)}`;
const SAIDA_LOG = "tests/laboratorio/saida";
const senha = novaSenha();
const sufixo = novoSufixo();
const ids: Record<string, string> = {};
let servidor: ChildProcess | null = null;
const hojeBRT = () => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date());
const somar = (d: string, n: number) => new Date(Date.parse(d) + n * 86_400_000).toISOString().slice(0, 10);
const email = (quem: string) => `${quem}.t1819.${sufixo}@lab.vivanomads.test`;
const plano = (t: string) => t.replace(/\s+/g, " ");

const feito = (r: { error: { message: string } | null }, o: string) => {
  if (r.error) throw new Error(`${o}: ${r.error.message}`);
};
async function conta(quem: string, nome: string, role: "owner" | "tenant") {
  const id = await criarConta({ email: email(quem), nome, role }, senha);
  ids[`pessoa_${quem}`] = id;
  await adm().from("profiles").update({ is_teste: true }).eq("id", id);
  return id;
}
/**
 * Um contrato encerrado, com a caução de R$ 1.000, o parecer e dois itens: d1 (R$ 300) contestado e d2 (R$ 200) aceito. Com
 * `zero`, um item só de R$ 1.000 e a disputa fechada pelo acordo de R$ 0, com a caução já fechada (o fecho da regra do zero).
 */
async function contratoEmDisputa(chave: string, morador: string, zero = false): Promise<void> {
  const imovel = await criarImovelPronto(ids.dono, `Apto ${chave} ${sufixo}`, { ativo: true, preco: 1000 });
  const agora = new Date().toISOString();
  const [inicio, fim] = [somar(hojeBRT(), -63), somar(hojeBRT(), -12)];
  const { data: c, error } = await adm()
    .from("contratos")
    .insert({ property_id: imovel, tenant_id: morador, owner_plan: "essential", faixa: "media_estadia", prazo_total_dias: 51, aluguel_mensal: 1000, tamanho_bloco_meses: 2, comissao_percent: 0.08, comissao_valor: 160, qtd_ocupantes: 1, capacidade_snapshot: 2, status: "encerrado_sem_renovacao", garantia: "caucao", assinado_proprietario_em: agora, assinado_inquilino_em: agora })
    .select("id")
    .single();
  if (error) throw error;
  const { data: bl, error: eb } = await adm().from("contrato_blocos").insert({ contrato_id: c.id, numero_bloco: 1, inicio, fim, meses: 2, valor: 2000, caucao: 1000, status: "encerrado", aceite_proprietario_em: agora, aceite_inquilino_em: agora }).select("id").single();
  if (eb) throw eb;
  feito(await adm().from("pagamentos_bloco").insert({ bloco_id: bl!.id, contrato_id: c.id, tipo: "caucao", valor: 1000, data_pagamento: inicio, marcado_por: ids.dono, confirmado_pelo_inquilino: true, confirmado_em: agora }), "a caução recebida");
  // O regime dos itens: a marca do aviso da foto na conferência de entrada.
  feito(await adm().from("conferencias").insert({ contrato_id: c.id, tipo: "entrada", aviso_foto_em: new Date(Date.parse(inicio)).toISOString() }), "a conferência de entrada");
  const parecer = new Date(Date.now() - 10 * 86_400_000).toISOString();
  const envio = new Date(Date.now() - 8 * 86_400_000).toISOString();
  const fecho = zero ? { disputa_fim_em: agora, disputa_saida: "acordo", disputa_valor: 0, disputa_registrado_papel: "morador", devolvida_em: agora } : {};
  feito(await adm().from("caucao_prazos").insert({ contrato_id: c.id, saida_em: fim, parecer_em: parecer, aviso_parecer_em: parecer, respostas_em: envio, ...fecho }), "o parecer e o envio");
  // As fotos de entrada e de saída de cada item são obrigatórias (a regra caucao_desconto_itens_prova da 0310).
  const fotos: string[] = [];
  for (const [k, f] of (["jpeg", "png"] as const).entries()) {
    const bytes = await sharp({ create: { width: 400, height: 300, channels: 3, background: { r: 40 + k * 60, g: 110, b: 90 } } })[f]().toBuffer();
    const foto = `${ids.dono}/${Date.now() + k}-t1819-${chave}-${k}.${f === "jpeg" ? "jpg" : "png"}`;
    feito(await adm().storage.from("conferencia").upload(foto, bytes, { contentType: `image/${f}`, upsert: true }), "a foto");
    fotos.push(foto);
  }
  // O comprovante de cada item é obrigatório (a regra caucao_desconto_itens_prova da 0310), no formato da 0372.
  const comprovante = await PDFDocument.create();
  comprovante.addPage([300, 300]);
  const caminho = `${ids.dono}/${crypto.randomUUID()}.pdf`;
  feito(await adm().storage.from("conferencia").upload(caminho, Buffer.from(await comprovante.save()), { contentType: "application/pdf", upsert: true }), "o comprovante");
  const itens: (readonly [number, "contestado" | "aceito"])[] = zero ? [[1000, "contestado"]] : [[300, "contestado"], [200, "aceito"]];
  for (const [k, [valor, status]] of itens.entries()) {
    feito(
      await adm().from("caucao_desconto_itens").insert({ contrato_id: c.id, categoria: "dano", comodo: `Cômodo ${k + 1}`, descricao: "Risco na parede", valor, status, contestacao_texto: status === "contestado" ? "A parede já estava riscada na entrada." : null, contestado_em: status === "contestado" ? envio : null, foto_entrada_path: fotos[0], foto_saida_path: fotos[1], comprovante_path: caminho }),
      "o item",
    );
  }
  ids[`contrato_${chave}`] = c.id as string;
}
async function abrir(browser: Browser, quem: string, caminho: string): Promise<Page> {
  const p = await entrar(browser, email(quem), senha);
  await p.setViewportSize({ width: 1280, height: 900 });
  await p.goto(`${BASE}${caminho}`, { waitUntil: "domcontentloaded" });
  await p.waitForLoadState("networkidle", { timeout: 10_000 }).catch(() => {});
  return p;
}
const devolucaoDoDono = (p: Page, chave = "parcial") => p.locator(`[data-contrato="${ids[`contrato_${chave}`]}"]`).getByTestId("devolucao-caucao");

test.describe("T1819 — E1261: a devolução no regime dos itens pela tela @E1261 @chave-build", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório (chave de serviço e banco local).");
  test.skip(process.env.NEXT_PUBLIC_CAUCAO_PRAZOS_ATIVA !== "on", "Só no job do laboratório com as chaves de build ligadas.");
  test.describe.configure({ mode: "serial", timeout: 240_000 });

  test.beforeAll(async () => {
    test.skip(!existsSync(".next/BUILD_ID"), "Precisa do build do laboratório (next start).");
    ids.dono = await conta("dono", "Marta Dona Devolve", "owner");
    ids.morador = await conta("morador", "Igor Morador Recebe", "tenant");
    await contratoEmDisputa("parcial", ids.morador);
    const log = createWriteStream(`${SAIDA_LOG}/t1819-servidor.log`);
    servidor = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "-p", String(PORTA)], {
      env: { ...process.env, CRON_SECRET: SEGREDO, PORT: String(PORTA), CAUCAO_PRAZOS_CORTE: somar(hojeBRT(), -90) },
      stdio: ["ignore", "pipe", "pipe"],
    });
    servidor.stdout?.pipe(log);
    servidor.stderr?.pipe(log);
    await expect.poll(async () => (await fetch(`${BASE}/api/cron/caucao-prazos`).catch(() => null))?.status ?? 0, { timeout: 90_000 }).toBe(401);
  });

  test.afterAll(async () => {
    servidor?.kill("SIGTERM");
    for (const k of Object.keys(ids).filter((k) => k.startsWith("contrato_"))) {
      for (const t of ["caucao_dossies", "caucao_propostas_acordo", "caucao_disputa_arquivamentos", "caucao_desconto_itens", "caucao_prazos", "caucao_acertos", "conferencias", "pagamentos_bloco", "contrato_eventos", "contrato_blocos"]) await adm().from(t).delete().eq("contrato_id", ids[k]);
      await adm().from("avisos").delete().eq("ref_id", ids[k]);
      await adm().from("contratos").delete().eq("id", ids[k]);
    }
    const pessoas = Object.keys(ids).filter((k) => k.startsWith("pessoa_")).map((k) => ids[k]);
    await adm().from("emails_teste").delete().in("usuario_id", pessoas);
    await apagarContas(pessoas);
  });

  test("1. o formulário do dono sem valor escrito: a parte que ninguém discute, a confirmação e a linha da parcial (V8)", async ({ browser }) => {
    const p = await abrir(browser, "dono", "/dashboard/contratos");
    const card = devolucaoDoDono(p);
    await expect(card.getByTestId("devolucao-itens-abrir")).toHaveText(TITULO_DO_REGISTO, { timeout: 20_000 });
    await card.getByTestId("devolucao-itens-abrir").click();
    const form = card.getByTestId("devolucao-itens-form");
    await expect(form.getByTestId("devolucao-itens-valor")).toHaveText(rotuloDoValorAgora({ falta: 500 }));
    await expect(form.getByTestId("devolucao-itens-conta")).toContainText("A parte que ninguém discute");
    expect(await form.locator('input[inputmode="decimal"], input[type="number"]').count(), "10.11, 1: sem campo de valor").toBe(0);
    await form.getByTestId("devolucao-itens-registrar").click();
    await expect(form.getByTestId("devolucao-itens-pergunta")).toHaveText(textoConfirmarRegisto({ falta: 500, data: hojeBRT(), meio: "pix" }));
    await form.getByTestId("devolucao-itens-confirmar").click();
    await expect(card.getByTestId("devolucao-parcial"), "V8 no dono").toHaveText(linhaDaDevolucaoParcial({ aberto: 500 }), { timeout: 20_000 });
    await expect(card.getByTestId("devolucao-itens-abrir"), "uma de cada vez").toHaveCount(0);
    const { data } = await adm().from("caucao_acertos").select("status, valor_devolvido").eq("contrato_id", ids.contrato_parcial);
    expect((data ?? []).map((a) => ({ status: a.status, valor: Number(a.valor_devolvido) }))).toEqual([{ status: "aguardando_confirmacao", valor: 500 }]);
    await p.close();
  });

  test("2. o morador: a linha da parcial (V8), a linha da fronteira acima dos botões e \"Não recebi este valor\" (V7)", async ({ browser }) => {
    const m = await abrir(browser, "morador", "/dashboard/locacoes");
    const card = m.getByTestId("devolucao-caucao");
    await expect(card.getByTestId("devolucao-parcial")).toHaveText(linhaDaDevolucaoParcial({ aberto: 500 }), { timeout: 20_000 });
    await expect(card.getByTestId("devolucao-fronteira")).toHaveText(LINHA_DA_FRONTEIRA);
    await expect(card.getByRole("button", { name: BOTAO_NAO_RECEBI })).toBeVisible();
    await expect(card.getByRole("button", { name: "Não recebi / discordo" }), "o texto antigo some no regime dos itens").toHaveCount(0);
    const fronteira = await card.getByTestId("devolucao-fronteira").boundingBox();
    const botao = await card.getByRole("button", { name: BOTAO_NAO_RECEBI }).boundingBox();
    expect(fronteira!.y, "V7: a fronteira fica acima dos botões").toBeLessThan(botao!.y);
    await card.getByRole("button", { name: /Sim, recebi/ }).click();
    await expect(m.getByTestId("devolucao-itens-lista")).toBeVisible({ timeout: 20_000 });
    await m.close();
  });

  test("3. a lista das devoluções nas duas telas (D21): a disputa segue com o resto e o formulário do dono some", async ({ browser }) => {
    const estado = estadoDaLinha(rotuloDoAcerto({ status: "desconto_confirmado", via: "morador" }));
    const linha = linhaDaLista({ k: 1, valor: 500, data: hojeBRT(), meio: "pix", estado });
    const total = linhaDoTotalDevolvido({ total: 500, caucao: 1000 });
    const m = await abrir(browser, "morador", "/dashboard/locacoes");
    const lm = m.getByTestId("devolucao-itens-lista");
    await expect(lm).toContainText(linha, { timeout: 20_000 });
    await expect(lm).toContainText(total);
    await m.close();
    const p = await abrir(browser, "dono", "/dashboard/contratos");
    const card = devolucaoDoDono(p);
    await expect(card.getByTestId("devolucao-itens-lista")).toContainText(linha, { timeout: 20_000 });
    await expect(card.getByTestId("devolucao-itens-lista")).toContainText(total);
    expect(plano(await card.innerText())).toContain("A parte que ninguém discute já foi devolvida.");
    await expect(card.getByTestId("devolucao-itens-abrir"), "o devido agora é zero com a disputa aberta").toHaveCount(0);
    await expect(card.getByRole("button", { name: botaoDoRegisto({ falta: 500 }) })).toHaveCount(0);
    await p.close();
  });

  test("4. lote 39: fechada no zero pelo acordo de R$ 0, o cartão encerrado sem devolução, nos dois papéis", async ({ browser }) => {
    ids.morador2 = await conta("morador2", "Rui Morador Zero", "tenant");
    await contratoEmDisputa("zero", ids.morador2, true);
    const p = await abrir(browser, "dono", "/dashboard/contratos");
    const m = await abrir(browser, "morador2", "/dashboard/locacoes");
    for (const card of [devolucaoDoDono(p, "zero"), m.getByTestId("devolucao-caucao")]) {
      const zero = card.getByTestId("devolucao-encerrada-sem-devolucao");
      await expect(zero).toContainText(TITULO_ENCERRADA_SEM_DEVOLUCAO, { timeout: 20_000 });
      await expect(zero).toContainText(textoEncerradaSemDevolucao("acordo"));
      expect(plano(await card.innerText()), "nunca R$ 0,00 devolvidos").not.toMatch(/R\$\s?0,00 devolvidos|devolvidos R\$\s?0,00/);
      await expect(card.getByTestId("devolucao-itens-abrir")).toHaveCount(0);
    }
    await p.close();
    await m.close();
  });
});
