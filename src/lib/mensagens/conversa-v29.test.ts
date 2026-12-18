// §29 Mensagens, fatia 2 (telas 7, 9 e 14 do mockup mensagens-sequencia-completa-celular-17-12): as regras puras da
// conversa nova. As telas 3, 4 e 10 estão no #4612 e as 11 e 15 no #4615 (pista em pausa); as 5, 6, 12 e 13 na main.
import { test } from "node:test";
import assert from "node:assert/strict";
import { DIAS_PRAZO_AVALIACAO } from "../avaliacoes.ts";
import {
  TEXTOS_CONVERSA_V29,
  avaliacaoDaEstadia,
  compositorDaConversa,
  dataLonga,
  horaDaBolhaV29,
  linhaDoDia,
  pilulaDaConversa,
  pinoDaEstadia,
  primeiroNome,
  semRespostaDaPergunta,
} from "./conversa-v29.ts";

const agora = new Date("2026-12-17T15:00:00-03:00"); // quinta

test("C29-1: a hora da bolha: hoje só a hora; ontem; na semana o dia curto; antes a data — sempre com a hora", () => {
  assert.equal(horaDaBolhaV29("2026-12-17T09:12:00-03:00", agora), "9:12");
  assert.equal(horaDaBolhaV29("2026-12-16T18:30:00-03:00", agora), "ontem, 18:30");
  assert.equal(horaDaBolhaV29("2026-12-15T15:40:00-03:00", agora), "ter, 15:40");
  assert.equal(horaDaBolhaV29("2026-12-14T09:12:00-03:00", agora), "seg, 9:12");
  assert.equal(horaDaBolhaV29("2026-12-11T09:12:00-03:00", agora), "sex, 9:12"); // 6 dias: ainda o dia curto
  assert.equal(horaDaBolhaV29("2026-12-10T09:12:00-03:00", agora), "10/12, 9:12"); // 7 dias: já a data
  assert.equal(horaDaBolhaV29("2026-04-10T11:20:00-03:00", agora), "10/04, 11:20");
  assert.equal(horaDaBolhaV29("2025-04-10T11:20:00-03:00", agora), "10/04/2025, 11:20");
  assert.equal(horaDaBolhaV29(null, agora), "");
});

test("C29-2: a linha do dia: 'Hoje, 9:12 · …', 'Ontem · …'; antes, a data", () => {
  assert.equal(linhaDoDia("2026-12-17T09:12:00-03:00", "A Marina fez uma pergunta no seu anúncio", agora), "Hoje, 9:12 · A Marina fez uma pergunta no seu anúncio");
  assert.equal(linhaDoDia("2026-12-16T10:00:00-03:00", "A Marina abriu um chamado: a torneira da cozinha", agora), "Ontem · A Marina abriu um chamado: a torneira da cozinha");
  assert.equal(linhaDoDia("2026-12-10T10:00:00-03:00", "x", agora), "10/12 · x");
  assert.equal(linhaDoDia(null, "x", agora), "x");
});

test("C29-3: a data longa e o primeiro nome", () => {
  assert.equal(dataLonga("2027-04-10"), "10 de abril");
  assert.equal(dataLonga("2027-01-01"), "1 de janeiro");
  assert.equal(dataLonga("nada"), "");
  assert.equal(primeiroNome("Paulo Mendes"), "Paulo");
  assert.equal(primeiroNome("  "), "");
});

test("C29-4 (tela 7): o pino da estadia em curso, com o fim, o contrato e o chamado", () => {
  assert.deepEqual(pinoDaEstadia({ fim: "2027-04-10", codigo: "VN-2611-0087" }), {
    rotulo: "Estadia em curso",
    linha: "Até 10 de abril · Contrato VN-2611-0087",
    texto: "Para problemas na casa, abra um chamado: ele tem prazo de resposta e fica tudo tratado por escrito.",
    acao: "Abrir um chamado",
  });
  // Sem código, a linha não inventa um.
  assert.equal(pinoDaEstadia({ fim: "2027-04-10", codigo: null }).linha, "Até 10 de abril");
});

test("C29-5 (telas 9 e 14): a pílula diz o estado; sem estado, não há pílula", () => {
  assert.equal(pilulaDaConversa({ estadiaTerminadaEm: "2027-04-10" }), "Estadia terminada em 10 de abril");
  assert.equal(pilulaDaConversa({ perguntaFechadaSemResposta: true }), "Pergunta fechada sem resposta");
  assert.equal(pilulaDaConversa({}), null);
});

