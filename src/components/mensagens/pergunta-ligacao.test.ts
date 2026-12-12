/*
  Mensagens, fatia 2 — onde as peças da pergunta entram (guardas de fonte):
  • a conversa (messages-client): as travas que a regra do envio devolve (documento e contacto vindo de resposta rápida)
    aparecem como "Envio travado." e o botão de enviar fica desligado até o texto mudar; a máscara do contacto escrito à
    mão (E585, "Enviar mesmo assim") não muda — a regra é do servidor (#4585), não desta tela;
  • o anúncio (property-detail): o formulário da pergunta da tela 10 — contexto, "A sua pergunta", a prévia do selo, o
    aviso de segurança e "Enviar a pergunta". A porta continua a mesma (requestLead "duvida").
  Roda: node --test --experimental-strip-types src/components/mensagens/pergunta-ligacao.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const conversa = readFileSync(new URL("../../app/(dashboard)/dashboard/mensagens/messages-client.tsx", import.meta.url), "utf8");
const anuncio = readFileSync(new URL("../../app/(public)/imoveis/[id]/property-detail.tsx", import.meta.url), "utf8");

test("PL-1 (tela 4): as travas da regra aparecem como 'Envio travado.' nos alvos de sempre", () => {
  // Com a flag LIGADA (o lab): a barra nova. Com ela desligada, o aviso de hoje (PL-5).
  assert.match(conversa, /\{docBloqueado && MENSAGENS_PERGUNTA_F2 && \(\s*<BarraEnvioTravado testid="mensagens-documento-bloqueado">\s*\{DOCUMENTO_BLOQUEADO\}/);
  assert.match(conversa, /\{rapidaBloqueada && MENSAGENS_PERGUNTA_F2 && <BarraEnvioTravado testid="resposta-rapida-bloqueada">\{MSG_CONTATO_BLOQUEADO\}<\/BarraEnvioTravado>\}/);
});

test("PL-2 (tela 4): com o envio travado o botão de enviar fica desligado; mexer no texto destrava", () => {
  assert.match(conversa, /const envioTravado = MENSAGENS_PERGUNTA_F2 && \(docBloqueado \|\| rapidaBloqueada\);/);
  assert.match(conversa, /disabled=\{envioTravado\}/);
  assert.match(conversa, /data-travado=\{envioTravado \? "1" : undefined\}/);
  assert.match(conversa, /setDraft\(e\.target\.value\);\s*if \(MENSAGENS_PERGUNTA_F2\) \{\s*setDocBloqueado\(false\);\s*setRapidaBloqueada\(false\);\s*\}/);
});

test("PL-3: a máscara do contacto escrito à mão continua a mesma (E585: o aviso com a prévia e 'Enviar mesmo assim')", () => {
  assert.match(conversa, /data-testid="aviso-antes-de-enviar"/);
  assert.match(conversa, /Enviar mesmo assim/);
});

test("PL-4 (tela 10): o formulário da pergunta no anúncio, na ordem do desenho", () => {
  const inicio = anuncio.indexOf("const composer = composeKind && (");
  const modal = anuncio.slice(inicio, anuncio.indexOf("// Candidatura em etapas", inicio));
  assert.ok(inicio > 0 && modal.length > 200, "achou o modal da pergunta");
  const ordem = [
    "{TITULO_PERGUNTA}",
    'data-testid="pergunta-contexto"',
    "{ROTULO_PERGUNTA}",
    "placeholder={MENSAGENS_PERGUNTA_F2 ? PLACEHOLDER_PERGUNTA",
    "<PreviaSeloDaPergunta nomeDono={property.owner?.name ?? property.ownerName} />",
    "{AVISO_SEGURANCA_PERGUNTA}",
    "BOTAO_ENVIAR_PERGUNTA",
  ];
  let ultimo = -1;
  for (const peca of ordem) {
    const i = modal.indexOf(peca);
    assert.ok(i > ultimo, `${peca} na ordem do desenho`);
    ultimo = i;
  }
  // O campo tem rótulo ligado (acessível) e o envio continua pelo requestLead "duvida" (a porta não muda).
  // O contexto é o anúncio e a cidade (tela 10: "Casa 3 quartos · Uberlândia").
  assert.match(modal, /data-testid="pergunta-contexto">\s*\{contextoDaPergunta\(property\.title, property\.city\)\}\s*<\/p>/);
  assert.match(modal, /<label htmlFor="pergunta-texto"/);
  assert.match(modal, /id=\{MENSAGENS_PERGUNTA_F2 \? "pergunta-texto" : undefined\}/);
  assert.match(modal, /await handleLead\(composeKind, composeText\)/);
});

test("PL-5 (Pista 3 #4612, a porta): com a flag DESLIGADA ficam o modal 'Tirar uma dúvida' e o compositor de hoje", () => {
  const inicio = anuncio.indexOf("const composer = composeKind && (");
  const modal = anuncio.slice(inicio, anuncio.indexOf("// Candidatura em etapas", inicio));
  // Cada peça nova só existe no ramo LIGADO; o ramo desligado tem o texto de hoje, palavra por palavra.
  assert.match(modal, /\{MENSAGENS_PERGUNTA_F2 \? \(\s*<>\s*<h3[^>]*>\{TITULO_PERGUNTA\}<\/h3>[\s\S]*?\) : \(\s*<h3 className="font-title text-lg font-semibold text-ink">\s*Tirar uma dúvida\s*<\/h3>\s*\)\}/);
  assert.match(modal, /\{MENSAGENS_PERGUNTA_F2 \? \(\s*<label htmlFor="pergunta-texto"[^>]*>\s*\{ROTULO_PERGUNTA\}\s*<\/label>\s*\) : \(\s*<p className="mt-1 text-sm text-muted">\s*Escreva sua pergunta sobre o imóvel\. O proprietário responde pela plataforma\.\s*<\/p>\s*\)\}/);
  assert.match(modal, /placeholder=\{MENSAGENS_PERGUNTA_F2 \? PLACEHOLDER_PERGUNTA : "Ex\.: O condomínio tem academia\? Aceita 2 pessoas\?"\}/);
  assert.match(modal, /\{MENSAGENS_PERGUNTA_F2 \? \(\s*<>\s*<div className="mt-3">\s*<PreviaSeloDaPergunta[\s\S]*?\{AVISO_SEGURANCA_PERGUNTA\}[\s\S]*?\) : \(\s*<p className="mt-1 flex items-center gap-1 text-xs text-muted">\s*<ShieldCheck className="h-3\.5 w-3\.5 text-sage" \/> Não compartilhe telefone ou e-mail —\s*a conversa segue toda pela plataforma\.\s*<\/p>\s*\)\}/);
  assert.match(modal, /MENSAGENS_PERGUNTA_F2 \? BOTAO_ENVIAR_PERGUNTA : "Enviar"/);
  // A prévia do selo ("O que … vai ver") só existe no ramo ligado: nunca promete ao dono o que ele não vê (defeito 2).
  assert.equal(modal.split("<PreviaSeloDaPergunta").length - 1, 1);
  // Conversa: os avisos de hoje, com os alvos de sempre, no ramo desligado.
  assert.match(conversa, /\{docBloqueado && !MENSAGENS_PERGUNTA_F2 && \(\s*<p role="alert" className="border-t border-amber-200 bg-amber-50 px-4 py-2 text-xs text-amber-800" data-testid="mensagens-documento-bloqueado">\s*\{DOCUMENTO_BLOQUEADO\}/);
  assert.match(conversa, /\{rapidaBloqueada && !MENSAGENS_PERGUNTA_F2 && \(\s*<p role="alert" className="border-t border-amber-200 bg-amber-50 px-4 py-2 text-xs text-amber-800" data-testid="resposta-rapida-bloqueada">\s*\{MSG_CONTATO_BLOQUEADO\}\s*<\/p>\s*\)\}/);
});

test("PL-6: a flag é OFF por omissão (sem a variável, desligada) e o laboratório liga-a nos dois fluxos", async () => {
  delete process.env.NEXT_PUBLIC_MENSAGENS_PERGUNTA_F2;
  const { MENSAGENS_PERGUNTA_F2 } = await import(`../../lib/flags.ts?sem=${Date.now()}`);
  assert.equal(MENSAGENS_PERGUNTA_F2, false);
  const flags = readFileSync(new URL("../../lib/flags.ts", import.meta.url), "utf8");
  assert.match(flags, /export const MENSAGENS_PERGUNTA_F2 = process\.env\.NEXT_PUBLIC_MENSAGENS_PERGUNTA_F2 === "on";/);
  for (const wf of ["lab-critico.yml", "laboratorio.yml"]) {
    const y = readFileSync(new URL(`../../../.github/workflows/${wf}`, import.meta.url), "utf8");
    assert.match(y, /NEXT_PUBLIC_MENSAGENS_PERGUNTA_F2: "on"/, `${wf} liga a flag (os specs da fatia 2 provam o desenho novo)`);
  }
});
