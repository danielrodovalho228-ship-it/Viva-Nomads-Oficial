import { test, expect, type Browser, type Page } from "@playwright/test";
import { spawn, type ChildProcess } from "node:child_process";
import { createWriteStream, existsSync, readFileSync } from "node:fs";
import sharp from "sharp";
import { PDFDocument } from "pdf-lib";
import { NO_LABORATORIO, adm, apagarContas, criarConta, criarImovelPronto, entrar, novaSenha, novoSufixo } from "../fixtures/laboratorio";
import { TEXTO_VIVA_NAO_DECIDE } from "../../../src/lib/caucao/prazos";
import { textoDoPdf } from "../../../src/lib/fiscal/pdf-texto";
import {
  BOTOES_DA_DISPUTA,
  TEXTO_ACORDO_ACEITO,
  TEXTO_PROPOSTA_RECUSADA,
  TEXTO_RESULTADO_REGISTRADO,
  TITULO_ENCERRADA_POR_ACORDO,
  msgAbaixoDoPiso,
  textoConfirmarAceite,
  textoConfirmarProposta,
  textoConfirmarRecusa,
  textoPropostaEnviada,
  textoPropostaRecebida,
  tituloEncerradaPeloResultado,
} from "../../../src/lib/caucao/disputa";

/*
  T1818 — E1261 PR 3 (ESPEC-E1261 v21, 6 e 10.5; lote 28, textos 1 a 7; PRONTIDAO-E1261-PR3-v7, 5.1): a disputa pela TELA, com
  a chave dos prazos ligada (chave de build: só no job @chave-build).
   1. o dono propõe (o piso recusado; a confirmação; o feito); o morador recebe e recusa propondo outro valor, num só passo;
      o dono aceita — a disputa fecha por acordo, e o botão de retirar um desconto some (F27); nenhuma frase de mérito (F8);
   2. o morador regista o resultado do Juizado com o documento em PDF; o dono vê o fim pelo resultado e o documento (F28);
   3. o dossiê baixado pela tela (F33): as fotos JPEG e PNG de cada item lado a lado, com "Entrada" e "Saída".
  As telas leem o dia do corte, que só o 2.º servidor tem (porta 3146); a sessão é a mesma. Simulação declarada: os
  contratos, a caução, o parecer, os itens, as respostas e as fotos são gravados pelo laboratório. Laboratório.
*/
const PORTA = 3146;
const BASE = `http://localhost:${PORTA}`;
const SEGREDO = `lab-t1818-${Math.random().toString(36).slice(2)}`;
const SAIDA_LOG = "tests/laboratorio/saida";
const senha = novaSenha();
const sufixo = novoSufixo();
const ids: Record<string, string> = {};
let servidor: ChildProcess | null = null;
const hojeBRT = () => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date());
const somar = (d: string, n: number) => new Date(Date.parse(d) + n * 86_400_000).toISOString().slice(0, 10);
const email = (quem: string) => `${quem}.t1818.${sufixo}@lab.vivanomads.test`;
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
/** Um contrato encerrado, com a caução de R$ 1.000, o parecer e dois itens: d1 (R$ 300) contestado e d2 (R$ 200) aceito. */
async function contratoEmDisputa(chave: string, morador: string): Promise<void> {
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
  feito(await adm().from("caucao_prazos").insert({ contrato_id: c.id, saida_em: fim, parecer_em: parecer, aviso_parecer_em: parecer, respostas_em: envio }), "o parecer e o envio");
  const fotos: string[] = [];
  for (const [k, f] of (["jpeg", "png"] as const).entries()) {
    const bytes = await sharp({ create: { width: 800, height: 600, channels: 3, background: { r: 30 + k * 60, g: 110, b: 90 } } })[f]().toBuffer();
    const caminho = `${ids.dono}/${Date.now() + k}-t1818-${chave}-${k}.${f === "jpeg" ? "jpg" : "png"}`;
    feito(await adm().storage.from("conferencia").upload(caminho, bytes, { contentType: `image/${f}`, upsert: true }), "a foto");
    fotos.push(caminho);
  }
  ids[`fotos_${chave}`] = fotos.join(",");
  // O comprovante de cada item é obrigatório (a regra caucao_desconto_itens_prova da 0310), no formato da 0372.
  const comprovante = await PDFDocument.create();
  comprovante.addPage([300, 300]);
  const caminhoDoComprovante = `${ids.dono}/${crypto.randomUUID()}.pdf`;
  feito(await adm().storage.from("conferencia").upload(caminhoDoComprovante, Buffer.from(await comprovante.save()), { contentType: "application/pdf", upsert: true }), "o comprovante");
  for (const [k, [valor, status]] of ([[300, "contestado"], [200, "aceito"]] as const).entries()) {
    feito(
      await adm().from("caucao_desconto_itens").insert({ contrato_id: c.id, categoria: "dano", comodo: `Cômodo ${k + 1}`, descricao: "Risco na parede", valor, status, contestacao_texto: status === "contestado" ? "A parede já estava riscada na entrada." : null, contestado_em: status === "contestado" ? envio : null, foto_entrada_path: fotos[0], foto_saida_path: fotos[1], comprovante_path: caminhoDoComprovante }),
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
const cartaoDoDono = (p: Page, chave: string) => p.locator(`[data-contrato="${ids[`contrato_${chave}`]}"]`);

test.describe("T1818 — E1261: a disputa pela tela @E1261 @chave-build", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório (chave de serviço e banco local).");
  test.skip(process.env.NEXT_PUBLIC_CAUCAO_PRAZOS_ATIVA !== "on", "Só no job do laboratório com as chaves de build ligadas.");
  test.describe.configure({ mode: "serial", timeout: 240_000 });

  test.beforeAll(async () => {
    test.skip(!existsSync(".next/BUILD_ID"), "Precisa do build do laboratório (next start).");
    ids.dono = await conta("dono", "Teresa Dona Disputa", "owner");
    ids.morador = await conta("morador", "Bruno Morador Disputa", "tenant");
    ids.morador2 = await conta("morador2", "Carla Moradora Resultado", "tenant");
    await contratoEmDisputa("acordo", ids.morador);
    await contratoEmDisputa("resultado", ids.morador2);
    const log = createWriteStream(`${SAIDA_LOG}/t1818-servidor.log`);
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

  test("1. propor, recusar com outro valor, aceitar: a disputa fecha por acordo e o botão de retirar some", async ({ browser }) => {
    const p = await abrir(browser, "dono", "/dashboard/contratos");
    const cartao = cartaoDoDono(p, "acordo").getByTestId("disputa-caucao");
    await expect(cartao).toBeVisible({ timeout: 20_000 });
    await expect(cartao).toContainText(TEXTO_VIVA_NAO_DECIDE);
    await expect(cartao.getByTestId("disputa-dossie")).toHaveText(BOTOES_DA_DISPUTA[0]);
    await expect(cartao.getByTestId("disputa-propor")).toHaveText(BOTOES_DA_DISPUTA[1]);
    await expect(cartao.getByTestId("disputa-resultado")).toHaveText(BOTOES_DA_DISPUTA[2]);
    await cartao.getByTestId("disputa-propor").click();
    await cartao.getByTestId("disputa-valor").fill("400");
    await cartao.getByTestId("disputa-enviar").click();
    await expect(cartao).toContainText(textoConfirmarProposta({ valor: 400 }));
    await cartao.getByTestId("disputa-confirmar").click();
    await expect(cartao, "F19: abaixo do piso (R$ 500)").toContainText(msgAbaixoDoPiso({ piso: 500 }), { timeout: 20_000 });
    await cartao.getByTestId("disputa-voltar").click().catch(() => {});
    await cartao.getByTestId("disputa-valor").fill("850");
    await cartao.getByTestId("disputa-enviar").click();
    await cartao.getByTestId("disputa-confirmar").click();
    await expect(cartao.getByTestId("disputa-feito")).toHaveText(textoPropostaEnviada({ para: "morador" }), { timeout: 20_000 });
    await p.close();

    const m = await abrir(browser, "morador", "/dashboard/locacoes");
    const cm = m.getByTestId("disputa-caucao");
    await expect(cm.getByTestId("disputa-proposta")).toContainText(textoPropostaRecebida({ de: "dono", valor: 850, data: new Date().toISOString() }), { timeout: 20_000 });
    await cm.getByTestId("disputa-recusar").click();
    await cm.getByTestId("disputa-valor").fill("600");
    await cm.getByTestId("disputa-enviar").click();
    await expect(cm).toContainText(textoConfirmarRecusa({ valor: 850 }));
    await cm.getByTestId("disputa-confirmar").click();
    await expect(cm.getByTestId("disputa-feito")).toHaveText(TEXTO_PROPOSTA_RECUSADA, { timeout: 20_000 });
    await m.close();

    const d = await abrir(browser, "dono", "/dashboard/contratos");
    const cd = cartaoDoDono(d, "acordo").getByTestId("disputa-caucao");
    await cd.getByTestId("disputa-aceitar").click();
    await expect(cd).toContainText(textoConfirmarAceite({ valor: 600 }));
    await cd.getByTestId("disputa-confirmar").click();
    await expect(cd.getByTestId("disputa-feito")).toHaveText(TEXTO_ACORDO_ACEITO, { timeout: 20_000 });
    await d.reload({ waitUntil: "domcontentloaded" });
    const fim = cartaoDoDono(d, "acordo");
    await expect(fim.getByTestId("disputa-encerrada")).toContainText(TITULO_ENCERRADA_POR_ACORDO, { timeout: 20_000 });
    await expect(fim.getByTestId("desconto-retirar"), "F27: o botão de retirar some").toHaveCount(0);
    expect(plano(await fim.innerText()), "F8").not.toMatch(/a Viva decidiu|decisão da Viva/i);
    const { data } = await adm().from("caucao_prazos").select("disputa_saida, disputa_valor").eq("contrato_id", ids.contrato_acordo).single();
    expect({ saida: data?.disputa_saida, valor: Number(data?.disputa_valor) }).toEqual({ saida: "acordo", valor: 600 });
    await d.close();
  });

  test("2. o resultado do Juizado com o documento: o dono vê o fim pelo resultado e o documento (F28)", async ({ browser }) => {
    const m = await abrir(browser, "morador2", "/dashboard/locacoes");
    const cm = m.getByTestId("disputa-caucao");
    await expect(cm).toBeVisible({ timeout: 20_000 });
    await cm.getByTestId("disputa-resultado").click();
    await cm.getByTestId("disputa-saida-juizado").check();
    await cm.getByTestId("disputa-valor").fill("800");
    const pdf = await PDFDocument.create();
    pdf.addPage([300, 300]);
    await cm.getByTestId("disputa-arquivo").setInputFiles({ name: "decisao.pdf", mimeType: "application/pdf", buffer: Buffer.from(await pdf.save()) });
    await cm.getByTestId("disputa-enviar").click();
    await cm.getByTestId("disputa-confirmar").click();
    await expect(cm.getByTestId("disputa-feito")).toHaveText(TEXTO_RESULTADO_REGISTRADO, { timeout: 20_000 });
    await m.close();
    const d = await abrir(browser, "dono", "/dashboard/contratos");
    const fim = cartaoDoDono(d, "resultado").getByTestId("disputa-encerrada");
    await expect(fim).toContainText(tituloEncerradaPeloResultado({ saida: "juizado" }), { timeout: 20_000 });
    const href = await fim.getByTestId("disputa-documento").getAttribute("href");
    expect(href, "o link protegido do documento").toBeTruthy();
    const r = await d.request.get(`${BASE}${href}`);
    expect(r.status(), "o dono lê o documento que o morador registou").toBe(200);
    await d.close();
  });

  test("3. o dossiê baixado pela tela (F33): as fotos de cada item lado a lado, com Entrada e Saída", async ({ browser }) => {
    const d = await abrir(browser, "dono", "/dashboard/contratos");
    const cartao = cartaoDoDono(d, "acordo").getByTestId("disputa-caucao");
    const [baixado] = await Promise.all([d.waitForEvent("download", { timeout: 60_000 }), cartao.getByTestId("disputa-dossie").click()]);
    const bytes = new Uint8Array(readFileSync((await baixado.path())!));
    const texto = plano(await textoDoPdf(bytes));
    expect(texto).toContain("Dossiê da caução: contrato");
    expect((texto.match(/Entrada/g) ?? []).length, "a legenda Entrada em cada item").toBeGreaterThanOrEqual(2);
    expect((texto.match(/Saída/g) ?? []).length).toBeGreaterThanOrEqual(2);
    expect(texto, "F35: só os nomes").not.toContain("@");
    expect(Buffer.from(bytes).toString("latin1").match(/\/Subtype \/Image/g)?.length ?? 0, "as fotos JPEG e PNG embutidas").toBeGreaterThanOrEqual(2);
    const { data } = await adm().from("caucao_dossies").select("versao, numero").eq("contrato_id", ids.contrato_acordo);
    expect(data?.length).toBe(1);
    expect(String(data?.[0].numero)).toMatch(/^DOS-\d{4}-\d{6}$/);
    await d.close();
  });
});
