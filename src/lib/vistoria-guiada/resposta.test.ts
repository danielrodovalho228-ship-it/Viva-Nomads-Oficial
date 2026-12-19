/**
 * E1387 F2 — a resposta de GET /vistorias/{id} montada da leitura da base é a MESMA forma do contrato: a leitura que
 * corresponde à vistoria de ensaio dá exatamente EXEMPLO_DA_VISTORIA (o que o validador da Code 5 aceita). Puro.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { EXEMPLO_DA_VISTORIA as E } from "./contrato-f2.ts";
import { diaMes, duracaoDaEstadia, imovelCurto, montarResposta, type Assinadas, type LeituraDaBase } from "./resposta.ts";

const CONTRATO = "5d0c4c1e-0000-4000-8000-000000000001";
const base = (): LeituraDaBase => ({
  id: E.id,
  fase: "captura",
  momento: "entrada",
  papel: "captura",
  aAgir: true,
  versaoDoEstado: 7,
  minutosPrevistos: 10,
  primeiroComodo: "fachada",
  capaRef: E.capa.ref,
  enviadaEm: null,
  contrato: { id: CONTRATO, inicio: "2026-12-10", fim: "2027-04-10" },
  imovel: { titulo: "Casa 3 quartos para famílias em transição", area: "Tibery", cidade: "Uberlândia" },
  morador: { nome: "Marina Costa" },
  proprietario: { nome: "Paulo Mendes" },
  pessoas: { captura: { nome: "Marina Costa", papel: "morador" }, conferencia: { nome: "Paulo Mendes", papel: "proprietario" } },
  comodos: E.comodos.map((c) => ({
    id: c.id,
    nome: c.nome,
    minutos: c.minutos,
    em: c.em,
    fotoRef: c.foto.ref,
    vagas: c.vagas.map((v) => v.nome),
    itens: c.itens.map((i) => ({ id: i.id, nome: i.nome, modo: i.modo ?? null, como: i.como ?? null, incluidoNaLeitura: i.incluidoNaLeitura })),
    naoVistoriado: c.naoVistoriado ?? null,
  })),
  marcas: { portao: { modo: "testado", estado: "OK", nota: null }, campainha: { modo: "testado", estado: "OK", nota: null }, torneira: { modo: "testado", estado: "OK", nota: null } },
  midias: E.comodos.flatMap((c) =>
    c.midias.map((m) => ({
      id: m.id, tipo: m.tipo, finalidade: m.finalidade, comodoId: m.comodoId, itemId: m.itemId, vaga: m.vaga, autor: m.autor,
      tiradaEm: m.tiradaEm, recebidaEm: m.recebidaEm, dentroDoRaio: m.dentroDoRaio, precisaoM: m.precisaoM, duracaoS: m.duracaoS,
      caminho: `${CONTRATO}/entrada/captura/${m.id}.${m.tipo === "foto" ? "jpg" : "mp4"}`,
    })),
  ),
  sugestoes: [],
  conferencia: {},
  divergencias: [],
  conferenciaDosComodos: {},
  registro: null,
  dentroDoRaio: true,
});
const assinadas = (b: LeituraDaBase): Assinadas =>
  new Map(b.midias.map((m) => [m.caminho, { url: m.tipo === "foto" ? "https://exemplo.invalid/assinada/foto" : "https://exemplo.invalid/assinada/video", expiraEm: "2026-12-10T11:17:00.000Z" }]));

test("a leitura da vistoria de ensaio dá exatamente EXEMPLO_DA_VISTORIA (código do contrato à parte)", () => {
  const b = base();
  const r = montarResposta(b, assinadas(b));
  assert.equal(r.contrato.codigo, "VN-CT-5D0C4C1E");
  assert.deepEqual(r, E);
});

test("o caminho do arquivo nunca sai na resposta; mídia sem URL é erro, nunca dado vazio", () => {
  const b = base();
  const texto = JSON.stringify(montarResposta(b, assinadas(b)));
  assert.equal(texto.includes(CONTRATO), false);
  assert.equal(texto.includes("caminho"), false);
  assert.throws(() => montarResposta(b, new Map()), /sem URL/);
});

test("na saída, a captura é do proprietário", () => {
  const b = { ...base(), momento: "saida" as const };
  const r = montarResposta(b, assinadas(b));
  assert.match(r.proprietario.papel, /faz a captura/);
  assert.match(r.moradora.papel, /confere/);
});

// ── f2-servidor.4 (§57: o coordenador confere estes dois pontos e a nota C) ──

test(".4 pessoas: o nome de quem captura e de quem confere, pela fonte única (nomeCompleto); e-mail no lugar do nome sai null", () => {
  const b = { ...base(), pessoas: { captura: { nome: "  Marina   Costa ", papel: "morador" as const }, conferencia: { nome: "paulo@exemplo.com", papel: "proprietario" as const } } };
  const r = montarResposta(b, assinadas(b));
  // ASSERÇÃO ALTERADA (f2-servidor.7, §70): a resposta leva também o papel de cada parte.
  assert.deepEqual(r.pessoas, { captura: { nome: "Marina Costa", papel: "morador" }, conferencia: { nome: null, papel: "proprietario" } });
  // Os nomes de moradora e proprietário passam pela mesma fonte: nunca um e-mail no lugar do nome.
  const c = { ...base(), morador: { nome: "marina@exemplo.com" }, proprietario: { nome: " Paulo  Mendes " } };
  const rc = montarResposta(c, assinadas(c));
  assert.equal(rc.moradora.nome, "");
  assert.equal(rc.proprietario.nome, "Paulo Mendes");
});

test(".4 pessoas e papéis trocam na saída: a captura é do proprietário, a conferência do morador (nota C)", () => {
  // ASSERÇÃO ALTERADA (§61, C): «Moradora ·» passa a «Morador ·», o termo da casa, sem presumir o género.
  // Na saída, a base dá as contas trocadas (criar: captura = dono); pessoas segue as contas, os textos seguem o momento.
  const b = { ...base(), momento: "saida" as const, pessoas: { captura: { nome: "Paulo Mendes", papel: "proprietario" as const }, conferencia: { nome: "Marina Costa", papel: "morador" as const } } };
  const r = montarResposta(b, assinadas(b));
  // ASSERÇÃO ALTERADA (f2-servidor.7, §70): a resposta leva também o papel de cada parte.
  assert.deepEqual(r.pessoas, { captura: { nome: "Paulo Mendes", papel: "proprietario" }, conferencia: { nome: "Marina Costa", papel: "morador" } });
  assert.equal(r.proprietario.papel, "Proprietário · faz a captura, cômodo por cômodo");
  assert.equal(r.moradora.papel, "Morador · confere e aceita ou contesta cada item");
  const e = montarResposta(base(), assinadas(base()));
  assert.equal(e.moradora.papel, "Morador · faz a captura, cômodo por cômodo");
  assert.equal(e.proprietario.papel, "Proprietário · confere e aceita ou contesta cada item");
});

test(".4 contestadoEm: a hora da contestação só num item contestado; nos outros, null", () => {
  const em = "2026-12-12T14:03:00.000Z";
  const b = {
    ...base(),
    conferencia: {
      portao: { estado: "contestado" as const, nota: "Não fecha", fotoMidiaId: null, contestadoEm: em },
      campainha: { estado: "aceito" as const, nota: null, fotoMidiaId: null, contestadoEm: em },
      torneira: { estado: "aberto" as const, nota: null, fotoMidiaId: null, contestadoEm: null },
    },
  };
  const r = montarResposta(b, assinadas(b));
  assert.equal(r.conferencia.portao.contestadoEm, em);
  assert.equal(r.conferencia.campainha.contestadoEm, null);
  assert.equal(r.conferencia.torneira.contestadoEm, null);
  assert.deepEqual(r.conferencia.portao, { estado: "contestado", nota: "Não fecha", fotoMidiaId: null, contestadoEm: em });
});

test("capturado, resumo e vagas seguem as mídias e as marcas", () => {
  const b = base();
  b.midias = b.midias.filter((m) => m.tipo === "foto");
  delete b.marcas.campainha;
  const r = montarResposta(b, assinadas(b));
  assert.equal(r.comodos[0].capturado, false, "falta a marca da campainha");
  assert.deepEqual(r.resumo, { fotos: { feitas: 1, total: 3 }, minutosQueFaltam: 10, videoSegundos: 0 });
  b.marcas.campainha = { modo: "testado", estado: "Dano", nota: "Não toca" };
  const r2 = montarResposta(b, assinadas(b));
  assert.equal(r2.comodos[0].capturado, true);
  assert.deepEqual(r2.comodos[0].marcas.campainha, { modo: "testado", estado: "Dano", nota: "Não toca" });
});

test("datas e textos curtos", () => {
  assert.equal(diaMes("2026-01-05"), "05/01");
  assert.equal(diaMes(null), "");
  assert.equal(duracaoDaEstadia("2026-12-10", "2027-04-10"), "4 meses");
  assert.equal(duracaoDaEstadia("2026-12-10", "2027-04-09"), "3 meses");
  assert.equal(duracaoDaEstadia("2026-12-10", "2027-01-10"), "1 mês");
  assert.equal(duracaoDaEstadia("2026-12-10", "2026-12-25"), "15 dias");
  assert.equal(duracaoDaEstadia("2026-12-10", "2026-12-11"), "1 dia");
  assert.equal(duracaoDaEstadia(null, "2026-12-11"), "");
  assert.equal(imovelCurto("Apartamento", null, "Uberlândia"), "Apartamento · Uberlândia");
  assert.equal(imovelCurto(null, null, null), "");
});

test("f2-servidor.3: a sugestão leva a foto lida (midiaId) só se for uma mídia da resposta; senão null, nunca a primeira do cômodo", () => {
  const b = base();
  const lida = b.midias[1].id;
  b.sugestoes = [
    { id: "s1", comodoId: "cozinha", itemId: null, item: "Fogão", leitura: "Fogão com 4 bocas", status: "novo", correcao: null, midiaId: lida },
    { id: "s2", comodoId: "fachada", itemId: null, item: "Caixa de correio", leitura: "Caixa de correio", status: "novo", correcao: null, midiaId: null },
    { id: "s3", comodoId: "fachada", itemId: null, item: "Muro", leitura: "Muro pintado", status: "novo", correcao: null, midiaId: "3f2b8c1e-9d4a-4b7e-8f21-0c5d6e7f8a9b" },
  ];
  const r = montarResposta(b, assinadas(b));
  assert.deepEqual(r.sugestoes.map((s) => s.midiaId), [lida, null, null]);
  assert.notEqual(r.sugestoes[1].midiaId, r.comodos[0].midias[0].id);
});

// ── f2-servidor.5 (§61): o cômodo não vistoriado ──

test(".5 naoVistoriado: a marca do cômodo passa como veio; sem marca, null; o cômodo marcado conta como feito", () => {
  const b = base();
  const r0 = montarResposta(b, assinadas(b));
  for (const c of r0.comodos) assert.equal(c.naoVistoriado, null, c.id);
  const coz = b.comodos.findIndex((c) => c.id === "cozinha");
  b.comodos[coz] = { ...b.comodos[coz], naoVistoriado: { motivo: "Cozinha em obra" } };
  const r = montarResposta(b, assinadas(b));
  const c = r.comodos.find((x) => x.id === "cozinha");
  assert.deepEqual(c?.naoVistoriado, { motivo: "Cozinha em obra" });
  assert.equal(c?.capturado, true, "marcado: nada mais a fazer na captura");
  assert.equal(r.resumo.minutosQueFaltam, 0, "o cômodo marcado não conta nos minutos que faltam");
  assert.deepEqual(r.resumo.fotos, r0.resumo.fotos, "as fotos contam o que há, marcado ou não");
});

// ── f2-servidor.6 (§63): a resposta da conferência por cômodo e a divergência do cômodo ──

test(".6 conferenciaDosComodos passa como veio (contestadoEm só em contestado); a divergência do cômodo leva comodoId e itemId null", () => {
  const b = base();
  const em = "2026-12-12T14:03:00.000Z";
  b.conferenciaDosComodos = { cozinha: { estado: "contestado", motivo: "Não estava em obra", contestadoEm: em }, quarto: { estado: "aceito", motivo: null, contestadoEm: em } };
  b.divergencias = [
    { id: "d1", itemId: null, comodoId: "cozinha", etapa: "contestacao", tipo: "pendente", pedido: null, paraMim: false, estadoFinal: null },
    { id: "d2", itemId: "pia", comodoId: null, etapa: "contestacao", tipo: "comparacao", pedido: null, paraMim: false, estadoFinal: null },
  ];
  const r = montarResposta(b, assinadas(b));
  assert.deepEqual(r.conferenciaDosComodos, { cozinha: { estado: "contestado", motivo: "Não estava em obra", contestadoEm: em }, quarto: { estado: "aceito", motivo: null, contestadoEm: null } });
  assert.deepEqual(r.divergencias.map((d) => [d.itemId, d.comodoId]), [[null, "cozinha"], ["pia", null]]);
});

test(".7 o papel de cada parte vem das contas (a base), nunca do momento; um papel desconhecido sai sem campo", () => {
  // A base diz o papel pelas contas; a resposta repete-o, mesmo que o momento sugira outro (uma só fonte).
  const b = { ...base(), momento: "entrada" as const, pessoas: { captura: { nome: null, papel: "proprietario" as const }, conferencia: { nome: null, papel: "morador" as const } } };
  const r = montarResposta(b, assinadas(b));
  assert.deepEqual(r.pessoas, { captura: { nome: null, papel: "proprietario" }, conferencia: { nome: null, papel: "morador" } });
  // Uma conta que não é nem o morador nem o dono do contrato: a base dá null, e a resposta fica sem o campo.
  const c = { ...base(), pessoas: { captura: { nome: "Marina Costa", papel: null }, conferencia: { nome: "Paulo Mendes", papel: "proprietario" as const } } };
  const rc = montarResposta(c, assinadas(c));
  assert.deepEqual(rc.pessoas, { captura: { nome: "Marina Costa" }, conferencia: { nome: "Paulo Mendes", papel: "proprietario" } });
});
