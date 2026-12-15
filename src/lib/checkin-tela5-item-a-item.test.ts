/*
  Roda: node --test src/lib/checkin-tela5-item-a-item.test.ts
  Check-in, tela 5 (decisão do coordenador de 15/12, (A)): a resposta da vistoria passa a ser ITEM A ITEM nas
  vistorias novas; as antigas continuam na Opção B (Prompt 35B), lidas pelo regime delas. Aqui ficam as regras puras
  (src/lib/conferencia.ts) e o texto do fecho (src/lib/fiscal/fechamento.ts); o banco repete-as (migração 0421).
  Os prazos e o silêncio NÃO mudam: a janela é a mesma (48 h da âncora) e o silêncio continua a ser só "sem resposta".
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  decidirRespostaItem,
  ladoQueCaptura,
  ladoQueConfirma,
  regimeDaConferencia,
  JANELA_ENTRADA_HORAS,
  JANELA_SAIDA_HORAS,
  HORA_SEM_HORARIO,
  MOTIVO_MAX,
  prazoConferenciaEntrada,
  janelaEncerrada,
  type RespostaItem,
} from "./conferencia.ts";
import { conteudoFechamento, semResposta, type EstadoParaFechar } from "./fiscal/fechamento.ts";

const ITEM_MORADOR = { id: "i1", parte: "inquilino" as const };
const ITEM_DONO = { id: "i2", parte: "proprietario" as const };
const base = {
  regime: "item_a_item" as const,
  tipo: "entrada" as const,
  parte: "proprietario" as const,
  item: ITEM_MORADOR,
  respostasItem: [] as RespostaItem[],
  decisao: "confere" as const,
  motivo: "",
  fotoPath: null,
  janelaEncerrada: false,
};

test("os lados: na entrada o morador captura e o proprietário confirma; na saída, o inverso", () => {
  assert.equal(ladoQueCaptura("entrada"), "inquilino");
  assert.equal(ladoQueConfirma("entrada"), "proprietario");
  assert.equal(ladoQueCaptura("saida"), "proprietario");
  assert.equal(ladoQueConfirma("saida"), "inquilino");
});

test("o regime: a coluna manda; sem coluna (linha de antes), Opção B", () => {
  assert.equal(regimeDaConferencia({ regime: "item_a_item" }), "item_a_item");
  assert.equal(regimeDaConferencia({ regime: "opcao_b" }), "opcao_b");
  assert.equal(regimeDaConferencia({ regime: null }), "opcao_b");
  assert.equal(regimeDaConferencia({}), "opcao_b");
  assert.equal(regimeDaConferencia({ regime: "outro" }), "opcao_b");
});

test("Confere: o lado confirmador, num item do lado que captura, dentro do prazo", () => {
  assert.deepEqual(decidirRespostaItem(base), { ok: true, motivo: null, fotoPath: null });
  assert.deepEqual(decidirRespostaItem({ ...base, tipo: "saida", parte: "inquilino", item: ITEM_DONO }), { ok: true, motivo: null, fotoPath: null });
  // Confere não leva motivo nem foto (o que vier é ignorado).
  assert.deepEqual(decidirRespostaItem({ ...base, motivo: "tudo certo", fotoPath: "u1/f.jpg" }), { ok: true, motivo: null, fotoPath: null });
});

test("Contesta: com motivo (até 1000) e foto opcional", () => {
  assert.deepEqual(decidirRespostaItem({ ...base, decisao: "contesta", motivo: "  risco na porta  " }), { ok: true, motivo: "risco na porta", fotoPath: null });
  assert.deepEqual(decidirRespostaItem({ ...base, decisao: "contesta", motivo: "risco", fotoPath: "u1/f.jpg" }), { ok: true, motivo: "risco", fotoPath: "u1/f.jpg" });
  assert.equal(decidirRespostaItem({ ...base, decisao: "contesta", motivo: "   " }).ok, false);
  assert.equal(decidirRespostaItem({ ...base, decisao: "contesta", motivo: "x".repeat(MOTIVO_MAX) }).ok, true);
  assert.equal(decidirRespostaItem({ ...base, decisao: "contesta", motivo: "x".repeat(MOTIVO_MAX + 1) }).ok, false);
  assert.equal(decidirRespostaItem({ ...base, decisao: "contesta", motivo: "risco", fotoPath: "../f.jpg" }).ok, false);
  assert.equal(decidirRespostaItem({ ...base, decisao: "contesta", motivo: "risco", fotoPath: "u1/../f.jpg" }).ok, false);
});

test("recusas: regime antigo, lado errado, item do próprio lado, já respondido, prazo encerrado", () => {
  const erro = (o: Partial<typeof base> & Record<string, unknown>) => {
    const d = decidirRespostaItem({ ...base, ...o } as typeof base);
    return d.ok ? null : d.erro;
  };
  assert.match(erro({ regime: "opcao_b" as never }) ?? "", /item a item/);
  assert.match(erro({ parte: "inquilino" as never }) ?? "", /proprietário/);
  assert.match(erro({ tipo: "saida" as never, parte: "proprietario" as never, item: ITEM_DONO as never }) ?? "", /inquilino/);
  assert.match(erro({ item: ITEM_DONO as never }) ?? "", /outra parte/);
  assert.match(erro({ respostasItem: [{ itemId: "i1" }] as never }) ?? "", /já respondeu/);
  assert.equal(erro({ respostasItem: [{ itemId: "outro" }] as never }), null);
  assert.match(erro({ janelaEncerrada: true as never }) ?? "", /prazo/);
});

test("os prazos e o silêncio não mudam (o que a lib diz hoje)", () => {
  assert.equal(JANELA_ENTRADA_HORAS, 48);
  assert.equal(JANELA_SAIDA_HORAS, 48);
  assert.equal(HORA_SEM_HORARIO, "23:59");
  // 10/12 às 15:00 de Brasília + 48 h = 12/12 às 15:00 (18:00 UTC).
  assert.equal(prazoConferenciaEntrada({ inicio: "2026-12-10", checkinAfter: "15:00" })?.toISOString(), "2026-12-12T18:00:00.000Z");
  assert.equal(janelaEncerrada("entrada", { inicio: "2026-12-10", checkinAfter: "15:00" }, new Date("2026-12-12T18:00:01Z")), true);
  // O silêncio: quem não respondeu fica registado como "sem resposta", nunca como confirmação.
  assert.deepEqual(semResposta({ respostas: [] }), ["proprietario", "inquilino"]);
});

const ESTADO: EstadoParaFechar = {
  conferenciaId: "c1",
  contrato: "VN-1",
  tipo: "entrada",
  itens: [
    { id: "i1", parte: "inquilino", comodo: "Cozinha", descricao: "Pia", fotoPath: null, criadoEm: "2026-12-10T10:00:00Z" },
    { id: "i3", parte: "inquilino", comodo: "Sala", descricao: "Sofá", fotoPath: null, criadoEm: "2026-12-10T11:00:00Z" },
  ],
  respostas: [],
  laudo: null,
  hashes: { "u1/c.jpg": "abc" },
};

test("o fecho da entrada leva as respostas por item (e mudar uma muda o texto do hash)", () => {
  const sem = conteudoFechamento(ESTADO, "janela_encerrada");
  const com = conteudoFechamento(
    {
      ...ESTADO,
      itemRespostas: [
        { itemId: "i3", parte: "proprietario", decisao: "contesta", motivo: "rasgo", fotoPath: "u1/c.jpg", decididoEm: "2026-12-11T09:00:00Z" },
        { itemId: "i1", parte: "proprietario", decisao: "confere", motivo: null, fotoPath: null, decididoEm: "2026-12-11T08:00:00Z" },
      ],
    },
    "janela_encerrada",
  );
  assert.notEqual(com, sem);
  const linhas = com.split("\n");
  const iPia = linhas.findIndex((l) => l.startsWith("Item (inquilino) Cozinha: Pia"));
  const iSofa = linhas.findIndex((l) => l.startsWith("Item (inquilino) Sala: Sofá"));
  assert.equal(linhas[iPia + 1], "Resposta do item (proprietario) confere em 2026-12-11T08:00:00Z");
  assert.equal(linhas[iSofa + 1], "Resposta do item (proprietario) contesta em 2026-12-11T09:00:00Z · motivo: rasgo · foto sha256 abc");
  const outra = conteudoFechamento(
    { ...ESTADO, itemRespostas: [{ itemId: "i1", parte: "proprietario", decisao: "contesta", motivo: "x", fotoPath: null, decididoEm: "2026-12-11T08:00:00Z" }] },
    "janela_encerrada",
  );
  assert.notEqual(outra, com);
});

test("o fecho das vistorias de antes (Opção B, sem respostas por item) fica byte a byte igual", () => {
  assert.equal(conteudoFechamento({ ...ESTADO, itemRespostas: [] }, "duas_respostas"), conteudoFechamento(ESTADO, "duas_respostas"));
  const semIds: EstadoParaFechar = { ...ESTADO, itens: ESTADO.itens.map((i) => ({ ...i, id: undefined })) };
  assert.equal(conteudoFechamento(semIds, "duas_respostas"), conteudoFechamento(ESTADO, "duas_respostas"));
});
