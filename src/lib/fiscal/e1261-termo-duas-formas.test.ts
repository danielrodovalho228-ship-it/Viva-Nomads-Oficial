/*
  E1261 PR 3 — o termo de devolução no regime dos itens, nas duas formas e na terceira (ESPEC-E1261 v21, 5.2 e 10.11;
  lotes 30 e 31; PRONTIDAO-E1261-PR3-v7, 3.10). Os textos são do coordenador, copiados dos ficheiros dos lotes.
  - parcial: o já devolvido antes, o devolvido agora, o total e o "Em aberto"; fecha com "continua em aberto"; sem "Descontos".
  - final: o único que escreve "Descontos", com a origem; fecha como hoje.
  - final sem devolução nova (D22): "Total devolvido … em {n} devolução(ões)", "Encerrada em", a linha "Encerramento".
  - o regime antigo (sem os dados dos itens) fica com o termo de hoje (D13).
  Roda: node --test src/lib/fiscal/e1261-termo-duas-formas.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { gerarPdf } from "./pdf.ts";
import { textoDoPdf } from "./pdf-texto.ts";
import * as D from "./documento.ts";
import { conteudoDocumento, type DadosDocumento } from "./documento.ts";

const M = D as unknown as Record<string, unknown>;
const base = (x: Partial<DadosDocumento> & Record<string, unknown> = {}): DadosDocumento =>
  ({
    tipo: "termo_devolucao_caucao",
    numero: "VN-TD-2026-000001",
    emitidoEm: "2026-12-10T15:00:00.000Z",
    locador: { nome: "Ana Locadora", doc: null },
    locatario: { nome: "Bruno Locatário", doc: null },
    imovelEndereco: "Rua X, 1, Centro, Uberlândia/MG",
    contratoRef: "VN-CT-2026-000042",
    periodoInicio: null,
    periodoFim: null,
    valor: 700,
    encargos: [],
    dataPagamento: "2026-12-08",
    forma: "pix",
    caucaoTotal: 1000,
    confirmadoEm: "2026-12-09T12:00:00.000Z",
    confirmacao: "pelo morador, em 09/12/2026",
    conferirUrl: "https://vivanomads.com.br/conferir",
    ...x,
  }) as DadosDocumento;
const texto = (d: DadosDocumento) => {
  const c = conteudoDocumento(d);
  return [...c.quadro.map(([k, v]) => `${k}: ${v}`), ...c.corpo].join("\n");
};

test("a forma do termo: final só quando o valor devido está fixado e o total devolvido o atinge; com a disputa aberta, parcial", () => {
  const f = M.formaDoTermoDosItens as (p: { valorDevido: number | null; totalDevolvido: number }) => string;
  assert.equal(typeof f, "function", "formaDoTermoDosItens existe");
  assert.equal(f({ valorDevido: null, totalDevolvido: 700 }), "parcial", "disputa aberta: nunca final");
  assert.equal(f({ valorDevido: null, totalDevolvido: 1000 }), "parcial", "nem com a caução inteira devolvida, sem valor fixado");
  assert.equal(f({ valorDevido: 1000, totalDevolvido: 700 }), "parcial");
  assert.equal(f({ valorDevido: 700, totalDevolvido: 700 }), "final", "na fronteira exata: final");
  assert.equal(f({ valorDevido: 700, totalDevolvido: 699.99 }), "parcial", "um centavo a menos: parcial");
});

test("o Em aberto muda de sentido (leitura 38): com a disputa aberta, caução menos o total; com o valor fixado, o que falta", () => {
  const a = M.emAbertoDoTermo as (p: { caucao: number; valorDevido: number | null; totalDevolvido: number }) => { valor: number; ajuda: string };
  assert.equal(typeof a, "function", "emAbertoDoTermo existe");
  assert.deepEqual(a({ caucao: 1000, valorDevido: null, totalDevolvido: 700 }), { valor: 300, ajuda: "a definir pela disputa" });
  assert.deepEqual(a({ caucao: 1000, valorDevido: 900, totalDevolvido: 700 }), { valor: 200, ajuda: "a devolver" });
});

test("D12, primeira confirmação: R$ 700 de R$ 1.000 com a disputa aberta dão o termo parcial, com Em aberto e sem Descontos", async () => {
  const d = base({ termoDosItens: { devolvidoAntes: 0, valorDevido: null, origem: null } });
  const t = texto(d);
  assert.match(t, /Caução depositada: R\$ 1\.000,00/);
  assert.match(t, /Já devolvido antes desta devolução: R\$ 0,00/);
  assert.match(t, /Devolvido agora: R\$ 700,00/);
  assert.match(t, /Total devolvido: R\$ 700,00/);
  assert.match(t, /Em aberto: R\$ 300,00 \(a definir pela disputa\)/);
  assert.doesNotMatch(t, /Descontos/, "a regra do PR 3: Descontos só no termo final");
  assert.match(t, /Ana Locadora declara ter devolvido a Bruno Locatário o valor de R\$ 700,00, referente a parte da caução do contrato VN-CT-2026-000042\./);
  assert.match(t, /Confirmação: pelo morador, em 09\/12\/2026/, "a linha da confirmação, a de hoje");
  assert.match(t, /Este termo registra uma devolução parcial: a caução deste contrato continua em aberto\./);
  assert.doesNotMatch(t, /encerra a caução/);
  // O PDF leva o mesmo texto.
  const pdf = (await textoDoPdf(await gerarPdf(conteudoDocumento(d)))).replace(/\s+/g, " ");
  assert.ok(pdf.includes("continua em aberto"), "o fecho no PDF");
  assert.ok(!pdf.includes("Descontos"), "sem Descontos no PDF");
});

test("D12, a que completa: com o acordo fixado, a devolução que leva o total ao valor devido dá o termo final", async () => {
  // Acordo de R$ 900; já devolvidos R$ 700; agora R$ 200 → total 900 = valor devido.
  const d = base({ valor: 200, termoDosItens: { devolvidoAntes: 700, valorDevido: 900, origem: "acordo" } });
  const t = texto(d);
  assert.match(t, /Já devolvido antes desta devolução: R\$ 700,00/);
  assert.match(t, /Devolvido agora: R\$ 200,00/);
  assert.match(t, /Total devolvido: R\$ 900,00/);
  assert.match(t, /Descontos: R\$ 100,00/);
  assert.doesNotMatch(t, /Em aberto/, "no final, Descontos no lugar de Em aberto");
  assert.match(t, /Descontos definidos por acordo entre as partes\./);
  assert.match(t, /Ana Locadora declara ter devolvido a Bruno Locatário o total de R\$ 900,00 referente à caução do contrato VN-CT-2026-000042, com descontos de R\$ 100,00\./);
  assert.match(t, /Confirmação: pelo morador/);
  assert.match(t, /Este termo encerra a caução deste contrato\./);
  assert.doesNotMatch(t, /continua em aberto/);
  const pdf = (await textoDoPdf(await gerarPdf(conteudoDocumento(d)))).replace(/\s+/g, " ");
  assert.ok(pdf.includes("Descontos definidos por acordo entre as partes."), "a origem no PDF");
});

test("a origem dos descontos nas quatro formas do lote 30", () => {
  const linha = M.linhaDaOrigemDosDescontos as (o: string) => string;
  assert.equal(typeof linha, "function", "linhaDaOrigemDosDescontos existe");
  assert.equal(linha("aceitos"), "Descontos aceitos pelo locatário ou vencido o prazo de resposta.");
  assert.equal(linha("acordo"), "Descontos definidos por acordo entre as partes.");
  assert.equal(linha("vistoriador"), "Descontos definidos pelo resultado do vistoriador parceiro.");
  assert.equal(linha("juizado"), "Descontos definidos pelo resultado do Juizado Especial.");
});

test("D20: a devolução única que fecha a caução é o termo final; sem descontos (leitura 40), R$ 0,00 sem a linha da origem", () => {
  const com = texto(base({ valor: 700, termoDosItens: { devolvidoAntes: 0, valorDevido: 700, origem: "aceitos" } }));
  assert.match(com, /Descontos: R\$ 300,00/);
  assert.match(com, /Descontos aceitos pelo locatário ou vencido o prazo de resposta\./);
  assert.match(com, /o total de R\$ 700,00 referente à caução do contrato VN-CT-2026-000042, com descontos de R\$ 300,00\./);
  assert.match(com, /Este termo encerra a caução deste contrato\./);
  const sem = texto(base({ valor: 1000, termoDosItens: { devolvidoAntes: 0, valorDevido: 1000, origem: null } }));
  // ASSERÇÃO ALTERADA (E1419, ORDEM-DUET-2386): a devolução total diz "Sem descontos" no quadro (antes "R$ 0,00").
  assert.match(sem, /Descontos: Sem descontos/);
  assert.doesNotMatch(sem, /Descontos (aceitos|definidos)/, "sem a linha da origem");
  // Mesmo com a origem dada (o acordo pela caução inteira), sem descontos não há linha da origem.
  const semComOrigem = texto(base({ valor: 1000, termoDosItens: { devolvidoAntes: 0, valorDevido: 1000, origem: "acordo" } }));
  // ASSERÇÃO ALTERADA (E1419, ORDEM-DUET-2386): idem, "Sem descontos" (antes "R$ 0,00").
  assert.match(semComOrigem, /Descontos: Sem descontos/);
  assert.doesNotMatch(semComOrigem, /Descontos definidos/);
  assert.match(sem, /o total de R\$ 1\.000,00 referente à caução do contrato VN-CT-2026-000042, sem descontos\./);
});

test("D22 (lote 31): R$ 700 confirmados e o acordo de R$ 700 geram o termo final sem devolução nova, com Descontos: R$ 300,00", async () => {
  const d = base({
    valor: 0,
    dataPagamento: null,
    forma: null,
    confirmadoEm: null,
    confirmacao: null,
    termoDosItens: {
      devolvidoAntes: 700,
      valorDevido: 700,
      origem: "acordo",
      encerramento: { nDevolucoes: 1, data: "2026-12-10", linha: "acordo aceito pelo locatário em 10/12/2026" },
    },
  });
  const t = texto(d);
  assert.match(t, /Caução depositada: R\$ 1\.000,00/);
  assert.match(t, /Total devolvido: R\$ 700,00, em 1 devolução/);
  assert.match(t, /Descontos: R\$ 300,00/);
  assert.match(t, /Encerrada em: 10\/12\/2026/);
  assert.match(t, /Descontos definidos por acordo entre as partes\./);
  assert.match(t, /Ana Locadora declara ter devolvido a Bruno Locatário o total de R\$ 700,00 referente à caução do contrato VN-CT-2026-000042, com descontos de R\$ 300,00, em devoluções já confirmadas\. O encerramento não teve devolução nova\./);
  assert.match(t, /Encerramento: acordo aceito pelo locatário em 10\/12\/2026/);
  assert.doesNotMatch(t, /Confirmação:/, "a linha Encerramento fica no lugar da confirmação");
  assert.doesNotMatch(t, /Devolvido agora|Devolvido em|Em aberto/);
  assert.match(t, /Este termo encerra a caução deste contrato\./);
  const pdf = (await textoDoPdf(await gerarPdf(conteudoDocumento(d)))).replace(/\s+/g, " ");
  assert.ok(pdf.includes("O encerramento não teve devolução nova."));
  const duas = texto(base({ valor: 0, confirmacao: null, termoDosItens: { devolvidoAntes: 900, valorDevido: 900, origem: "juizado", encerramento: { nDevolucoes: 2, data: "2026-12-10", linha: "x" } } }));
  assert.match(duas, /em 2 devoluções/);
});

test("a linha do Encerramento nas três formas do lote 31", () => {
  const l = M.linhaDoEncerramento as (p: { como: string; quem?: "dono" | "morador"; data: string }) => string;
  assert.equal(typeof l, "function", "linhaDoEncerramento existe");
  assert.equal(l({ como: "acordo", quem: "dono", data: "2026-12-10" }), "acordo aceito pelo proprietário em 10/12/2026");
  assert.equal(l({ como: "acordo", quem: "morador", data: "2026-12-10" }), "acordo aceito pelo locatário em 10/12/2026");
  assert.equal(l({ como: "vistoriador", quem: "morador", data: "2026-12-10" }), "resultado do vistoriador parceiro registrado pelo locatário em 10/12/2026");
  assert.equal(l({ como: "juizado", quem: "dono", data: "2026-12-10" }), "resultado do Juizado Especial registrado pelo proprietário em 10/12/2026");
  assert.equal(l({ como: "prazo", data: "2026-12-10" }), "prazo de resposta do locatário encerrado em 10/12/2026");
});

test("D13: o regime antigo, sem os dados dos itens, fica com o termo de hoje, palavra por palavra", () => {
  const t = texto(base());
  assert.match(t, /Descontos: R\$ 300,00/);
  assert.match(t, /Valor devolvido: R\$ 700,00/);
  assert.match(t, /declara ter devolvido a Bruno Locatário o valor de R\$ 700,00 referente à caução do contrato VN-CT-2026-000042, com descontos de R\$ 300,00\./);
  assert.match(t, /O locatário confirmou o recebimento na plataforma\. Este termo encerra a caução deste contrato\./);
  assert.doesNotMatch(t, /Em aberto|Devolvido agora|continua em aberto/);
});
