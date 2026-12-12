/*
  E1455 — a regra pura da pergunta do anúncio (regra.ts): só a CAF confirmada conta, a ordem das recusas, os caminhos
  e o estado de confiança sem contacto.
  Roda: node --test src/lib/pergunta/regra.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  blocoConfianca,
  confiancaDeQuemPergunta,
  decidirPergunta,
  identidadeCaf,
  MSG_LIMITE_ANUNCIO,
  MSG_LIMITE_CONTA,
  MSG_LIMITE_INDISPONIVEL,
  MSG_PERGUNTA_CAF_VENCIDA,
  MSG_PERGUNTA_SEM_CAF,
  recusaPorLimite,
} from "./regra.ts";
import { taparContactosDaPergunta } from "./tapar.ts";

const ok = { estado: "confirmada" } as const;
const URL = "/auth?motivo=mensagem&redirect=%2Fimoveis%2Fx";
const decide = (dono: string, quem: string) =>
  decidirPergunta({ logado: true, urlEntrar: URL, proprioAnuncio: false, proprietario: { estado: dono as never }, quemPergunta: { estado: quem as never } });

test("R1 só a identidade CONFIRMADA PELA CAF conta: vencida, simulável, conferida pela equipa, em breve e indisponível não", () => {
  assert.equal(identidadeCaf(ok), true);
  for (const e of ["vencida", "simulavel", "conferida_equipe", "em_breve", "indisponivel"]) assert.equal(identidadeCaf({ estado: e as never }), false, e);
  assert.equal(identidadeCaf(null), false);
});

// ASSERÇÃO ALTERADA (cerca 1 da adenda): o proprietário vem ANTES da sessão — sem a CAF dele não há pergunta para ninguém.
test("R2 a ordem: leitura do proprietário → proprietário → sessão → próprio anúncio → leitura de quem pergunta → quem pergunta", () => {
  const dono = { estado: "confirmada" } as const;
  const semCaf = { estado: "em_breve" } as const;
  assert.equal(decidirPergunta({ logado: false, urlEntrar: URL, proprioAnuncio: false, proprietario: null }).motivo, "identidade_sem_leitura");
  assert.equal(decidirPergunta({ logado: false, urlEntrar: URL, proprioAnuncio: false, proprietario: semCaf }).motivo, "proprietario_sem_caf", "deslogado com o proprietário sem a CAF: não manda entrar");
  assert.equal(decidirPergunta({ logado: true, urlEntrar: URL, proprioAnuncio: true, proprietario: semCaf }).motivo, "proprietario_sem_caf");
  assert.equal(decidirPergunta({ logado: false, urlEntrar: URL, proprioAnuncio: false, proprietario: dono }).motivo, "sem_sessao");
  assert.equal(decidirPergunta({ logado: true, urlEntrar: URL, proprioAnuncio: true, proprietario: dono }).motivo, "proprio_anuncio");
  assert.equal(decidirPergunta({ logado: true, urlEntrar: URL, proprioAnuncio: false, proprietario: dono, quemPergunta: null }).motivo, "identidade_sem_leitura");
  assert.equal(decide("em_breve", "em_breve").motivo, "proprietario_sem_caf", "com os dois sem a CAF, não manda quem pergunta confirmar a sua");
  assert.equal(decide("confirmada", "em_breve").motivo, "quem_pergunta_sem_caf");
  assert.deepEqual(decide("confirmada", "confirmada"), { pode: true, motivo: null, mensagem: null, caminho: null, mostrarBotao: true });
});

test("R2b cerca 1: o botão não aparece com o proprietário sem a CAF (nem a quem não entrou) nem no próprio anúncio", () => {
  const semCaf = { estado: "vencida" } as const;
  for (const logado of [false, true]) {
    const d = decidirPergunta({ logado, urlEntrar: URL, proprioAnuncio: false, proprietario: semCaf, quemPergunta: { estado: "confirmada" } });
    assert.equal(d.mostrarBotao, false, `logado=${logado}`);
    assert.equal(d.caminho, null);
  }
  assert.equal(decidirPergunta({ logado: true, urlEntrar: URL, proprioAnuncio: true, proprietario: { estado: "confirmada" } }).mostrarBotao, false);
  // Com o proprietário confirmado, o botão aparece e leva ao caminho (entrar, ou confirmar a identidade).
  assert.equal(decidirPergunta({ logado: false, urlEntrar: URL, proprioAnuncio: false, proprietario: { estado: "confirmada" } }).mostrarBotao, true);
  assert.equal(decide("confirmada", "em_breve").mostrarBotao, true);
});

test("R3 os caminhos: entrar volta ao anúncio; sem a CAF, confirmar; vencida, confirmar de novo; o proprietário, nenhum", () => {
  assert.deepEqual(decidirPergunta({ logado: false, urlEntrar: URL, proprioAnuncio: false, proprietario: ok }).caminho, { rotulo: "Entrar", href: URL });
  const sem = decide("confirmada", "em_breve");
  assert.deepEqual(sem.caminho, { rotulo: "Confirmar a identidade", href: "/dashboard/verificacao" });
  assert.equal(sem.mensagem, MSG_PERGUNTA_SEM_CAF);
  const vencida = decide("confirmada", "vencida");
  assert.deepEqual(vencida.caminho, { rotulo: "Confirmar de novo", href: "/dashboard/verificacao" });
  assert.equal(vencida.mensagem, MSG_PERGUNTA_CAF_VENCIDA);
  assert.equal(decide("vencida", "confirmada").caminho, null);
  assert.equal(decide("confirmada", "em_breve").pode, false);
});

const agora = new Date("2026-12-12T12:00:00Z");
test("R4 confiança completa: as quatro linhas, a validade em data de Brasília, nenhum contacto", () => {
  const c = confiancaDeQuemPergunta({ identidade: { estado: "confirmada", validoAte: "2027-11-30T12:00:00Z" }, emailConfirmadoEm: "x", telefoneConfirmadoEm: "x", telefoneVerificadoEm: "x", agora });
  assert.deepEqual(c, {
    identidadeCaf: true,
    identidadeValidaAte: "2027-11-30T12:00:00Z",
    emailVerificado: true,
    telefoneVerificado: true,
    checagensEmDia: true,
    linhas: ["Identidade confirmada pela CAF · válida até 30/11/2027", "E-mail verificado", "Telefone verificado", "Checagens regulares em dia"],
  });
});

// ASSERÇÃO ALTERADA (cerca 3 da adenda): as linhas mostram SÓ o que está confirmado — nada de "não verificado"/"por fazer".
test("R5 confiança incompleta: telefone só com uma das confirmações não conta; nada confirmado = nenhuma linha", () => {
  const c = confiancaDeQuemPergunta({ identidade: { estado: "vencida", validoAte: null }, emailConfirmadoEm: null, telefoneConfirmadoEm: "x", telefoneVerificadoEm: null, agora });
  assert.deepEqual(c.linhas, []);
  assert.equal(c.telefoneVerificado, false);
  assert.equal(c.checagensEmDia, false);
  assert.equal(c.identidadeValidaAte, null);
  const passado = confiancaDeQuemPergunta({ identidade: { estado: "confirmada", validoAte: "2026-12-01T00:00:00Z" }, emailConfirmadoEm: "x", telefoneConfirmadoEm: "x", telefoneVerificadoEm: "x", agora });
  assert.equal(passado.checagensEmDia, false, "validade no passado: por fazer");
  assert.deepEqual(passado.linhas.filter((l) => /Checagens/.test(l)), [], "checagens fora do dia: a linha não aparece");
  const parcial = confiancaDeQuemPergunta({ identidade: { estado: "em_breve", validoAte: null }, emailConfirmadoEm: "x", telefoneConfirmadoEm: null, telefoneVerificadoEm: null, agora });
  assert.deepEqual(parcial.linhas, ["E-mail verificado"]);
});

test("R5b cerca 3: nenhuma combinação produz uma linha negativa", () => {
  for (const estado of ["confirmada", "vencida", "em_breve", "simulavel", "indisponivel", "conferida_equipe"])
    for (const e of [null, "x"])
      for (const t of [null, "x"])
        for (const v of [null, "x"])
          for (const validoAte of [null, "2027-01-01T00:00:00Z", "2026-01-01T00:00:00Z"]) {
            const c = confiancaDeQuemPergunta({ identidade: { estado: estado as never, validoAte }, emailConfirmadoEm: e, telefoneConfirmadoEm: t, telefoneVerificadoEm: v, agora });
            for (const l of c.linhas) assert.doesNotMatch(l, /não|por fazer|vencid|pendente/i, `${estado} ${e} ${t} ${v} ${validoAte}: ${l}`);
            assert.equal(c.linhas.length, [c.identidadeCaf, c.emailVerificado, c.telefoneVerificado, c.checagensEmDia].filter(Boolean).length);
          }
});

test("R6 o bloco do aviso traz as linhas e mais nada", () => {
  const c = confiancaDeQuemPergunta({ identidade: { estado: "confirmada", validoAte: null }, emailConfirmadoEm: "x", telefoneConfirmadoEm: null, telefoneVerificadoEm: null, agora });
  const b = blocoConfianca(c);
  // ASSERÇÃO ALTERADA (cerca 3): o telefone por verificar já não aparece.
  assert.equal(b.texto, "Quem pergunta:\n• Identidade confirmada pela CAF\n• E-mail verificado\n• Checagens regulares em dia");
  assert.match(b.html, /<li>Identidade confirmada pela CAF<\/li><li>E-mail verificado<\/li>/);
});

test("R7 cerca 4: os tectos — o do anúncio primeiro; o limitador fora do ar recusa (falha fechada)", () => {
  assert.equal(recusaPorLimite("ok", "ok"), null);
  const anuncio = recusaPorLimite("estourou", "ok")!;
  assert.equal(anuncio.motivo, "limite_anuncio");
  assert.equal(anuncio.mensagem, MSG_LIMITE_ANUNCIO);
  assert.match(anuncio.mensagem!, /limite de 3 perguntas a este anúncio em 24 horas/);
  assert.deepEqual(anuncio.caminho, { rotulo: "Ir para Mensagens", href: "/dashboard/mensagens" });
  assert.equal(recusaPorLimite("estourou", null)!.motivo, "limite_anuncio");
  const conta = recusaPorLimite("ok", "estourou")!;
  assert.equal(conta.motivo, "limite_conta");
  assert.equal(conta.mensagem, MSG_LIMITE_CONTA);
  assert.match(conta.mensagem!, /limite de 10 perguntas em 24 horas/);
  for (const [a, c] of [["erro", "ok"], ["ok", "erro"], ["erro", null], ["estourou", "erro"]] as const) {
    const d = recusaPorLimite(a, c)!;
    assert.equal(d.motivo, "limite_indisponivel", `${a}/${c}`);
    assert.equal(d.mensagem, MSG_LIMITE_INDISPONIVEL);
    assert.equal(d.pode, false);
  }
});

// Cerca 2: contactos disfarçados (os que o filtro do chat deixava passar — sonda de 12/12) são TAPADOS.
const DISFARCADOS: [string, RegExp][] = [
  ["Escreve para fulano arroba gmail ponto com", /fulano|gmail/],
  ["fulano [at] gmail [dot] com", /fulano|gmail/],
  ["fulano(arroba)gmail.com", /fulano|gmail/],
  ["fulano at gmail dot com", /fulano|gmail/],
  ["fulano @ gmail . com", /fulano|gmail/],
  ["meu insta é fulano.silva", /fulano/],
  ["me chama no telegram fulano_silva", /fulano/],
  ["instagram: fulanosilva", /fulanosilva/],
  ["zap trinta e quatro nove oito oito oito oito sete sete sete sete", /nove oito oito/],
  ["meu número: três quatro nove oito oito oito oito sete sete sete sete", /oito oito oito/],
  ["liga 34 nove 8888 sete sete sete sete", /8888/],
  ["me liga 34 98888-7777", /98888|7777/],
  ["fulano@gmail.com", /fulano/],
  ["wa.me/5534988887777", /5534988887777/],
  ["insta @fulano.silva", /fulano/],
];
test("R8 cerca 2: os contactos disfarçados saem tapados", () => {
  for (const [texto, vaza] of DISFARCADOS) {
    const t = taparContactosDaPergunta(texto);
    assert.doesNotMatch(t, vaza, `${texto} => ${t}`);
    assert.match(t, /\[contato protegido\]/, `${texto} => ${t}`);
  }
});

test("R9 cerca 2, controlo: perguntas normais passam intactas", () => {
  for (const texto of [
    "O condomínio tem academia? Aceita pet?",
    "São dois quartos e uma sala? O aluguel é 1500 reais por mês?",
    "Vou ficar de março a agosto, tudo bem? Somos 2 pessoas.",
    "O instagram do prédio mostra a piscina, ela está aberta?",
    "Fica a quantos minutos do metrô? Uns dez ou quinze?",
    "Tem garagem para um carro e uma moto?",
    "O apartamento é no terceiro andar, número 304?",
    "Trabalho at home, a internet é boa? E o ponto de ônibus?",
    "Fica a vinte e cinco minutos a pé? São cento e vinte metros quadrados?",
    "Vi no instagram ontem as fotos da varanda, é de frente?",
    "Achei pelo telegram ontem, ainda está livre?",
  ])
    assert.equal(taparContactosDaPergunta(texto), texto);
});