test("C29-6 (tela 9): a avaliação diz o nome e o prazo da regra (o mesmo DIAS_PRAZO_AVALIACAO)", async () => {
  const a = avaliacaoDaEstadia("Paulo Mendes");
  assert.equal(a.titulo, "Avalie a sua estadia");
  assert.equal(a.texto, `Conte como foi morar na casa do Paulo. A sua avaliação aparece quando os dois avaliarem, ou em ${DIAS_PRAZO_AVALIACAO} dias.`);
  assert.equal(a.acao, "Avaliar agora");
  // O prazo vem da regra (a mesma constante da migração 0089), nunca escrito à mão.
  const { readFileSync } = await import("node:fs");
  assert.match(readFileSync("src/lib/mensagens/conversa-v29.ts", "utf8"), /ou em \$\{DIAS_PRAZO_AVALIACAO\} dias/);
});

test("C29-7 (tela 14): a pergunta sem resposta, com o pedido e as casas parecidas", () => {
  const s = semRespostaDaPergunta("Paulo Mendes");
  assert.equal(s.linha, "O prazo de resposta passou e a pergunta foi fechada");
  assert.equal(s.titulo, "O Paulo não respondeu");
  assert.match(s.texto, /^Pode acontecer: férias, casa já tratada/);
  assert.deepEqual([s.acao, s.acaoSecundaria], ["Enviar um pedido", "Ver casas parecidas"]);
});

test("C29-8: o compositor: aberto 'Escrever ao Paulo…'; encerrado desligado, com a nota", () => {
  assert.deepEqual(compositorDaConversa({ nome: "Paulo Mendes", encerrada: false }), { placeholder: "Escrever ao Paulo…", desligado: false, nota: null });
  assert.deepEqual(compositorDaConversa({ nome: "Paulo Mendes", encerrada: true }), {
    placeholder: "Esta conversa foi encerrada",
    desligado: true,
    nota: "As mensagens ficam guardadas e ligadas aos documentos do contrato.",
  });
  assert.equal(TEXTOS_CONVERSA_V29.voltar, "← Voltar");
});

test("C29-9: as capturas da fatia 2 refazem-se no laboratório, na imagem oficial, e o estilo tem a exceção do mockup", async () => {
  const { readFileSync } = await import("node:fs");
  const wf = readFileSync(".github/workflows/linhas-de-base.yml", "utf8");
  assert.match(wf, /so_capturas_mensagens_f2:/);
  assert.match(wf, /&& !inputs\.so_capturas_mensagens_f2 \}\}/);
  assert.match(wf, /if: \$\{\{ inputs\.so_capturas_mensagens_f2 \}\}/);
  assert.match(wf, /GERAR_CAPTURAS_MENSAGENS_F2: "1"/);
  assert.match(wf, /docs\/capturas\/mensagens-f2/);
  assert.match(readFileSync("tests/e2e/specs/t9732-mensagens-f2-capturas.spec.ts", "utf8"), /GERAR_CAPTURAS_MENSAGENS_F2 !== "1"/);
  assert.match(readFileSync("src/lib/estilo/estilo-padrao.test.ts", "utf8"), /if \(f === "lib\/mensagens\/conversa-v29-estilo\.ts"\) continue;/);
  // O protótipo usa o componente real com o ensaio montado pelas regras.
  const lab = readFileSync("src/app/laboratorio/prototipos/mensagens/[tela]/page.tsx", "utf8");
  assert.match(lab, /<ConversaV29 \{\.\.\.ENSAIO_CONVERSAS\[tela\]\(\)\} \/>/);
});

test("C29-10: o campo de escrever segue a regra dos 16 px do celular (globals.css) e desenha-se a 14 px pela escala", async () => {
  const { EST_CONVERSA } = await import("./conversa-v29-estilo.ts");
  assert.match(EST_CONVERSA.campo, /text-\[16px\]/);
  assert.match(EST_CONVERSA.campo, /scale-\[\.875\]/);
  assert.match(EST_CONVERSA.campo, /w-\[114\.2857%\]/); // 100 / 0,875
  assert.match(EST_CONVERSA.caixa, /h-\[41px\]/);
});

test("C29-11: o ensaio, montado pelas regras, dá as horas e as linhas do mockup", async () => {
  const { ENSAIO_CONVERSAS } = await import("./conversa-v29-ensaio.ts");
  const horas = (t: "7" | "9" | "14") => ENSAIO_CONVERSAS[t]().itens.flatMap((i) => (i.tipo === "bolha" ? [i.hora] : []));
  assert.deepEqual(horas("7"), ["ter, 15:40", "ter, 16:02", "ontem, 18:30"]);
  assert.deepEqual(horas("9"), ["10/04, 11:20", "10/04, 11:35"]);
  assert.deepEqual(horas("14"), ["seg, 9:12"]);
  assert.equal(ENSAIO_CONVERSAS["7"]().itens[2].tipo === "linha" && ENSAIO_CONVERSAS["7"]().itens[2].texto, "Ontem · A Marina abriu um chamado: a torneira da cozinha");
  assert.equal(ENSAIO_CONVERSAS["9"]().compositor.desligado, true);
});
