/*
  Proposta e contrato, fatia 1: a proposta (mockups aprovados de 12/12/2026, celular e computador; ordem do Gerente).
  Renderiza as telas REAIS (proposta-detalhe.tsx e a prévia) pelo harness do E722 (dublês só nas bordas) e confere as
  regras puras de telas-proposta.ts:
    P1  o prazo da resposta: horas para cima até 48 h, depois dias; passado = nada (telas 2, 3 e 11);
    P2  proposta enviada (tela 2): o dono que espera vê "Proposta enviada", "À espera da resposta · faltam N horas" e
        "O que foi proposto", e a conversa ("Ver na conversa");
    P3  receber a proposta (tela 3): a moradora vê "A sua proposta", "Responde em até…", "Quanto fica, tudo à vista", a
        conversa protegida pela frase única (telefone, e-mail e redes nunca são trocados) e "Aceitar a proposta";
    P4  o aceite (tela 4): "Aceitar" abre o resumo — casa, período, total por mês e "Na entrada" (1.º pagamento + caução);
        só "Confirmar o aceite" aceita;
    P5  a contraproposta recebida (tela 11): "<nome> contrapropôs", "A oferta", e a proposta anterior por extenso;
    P6  a proposta expirada (tela 12): o dono vê o que aconteceu e "Reenviar a proposta" (a montagem com os valores dela);
        a moradora não;
    P7  a prévia (tela 14): "É assim que <nome> vai ver", com os valores renderizados pelo MESMO componente da proposta
        recebida; "Está certo, enviar" e "Voltar e ajustar";
    P8  a montagem (tela 1): o pedido, a nota dos valores guardados no aceite, e o envio só pela prévia;
    P9  o servidor: reenviar lê só a proposta EXPIRADA deste interessado e deste dono; a conversa é a das Mensagens.
  Roda: node --test src/lib/propostas/proposta-contrato-f1.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { proposta, renderizar, textoDe, TERMOS_BASE } from "./e722-tela-harness/proposta.ts";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";
import { CONTATO_NUNCA_TROCADO } from "../../config/textos-regulados.ts";
import { calcularTotais } from "./regras.ts";

const T = await import("./telas-proposta.ts");
const { renderToStaticMarkup } = await import("react-dom/server");
const { createElement } = await import("react");
const Detalhe = await import("../../app/(dashboard)/dashboard/propostas/[id]/proposta-detalhe.tsx");

const H = 3_600_000;
const AGORA = Date.parse("2026-12-12T12:00:00Z");
const CONVERSA = "/dashboard/mensagens?conversa=11111111-0000-5000-8000-000000000001";
const emHoras = (h: number) => new Date(Date.now() + h * H).toISOString();
const ler = (p: string) => fonteSemComentarios(readFileSync(p, "utf8"));
const DETALHE = "src/app/(dashboard)/dashboard/propostas/[id]/proposta-detalhe.tsx";
const MONTAGEM = "src/app/(dashboard)/dashboard/orcamentos/nova/montagem-proposta.tsx";

test("P1 o prazo da resposta: horas para cima até 48 h, depois dias; passado ou ilegível = nada", () => {
  const em = (h: number) => new Date(AGORA + h * H).toISOString();
  assert.deepEqual(T.prazoDaResposta(em(23 + 10 / 60), AGORA), { horas: 24, texto: "24 horas" });
  assert.deepEqual(T.prazoDaResposta(em(0.2), AGORA), { horas: 1, texto: "1 hora" });
  assert.deepEqual(T.prazoDaResposta(em(48), AGORA), { horas: 48, texto: "48 horas" });
  assert.deepEqual(T.prazoDaResposta(em(49), AGORA), { horas: 49, texto: "3 dias" });
  assert.equal(T.prazoDaResposta(em(-1), AGORA), null);
  assert.equal(T.prazoDaResposta(em(0), AGORA), null);
  assert.equal(T.prazoDaResposta("lixo", AGORA), null);
  assert.equal(T.prazoDaResposta(null, AGORA), null);
  // Asserção alterada (coordenador, 15/12: o verificador de português proíbe "à espera"; o texto diz "aguardando").
  assert.equal(T.pilulaDoPrazo({ validaAte: em(23), agoraMs: AGORA, minhaVez: false }), "Aguardando a resposta · faltam 23 horas");
  // Asserção alterada (coordenador, 15/12: o verificador de português proíbe "à espera"; o texto diz "aguardando").
  assert.equal(T.pilulaDoPrazo({ validaAte: em(0.5), agoraMs: AGORA, minhaVez: false }), "Aguardando a resposta · falta 1 hora");
  assert.equal(T.pilulaDoPrazo({ validaAte: em(23), agoraMs: AGORA, minhaVez: true }), "Responde em até 23 horas");
  assert.equal(T.pilulaDoPrazo({ validaAte: em(-2), agoraMs: AGORA, minhaVez: true }), null);
});

test("P2 proposta enviada (tela 2): título, prazo de quem espera, 'O que foi proposto' e a conversa", () => {
  const t = textoDe(renderizar({ ...proposta({ papel: "owner", status: "enviada" }), validaAte: emHoras(22.5), conversaUrl: CONVERSA } as never));
  assert.ok(t.includes("Proposta enviada"), t.slice(0, 300));
  // Asserção alterada (coordenador, 15/12: o verificador de português proíbe "à espera"; o texto diz "aguardando").
  assert.ok(t.includes("Aguardando a resposta · faltam 23 horas"), t.slice(0, 400));
  assert.ok(t.includes("O que foi proposto"));
  const html = renderizar({ ...proposta({ papel: "owner", status: "enviada" }), validaAte: emHoras(22.5), conversaUrl: CONVERSA } as never);
  assert.match(html, new RegExp(`href="${CONVERSA.replace(/[?]/g, "\\?")}"[^>]*data-testid="proposta-ver-conversa"[^>]*>Ver na conversa`));
});

test("P3 receber a proposta (tela 3): tudo à vista, o prazo de quem responde, a conversa protegida e 'Aceitar a proposta'", () => {
  const view = { ...proposta({ papel: "tenant", status: "vista", termos: { limpezaUnica: 250 } }), validaAte: emHoras(23), podeResponder: true, conversaUrl: CONVERSA };
  const html = renderizar(view as never);
  const t = textoDe(html);
  for (const s of ["A sua proposta", "Responde em até 23 horas", "Quanto fica, tudo à vista", "Aceitar a proposta", "Tirar dúvidas na conversa"]) assert.ok(t.includes(s), `${s}: ${t.slice(0, 500)}`);
  assert.ok(t.includes(`Conversa protegida, para os dois lados: ${CONTATO_NUNCA_TROCADO}. A conversa fica toda dentro da Viva.`));
  assert.doesNotMatch(t, /antes do aceite/, "nada sugere que o contato se troca depois do aceite (E445/E785)");
  assert.doesNotMatch(html, /proposta-confirmar-aceite-painel/, "o resumo do aceite só abre ao carregar em Aceitar");
});

test("P4 o aceite (tela 4): o resumo (casa, período, total por mês, na entrada) e só o confirmar aceita", () => {
  const termos = { ...TERMOS_BASE, limpezaUnica: 250 };
  const v = { versao: 1, autor: "owner", termos, totais: calcularTotais(termos), pessoas: 1, mensagem: null, criadaEm: "", mudou: [] };
  const html = renderToStaticMarkup(createElement(Detalhe.ConfirmarAceite, { v: v as never, casa: "Apto Centro", papel: "tenant", enviando: false, onConfirmar() {}, onVoltar() {} }));
  const t = textoDe(html);
  for (const s of ["Confirmar o aceite", "Leia o resumo. É isto que entra no contrato.", "Casa Apto Centro", "Período 180 dias", T.TEXTO_AO_ACEITAR]) assert.ok(t.includes(s), `${s}: ${t}`);
  assert.ok(t.includes("Total por mês (com contas) R$ 3.650 "), t);
  assert.ok(t.includes("Na entrada R$ 3.900 + caução R$ 9.000 "), "3.650 + preparo 250; a caução da estadia (a mesma da proposta)");
  assert.match(html, /data-testid="proposta-confirmar-aceite"/);
  const fonte = ler(DETALHE);
  assert.equal(fonte.split('enviar({ acao: "aceitar" })').length - 1, 1, "um só caminho aceita");
  assert.match(fonte, /<ConfirmarAceite [^>]*onConfirmar=\{\(\) => enviar\(\{ acao: "aceitar" \}\)\}/, "e é o do resumo");
  assert.match(fonte, /onClick=\{\(\) => setModo\(modo === "confirmar" \? "nada" : "confirmar"\)\}[^>]*data-testid="proposta-aceitar"/, "Aceitar só abre o resumo");
});

test("P5 a contraproposta recebida (tela 11): '<nome> contrapropôs', 'A oferta' e a proposta anterior", () => {
  const base = proposta({ papel: "owner", status: "contraproposta" });
  const v1 = base.atual;
  const t2 = { ...TERMOS_BASE, valorBase: 2800 };
  const v2 = { ...v1, versao: 2, autor: "tenant", termos: t2, totais: calcularTotais(t2) };
  const view = { ...base, versoes: [v1, v2], atual: v2, versaoAtual: 2, vez: "owner", podeResponder: true, validaAte: emHoras(10), conversaUrl: CONVERSA };
  const t = textoDe(renderizar(view as never));
  assert.ok(t.includes("Morador contrapropôs"), t.slice(0, 300));
  assert.ok(t.includes("A oferta"));
  assert.ok(t.includes("A sua proposta era R$ 3.650 por mês · 180 dias (6 meses)."), t);
  assert.ok(t.includes("Aceitar a contraproposta"));
  assert.ok(t.includes("Responde em até 10 horas"));
  // Sem contraproposta (a 1.ª versão, à espera), não há "proposta anterior".
  assert.doesNotMatch(textoDe(renderizar({ ...base, status: "enviada", validaAte: emHoras(10) } as never)), /A sua proposta era/);
});

test("P6 a proposta expirada (tela 12): o dono vê o que aconteceu e reenviar; a moradora não", () => {
  const view = { ...proposta({ papel: "owner", status: "expirada" }), conversaUrl: CONVERSA };
  const html = renderizar(view as never);
  const t = textoDe(html);
  assert.ok(t.includes(T.TEXTO_EXPIRADA_DONO));
  assert.ok(t.includes(T.TEXTO_REENVIAR));
  const href = T.hrefReenviar({ leadId: view.leadId, propostaId: view.id }).replace(/&/g, "&amp;");
  assert.ok(html.includes(`href="${href}" data-testid="proposta-reenviar">Reenviar a proposta`), html.slice(html.indexOf("proposta-reenviar") - 200, html.indexOf("proposta-reenviar") + 80));
  assert.ok(t.includes("Falar com Morador Teste"));
  // Asserção alterada (coordenador, 15/12: o verificador de português proíbe "à espera"; o texto diz "aguardando").
  assert.doesNotMatch(t, /Proposta enviada|Aguardando a resposta/, "fechada: sem título nem prazo de quem espera");
  const morador = textoDe(renderizar({ ...proposta({ papel: "tenant", status: "expirada" }), conversaUrl: CONVERSA } as never));
  assert.doesNotMatch(morador, /Reenviar a proposta/);
  assert.equal(T.hrefReenviar({ leadId: "l 1", propostaId: "p&2" }), "/dashboard/orcamentos/nova?interessado=l%201&de=p%262");
});

test("P7 a prévia (tela 14): o mesmo componente da proposta recebida, e os dois botões", async () => {
  const Previa = await import("../../components/propostas/previa-da-proposta.tsx");
  const termos = { ...TERMOS_BASE, limpezaUnica: 250 };
  const html = renderToStaticMarkup(createElement(Previa.PreviaDaProposta, { nome: "Marina Costa", termos: termos as never, pessoas: 2, enviando: false, onEnviar() {}, onVoltar() {} }));
  const t = textoDe(html);
  assert.ok(t.includes("É assim que Marina Costa vai ver"), t.slice(0, 200));
  assert.ok(t.includes("Quanto fica, tudo à vista"));
  assert.ok(t.includes(T.textoChegaNaConversa("Marina Costa")));
  const valores = renderToStaticMarkup(createElement(Detalhe.Valores, { v: Previa.versaoDaPrevia(termos as never, 2) as never }));
  assert.ok(html.includes(valores), "os valores da prévia são, byte a byte, os da proposta recebida");
  assert.ok(textoDe(valores).includes("R$ 3.650"));
  assert.match(html, /data-testid="enviar-proposta">[^<]*Está certo, enviar/);
  assert.match(html, /data-testid="previa-voltar">Voltar e ajustar/);
});

test("P8 a montagem (tela 1): o pedido, os valores guardados no aceite, e o envio só pela prévia", () => {
  const m = ler(MONTAGEM);
  assert.match(m, /<form onSubmit=\{abrirPrevia\}/, "o formulário abre a prévia");
  assert.match(m, /data-testid="ver-previa"/);
  assert.match(m, /Ver como \{dados\.interessado\} vai ver/);
  assert.equal(m.split("enviarProposta(").length - 1, 1, "um só envio");
  const corpoEnviar = m.slice(m.indexOf("async function enviar()"), m.indexOf("const diasMin"));
  assert.match(corpoEnviar, /enviarProposta\(/, "o envio está em enviar()");
  assert.match(m, /<PreviaDaProposta [^>]*onEnviar=\{enviar\}/, "e enviar() só é chamado pela prévia");
  assert.doesNotMatch(m, /onSubmit=\{enviar\}/);
  assert.match(m, /data-testid="proposta-pedido"/);
  assert.match(m, /O pedido de \$\{dados\.interessado\}/);
  assert.match(m, /\{TEXTO_VALORES_NO_ACEITE\}/);
  assert.equal(T.TEXTO_VALORES_NO_ACEITE, "Estes valores ficam guardados no aceite. Se o anúncio mudar depois, esta proposta não muda.");
});

test("P9 o servidor: reenviar lê só a proposta expirada deste interessado e deste dono; a conversa é a das Mensagens", () => {
  const a = ler("src/lib/data/propostas-actions.ts");
  const ini = a.indexOf("async function termosDaPropostaExpirada(");
  assert.ok(ini > 0);
  const corpo = a.slice(ini, a.indexOf("\n}\n", ini));
  for (const f of [/\.eq\("id", o\.propostaId\)/, /\.eq\("lead_id", o\.leadId\)/, /\.eq\("owner_id", o\.donoId\)/, /\.eq\("status", "expirada"\)/]) assert.match(corpo, f);
  assert.match(corpo, /if \(error\) throw/, "falha de leitura lança");
  assert.match(a, /export async function dadosNovaProposta\(leadId: string, de\?: string \| null\)/);
  assert.match(a, /const daExpirada = de \? await termosDaPropostaExpirada\(s\.admin, \{ propostaId: de, leadId, donoId: s\.user\.id \}\) : null;/);
  assert.match(a, /dataEntrada: daExpirada\.dataEntrada > hojeBR\(\) \? daExpirada\.dataEntrada : entrada/, "entrada passada vira a de hoje+1");
  assert.match(a, /conversaUrl: urlDaConversa\(idConversa\(p\.tenant_id, p\.owner_id, p\.property_id\)\)/, "a mesma conversa onde o cartão chega");
  assert.match(ler("src/app/(dashboard)/dashboard/orcamentos/nova/page.tsx"), /dadosNovaProposta\(interessado, de \?\? null\)/);
});
