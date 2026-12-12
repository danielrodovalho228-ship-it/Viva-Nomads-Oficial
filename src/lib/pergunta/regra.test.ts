/*
  E1455 — a regra pura da pergunta do anúncio (regra.ts): só a CAF confirmada conta, a ordem das recusas, os caminhos
  e o estado de confiança sem contacto.
  Roda: node --test src/lib/pergunta/regra.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { blocoConfianca, confiancaDeQuemPergunta, decidirPergunta, identidadeCaf, MSG_PERGUNTA_CAF_VENCIDA, MSG_PERGUNTA_SEM_CAF } from "./regra.ts";

const ok = { estado: "confirmada" } as const;
const URL = "/auth?motivo=mensagem&redirect=%2Fimoveis%2Fx";
const decide = (dono: string, quem: string) =>
  decidirPergunta({ logado: true, urlEntrar: URL, proprioAnuncio: false, identidades: { proprietario: { estado: dono as never }, quemPergunta: { estado: quem as never } } });

test("R1 só a identidade CONFIRMADA PELA CAF conta: vencida, simulável, conferida pela equipa, em breve e indisponível não", () => {
  assert.equal(identidadeCaf(ok), true);
  for (const e of ["vencida", "simulavel", "conferida_equipe", "em_breve", "indisponivel"]) assert.equal(identidadeCaf({ estado: e as never }), false, e);
  assert.equal(identidadeCaf(null), false);
});

test("R2 a ordem: sessão → próprio anúncio → leitura → proprietário → quem pergunta", () => {
  assert.equal(decidirPergunta({ logado: false, urlEntrar: URL, proprioAnuncio: true, identidades: null }).motivo, "sem_sessao");
  assert.equal(decidirPergunta({ logado: true, urlEntrar: URL, proprioAnuncio: true, identidades: null }).motivo, "proprio_anuncio");
  assert.equal(decidirPergunta({ logado: true, urlEntrar: URL, proprioAnuncio: false, identidades: null }).motivo, "identidade_sem_leitura");
  assert.equal(decide("em_breve", "em_breve").motivo, "proprietario_sem_caf", "com os dois sem a CAF, não manda quem pergunta confirmar a sua");
  assert.equal(decide("confirmada", "em_breve").motivo, "quem_pergunta_sem_caf");
  assert.deepEqual(decide("confirmada", "confirmada"), { pode: true, motivo: null, mensagem: null, caminho: null });
});

test("R3 os caminhos: entrar volta ao anúncio; sem a CAF, confirmar; vencida, confirmar de novo; o proprietário, nenhum", () => {
  assert.deepEqual(decidirPergunta({ logado: false, urlEntrar: URL, proprioAnuncio: false, identidades: null }).caminho, { rotulo: "Entrar", href: URL });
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

test("R5 confiança incompleta: telefone só com uma das confirmações não conta; sem CAF, checagens por fazer", () => {
  const c = confiancaDeQuemPergunta({ identidade: { estado: "vencida", validoAte: null }, emailConfirmadoEm: null, telefoneConfirmadoEm: "x", telefoneVerificadoEm: null, agora });
  assert.deepEqual(c.linhas, ["Identidade não confirmada pela CAF", "E-mail não verificado", "Telefone não verificado", "Checagens regulares por fazer"]);
  assert.equal(c.identidadeValidaAte, null);
  const passado = confiancaDeQuemPergunta({ identidade: { estado: "confirmada", validoAte: "2026-12-01T00:00:00Z" }, emailConfirmadoEm: "x", telefoneConfirmadoEm: "x", telefoneVerificadoEm: "x", agora });
  assert.equal(passado.checagensEmDia, false, "validade no passado: por fazer");
});

test("R6 o bloco do aviso traz as linhas e mais nada", () => {
  const c = confiancaDeQuemPergunta({ identidade: { estado: "confirmada", validoAte: null }, emailConfirmadoEm: "x", telefoneConfirmadoEm: null, telefoneVerificadoEm: null, agora });
  const b = blocoConfianca(c);
  assert.equal(b.texto, "Quem pergunta:\n• Identidade confirmada pela CAF\n• E-mail verificado\n• Telefone não verificado\n• Checagens regulares em dia");
  assert.match(b.html, /<li>Identidade confirmada pela CAF<\/li><li>E-mail verificado<\/li>/);
});
