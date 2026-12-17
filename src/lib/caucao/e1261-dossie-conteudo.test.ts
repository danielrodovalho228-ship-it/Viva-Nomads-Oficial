/*
  E1261 PR 3 — o conteúdo do dossiê (ESPEC-E1261 v21, 10.5; lote 28, textos 7 e 8; lote 25: o item retirado; F9, F34, F35).
  PURO: os factos lidos do banco entram; o conteúdo do PDF (com as secções de imagens) sai. Os eventos da linha do tempo são os
  dezoito do texto 8, em ordem de hora; a marca da versão nasce deles.
  Roda: node --test src/lib/caucao/e1261-dossie-conteudo.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { brl } from "./devolucao-maquina.ts";
import { TEXTO_VIVA_NAO_DECIDE } from "./prazos.ts";
import { gerarPdf } from "../fiscal/pdf.ts";
import { textoDoPdf } from "../fiscal/pdf-texto.ts";

const D = (await import("./dossie.ts")) as unknown as Record<string, unknown>;
type C = { titulo: string; subtitulo: string; quadro: [string, string][]; corpo: string[]; secoes?: { titulo?: string; tituloRiscado?: boolean; linhas?: string[]; linhasDepois?: string[]; fotos?: unknown[]; comprovante?: { referencia: string } | null }[]; rodape: string[] };
const conteudo = (f: unknown) => (D.conteudoDoDossie as (f: unknown) => C)(f);
const eventos = (f: unknown) => (D.eventosDaLinhaDoTempo as (f: unknown) => { em: string; texto: string }[])(f);
const IMG = { tipo: "formato" } as const;
const item = (k: number, extra: Record<string, unknown> = {}) => ({ k, tipo: "Dano", comodo: "Sala", valor: 300, status: "aceito", statusAntes: null, retiradoEm: null, motivo: null, fotoEntrada: IMG, fotoSaida: IMG, comprovante: null, ...extra });
const FATOS = {
  contratoRef: "VN-CT-11281A61",
  geradoEm: "2026-12-10T18:05:00.000Z",
  proprietario: "Ana Locadora",
  morador: "Bruno Morador",
  imovel: "Rua X, 1, Centro, Uberlândia/MG",
  entrada: "2026-09-01",
  saida: "2026-11-15",
  caucao: 1000,
  devolvido: 0,
  contestarAte: "2026-11-20T12:00:00.000Z",
  janelaTerminou: true,
  itens: [
    item(1, { status: "contestado", motivo: "Já estava rasgado." }),
    item(2, { valor: 200, status: "aceito" }),
    item(3, { valor: 150, status: "proposto" }),
    item(4, { valor: 250, status: "retirado", statusAntes: "aceito", retiradoEm: "2026-11-18T15:00:00.000Z" }),
  ],
  eventos: [{ em: "2026-11-15T15:00:00.000Z", texto: "Saída do imóvel" }],
};

test("o título, o subtítulo, as partes e a estadia, só com os nomes (F35)", () => {
  assert.equal(typeof D.conteudoDoDossie, "function", "conteudoDoDossie existe");
  const c = conteudo(FATOS);
  assert.equal(c.titulo, "Dossiê da caução: contrato VN-CT-11281A61");
  assert.equal(c.subtitulo, "Gerado em 10/12/2026 às 15:05 a partir dos registros da Viva Nomads");
  const q = Object.fromEntries(c.quadro);
  assert.equal(q["Proprietário"], "Ana Locadora");
  assert.equal(q["Morador"], "Bruno Morador");
  assert.equal(q["Imóvel"], "Rua X, 1, Centro, Uberlândia/MG");
  assert.equal(q["Entrada"], "01/09/2026");
  assert.equal(q["Saída"], "15/11/2026");
});

test("o resumo do coordenador: o retirado fora das somas (F34); o sem resposta, com a janela fechada, conta como aceito", () => {
  const c = conteudo(FATOS);
  // Contam: 300 contestado + 200 aceito + 150 sem resposta (vale como aceito) = 650; o retirado (250) fica fora.
  const resumo = `Caução: ${brl(1000)} · Pedido em descontos: ${brl(650)} · Aceito: ${brl(350)} · Contestado: ${brl(300)} · Parte que ninguém discute: ${brl(350)} · Devolvido até agora: ${brl(0)}`;
  assert.ok(c.corpo.includes(resumo) || (c.secoes ?? []).some((s) => (s.linhas ?? []).includes(resumo)), resumo);
});

test("os itens: o título, as fotos de entrada e saída, a resposta, o motivo; o retirado riscado, com a linha da data (F9, F34)", () => {
  const s = (conteudo(FATOS).secoes ?? []).filter((x) => x.titulo?.startsWith("Item "));
  assert.equal(s.length, 4);
  assert.equal(s[0].titulo, `Item 1: Dano, Sala, ${brl(300)}`);
  assert.deepEqual((s[0].fotos as { legenda: string }[]).map((f) => f.legenda), ["Entrada", "Saída"]);
  assert.ok(s[0].linhasDepois?.includes("Resposta do morador: Contestado"));
  assert.ok(s[0].linhasDepois?.includes("Motivo do morador: Já estava rasgado."));
  assert.ok(s[1].linhasDepois?.includes("Resposta do morador: Aceito"));
  assert.ok(s[2].linhasDepois?.includes("Resposta do morador: Sem resposta até 20/11/2026 09:00: vale como aceito"), JSON.stringify(s[2].linhasDepois));
  assert.equal(s[3].tituloRiscado, true, "o valor riscado");
  assert.ok(s[3].linhas?.includes("Retirado pelo proprietário em 18/11/2026"), JSON.stringify(s[3].linhas));
  assert.ok(s[3].linhasDepois?.includes("Resposta do morador: Aceito"), "a resposta que tinha antes de ser retirado");
  assert.ok(!s[0].tituloRiscado);
});

test("a linha do tempo, o texto da Viva e o rodapé do coordenador", () => {
  const c = conteudo(FATOS);
  const todas = [...c.corpo, ...(c.secoes ?? []).flatMap((s) => [...(s.linhas ?? []), ...(s.linhasDepois ?? [])])];
  assert.ok(todas.includes("15/11/2026 às 12:00: Saída do imóvel"), "{data e hora}: {evento}");
  assert.ok(todas.includes(TEXTO_VIVA_NAO_DECIDE));
  assert.deepEqual(c.rodape.slice(-1), ["As fotos, os valores e os comprovantes estão como as partes os enviaram. A Viva Nomads não avalia o mérito dos descontos."]);
});

test("o PDF gera-se de verdade, com o item riscado e as linhas no texto", async () => {
  const pdf = (await textoDoPdf(await gerarPdf(conteudo(FATOS) as never))).replace(/\s+/g, " ");
  assert.ok(pdf.includes("Dossiê da caução: contrato VN-CT-11281A61"));
  assert.ok(pdf.includes("Retirado pelo proprietário em 18/11/2026"));
  assert.ok(pdf.includes("Foto num formato que o PDF não abre"), "as fotos de prova (formato) caem na linha");
});

test("os dezoito eventos do texto 8, em ordem de hora", () => {
  assert.equal(typeof D.eventosDaLinhaDoTempo, "function", "eventosDaLinhaDoTempo existe");
  const e = eventos({
    saida: "2026-11-15",
    conferenciaSaidaFechadaEm: "2026-11-16T12:00:00.000Z",
    parecer: { em: "2026-11-17T12:00:00.000Z", n: 3, soma: 650 },
    liberacaoSilencio: null,
    retiradas: [{ em: "2026-11-18T15:00:00.000Z", tipo: "Dano", comodo: "Cozinha", valor: 250 }],
    todosRetiradosEm: null,
    respostas: { em: "2026-11-19T12:00:00.000Z", aceitos: 1, contestados: 1 },
    fimDoPrazoSemRespostaEm: null,
    devolucoes: [{ registradaEm: "2026-11-25T12:00:00.000Z", valor: 350, data: "2026-11-24", meio: "pix", confirmadaEm: "2026-11-26T12:00:00.000Z", via: "morador" }],
    propostas: [
      { em: "2026-12-01T12:00:00.000Z", papel: "dono", valor: 850, status: "recusada", respondidaEm: "2026-12-02T12:00:00.000Z" },
      { em: "2026-12-02T12:00:00.000Z", papel: "morador", valor: 700, status: "aceita", respondidaEm: "2026-12-03T12:00:00.000Z" },
    ],
    resultado: null,
    avisosDeArquivamento: [],
    arquivamentos: [],
  });
  assert.deepEqual(e.map((x) => x.texto), [
    "Saída do imóvel",
    // ASSERÇÃO ALTERADA (vistoria em tudo, decisão do Daniel de 13/12): o evento diz Vistoria da saída fechada.
    "Vistoria da saída fechada",
    `Parecer dado com 3 descontos, somando ${brl(650)}`, // ASSERÇÃO ALTERADA (auditoria pública 03, 16/12/2026): sem marcador "(s)", plural a sério.
    `Desconto retirado pelo proprietário: Dano, Cozinha, ${brl(250)}`,
    "Respostas do morador: 1 aceito, 1 contestado", // ASSERÇÃO ALTERADA (auditoria pública 03, 16/12/2026): sem marcador "(s)", plural a sério.
    `Devolução registrada pelo proprietário: ${brl(350)}, em 24/11/2026, por Pix`,
    "Devolução confirmada pelo morador",
    `Proposta de acordo do proprietário: ${brl(850)}`,
    "Proposta recusada pelo morador",
    `Proposta de acordo do morador: ${brl(700)}`,
    `Acordo aceito pelo proprietário: ${brl(700)}`,
  ]);
  const outros = eventos({
    saida: "2026-11-15", conferenciaSaidaFechadaEm: null, parecer: { em: "2026-11-17T12:00:00.000Z", n: 0, soma: 0 }, liberacaoSilencio: null, retiradas: [], todosRetiradosEm: null, respostas: null,
    fimDoPrazoSemRespostaEm: "2026-11-22T12:00:00.000Z",
    devolucoes: [{ registradaEm: "2026-11-25T12:00:00.000Z", valor: 1000, data: "2026-11-24", meio: "transferencia", confirmadaEm: "2026-12-01T12:00:00.000Z", via: "falta_de_resposta" }],
    propostas: [], resultado: { em: "2027-01-10T12:00:00.000Z", saida: "juizado", papel: "morador", valor: 800 },
    avisosDeArquivamento: ["2027-02-05T12:00:00.000Z"], arquivamentos: [{ em: "2027-02-12T12:00:00.000Z", retomadaEm: "2027-03-01T12:00:00.000Z", retomadaPapel: "dono" }],
  }).map((x) => x.texto);
  assert.ok(outros.includes("Parecer dado sem desconto"));
  assert.ok(outros.includes("Fim do prazo de resposta: os itens sem resposta valem como aceitos"));
  assert.ok(outros.includes("Devolução confirmada por falta de resposta"));
  assert.ok(outros.includes(`Resultado do Juizado Especial registrado pelo morador: ${brl(800)}`));
  assert.ok(outros.includes("Aviso de arquivamento enviado"));
  assert.ok(outros.includes("Disputa arquivada: 90 dias sem movimento"));
  assert.ok(outros.includes("Disputa retomada pelo proprietário"));
  const silencio = eventos({ saida: "2026-11-15", conferenciaSaidaFechadaEm: null, parecer: null, liberacaoSilencio: { em: "2026-11-23T03:00:00.000Z", parecerAte: "2026-11-22" }, retiradas: [], todosRetiradosEm: "2026-11-30T12:00:00.000Z", respostas: null, fimDoPrazoSemRespostaEm: null, devolucoes: [{ registradaEm: "2026-12-01T12:00:00.000Z", valor: 1000, data: "2026-12-01", meio: "dinheiro", confirmadaEm: "2026-12-05T12:00:00.000Z", via: "central" }], propostas: [], resultado: null, avisosDeArquivamento: [], arquivamentos: [] }).map((x) => x.texto);
  assert.ok(silencio.includes("Caução liberada por inteiro: sem parecer até 22/11/2026"));
  assert.ok(silencio.includes("Todos os descontos retirados: caução liberada por inteiro"));
  assert.ok(silencio.includes("Devolução confirmada pela equipe da Viva"));
});

test("o título do item retirado sai riscado no PDF: uma linha a mais no desenho da página (F34)", async () => {
  const { PDFDocument, PDFRawStream, PDFArray, PDFRef, decodePDFRawStream } = await import("pdf-lib");
  const linhas = async (bytes: Uint8Array) => {
    const d = await PDFDocument.load(bytes);
    let t = "";
    for (const pg of d.getPages()) {
      const c = pg.node.Contents();
      for (const o of c instanceof PDFArray ? c.asArray() : [c]) {
        const s = o instanceof PDFRef ? d.context.lookup(o) : o;
        if (s instanceof PDFRawStream) t += Buffer.from(decodePDFRawStream(s).decode()).toString("latin1");
      }
    }
    return (t.match(/\bl\b/g) ?? []).length;
  };
  const base = { titulo: "T", subtitulo: "s", quadro: [], corpo: [], rodape: [] };
  const riscado = await gerarPdf({ ...base, secoes: [{ titulo: "Item 4: Dano, Sala, R$ 250,00", tituloRiscado: true }] } as never);
  const normal = await gerarPdf({ ...base, secoes: [{ titulo: "Item 4: Dano, Sala, R$ 250,00" }] } as never);
  assert.equal((await linhas(riscado)) - (await linhas(normal)), 1);
});
