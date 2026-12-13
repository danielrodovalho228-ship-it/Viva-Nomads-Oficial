// Minha conta F2 — identidade e confiança (mockup minha-conta, telas 3 e 10 a 13). Regras puras.
import { test } from "node:test";
import assert from "node:assert/strict";
import { conteudoDaTela, contatosDaTela, telaDaIdentidade, TEXTO_SO_O_RESULTADO, HREF_CONFIRMAR } from "./identidade-e-confianca.ts";
import { HREF_IDENTIDADE } from "./minha-conta.ts";

const e = (estado: string, extra: Record<string, unknown> = {}) =>
  ({ estado, texto: "", validoAte: null, vencidaEm: null, acao: null, ...extra }) as Parameters<typeof telaDaIdentidade>[0];

test("IC-1 a tela pelo estado: confirmada (laudo ou equipa), recusada, em análise, expirada, por confirmar; sem leitura nunca vira 'por confirmar'", () => {
  assert.equal(telaDaIdentidade(e("confirmada"), "verificada"), "confirmada");
  assert.equal(telaDaIdentidade(e("conferida_equipe"), "verificada"), "confirmada");
  assert.equal(telaDaIdentidade(e("em_breve"), "recusada"), "recusada");
  assert.equal(telaDaIdentidade(e("vencida"), "em_conferencia"), "em_analise");
  assert.equal(telaDaIdentidade(e("em_breve"), "em_conferencia"), "em_analise");
  assert.equal(telaDaIdentidade(e("vencida"), "nao_enviada"), "expirada");
  assert.equal(telaDaIdentidade(e("em_breve"), "nao_enviada"), "por_confirmar");
  assert.equal(telaDaIdentidade(e("simulavel"), "nao_enviada"), "por_confirmar");
  assert.equal(telaDaIdentidade(null, "nao_enviada"), "sem_leitura");
  assert.equal(telaDaIdentidade(e("em_breve"), null), "sem_leitura");
  assert.equal(telaDaIdentidade(e("indisponivel"), "nao_enviada"), "sem_leitura");
});

test("IC-2 confirmada: pela CAF com a validade, ou pela equipa; sem botão", () => {
  const c = conteudoDaTela("confirmada", e("confirmada", { validoAte: "2027-11-20T12:00:00Z" }));
  assert.equal(c.titulo, "Identidade e confiança");
  assert.deepEqual(c.cartao, { rotulo: "Identidade confirmada", detalhe: "Documento e selfie, pela CAF. Vale 12 meses, até novembro de 2027.", selo: "Confirmada", ok: true });
  assert.equal(c.acao, null);
  assert.equal(c.falarComAViva, false);
  assert.equal(conteudoDaTela("confirmada", e("conferida_equipe")).cartao.detalhe, "Conferida pela equipe da Viva.");
});

test("IC-3 por confirmar: o que já pode fazer, e a porta de hoje para confirmar", () => {
  const c = conteudoDaTela("por_confirmar", e("em_breve"));
  assert.deepEqual(c.cartao, { rotulo: "Identidade", detalhe: "Ainda não confirmada.", selo: "Por confirmar", ok: false });
  assert.deepEqual(c.blocos[0], { titulo: "O que pode fazer já", texto: "Procurar, ver anúncios, guardar favoritos e falar com a Viva. Quase tudo." });
  assert.deepEqual(c.acao, { texto: "Confirmar a minha identidade", href: HREF_CONFIRMAR });
  assert.equal(HREF_CONFIRMAR, "/dashboard/verificacao");
});

test("IC-4 em análise: título próprio, sem botão de confirmar, com a ajuda", () => {
  const c = conteudoDaTela("em_analise", e("em_breve"));
  assert.equal(c.titulo, "Identidade em análise");
  assert.equal(c.cartao.selo, "Em análise");
  assert.equal(c.acao, null);
  assert.equal(c.falarComAViva, true);
  assert.match(c.blocos.map((b) => b.texto).join(" "), /Pode procurar, guardar favoritos e preparar o seu pedido\./);
});

test("IC-5 expirada (com a data) e recusada: renovar ou tentar de novo, e a ajuda na recusa", () => {
  const x = conteudoDaTela("expirada", e("vencida", { vencidaEm: "2026-11-20T12:00:00Z" }));
  assert.deepEqual(x.cartao, { rotulo: "Identidade", detalhe: "A confirmação venceu em novembro de 2026.", selo: "Expirada", ok: false });
  assert.deepEqual(x.acao, { texto: "Renovar a identidade", href: HREF_CONFIRMAR });
  assert.match(x.blocos[0].texto, /pedidos, conversas e contratos não se perdem/);
  const r = conteudoDaTela("recusada", e("em_breve"));
  assert.equal(r.cartao.selo, "Recusada");
  assert.deepEqual(r.acao, { texto: "Tentar outra vez", href: HREF_CONFIRMAR });
  assert.equal(r.falarComAViva, true);
  assert.match(r.blocos[0].texto, /foto escura ou documento vencido/);
});

test("IC-6 sem leitura: diz que não leu, sem estado inventado nem botão", () => {
  const c = conteudoDaTela("sem_leitura", null);
  assert.deepEqual(c.cartao, { rotulo: "Identidade", detalhe: "Não foi possível ler a identidade agora. Tente de novo daqui a pouco.", selo: null, ok: false });
  assert.equal(c.acao, null);
});

test("IC-7 os contactos: verificado ou por verificar; sem leitura do telefone, nada se afirma", () => {
  assert.deepEqual(contatosDaTela({ email: "m@x.co", emailVerificado: true, telefone: "(34) 90000-0000", telefoneVerificado: true }), [
    { chave: "email", rotulo: "E-mail verificado", detalhe: "m@x.co", selo: "Verificado", ok: true },
    { chave: "telefone", rotulo: "Telefone verificado", detalhe: "(34) 90000-0000", selo: "Verificado", ok: true },
  ]);
  const [em, tel] = contatosDaTela({ email: "m@x.co", emailVerificado: false, telefone: "", telefoneVerificado: null });
  assert.deepEqual(em, { chave: "email", rotulo: "E-mail", detalhe: "m@x.co", selo: "Por verificar", ok: false });
  assert.deepEqual(tel, { chave: "telefone", rotulo: "Telefone", detalhe: "Não informado", selo: null, ok: false });
  // Com número, mas a leitura do celular falhou: nem "verificado" nem "por verificar".
  assert.deepEqual(contatosDaTela({ email: "", emailVerificado: false, telefone: "(34) 90000-0000", telefoneVerificado: null })[1], {
    chave: "telefone", rotulo: "Telefone", detalhe: "(34) 90000-0000", selo: null, ok: false,
  });
});

test("IC-8 a porta da identidade passa a ser a tela própria; o rodapé diz só o que a Viva guarda", () => {
  assert.equal(HREF_IDENTIDADE, "/dashboard/conta/identidade");
  assert.equal(TEXTO_SO_O_RESULTADO, "A Viva guarda só o resultado da confirmação de identidade, não as fotos do documento nem a selfie.");
});
