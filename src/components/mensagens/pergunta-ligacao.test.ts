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
  assert.match(conversa, /\{docBloqueado && \(\s*<BarraEnvioTravado testid="mensagens-documento-bloqueado">\s*\{DOCUMENTO_BLOQUEADO\}/);
  assert.match(conversa, /\{rapidaBloqueada && <BarraEnvioTravado testid="resposta-rapida-bloqueada">\{MSG_CONTATO_BLOQUEADO\}<\/BarraEnvioTravado>\}/);
  assert.doesNotMatch(conversa, /<p role="alert"[^>]*data-testid="(mensagens-documento-bloqueado|resposta-rapida-bloqueada)"/);
});

test("PL-2 (tela 4): com o envio travado o botão de enviar fica desligado; mexer no texto destrava", () => {
  assert.match(conversa, /const envioTravado = docBloqueado \|\| rapidaBloqueada;/);
  assert.match(conversa, /disabled=\{envioTravado\}/);
  assert.match(conversa, /data-travado=\{envioTravado \? "1" : undefined\}/);
  assert.match(conversa, /setDraft\(e\.target\.value\);\s*setDocBloqueado\(false\);\s*setRapidaBloqueada\(false\);/);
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
    "placeholder={PLACEHOLDER_PERGUNTA}",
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
  assert.match(modal, /id="pergunta-texto"/);
  assert.match(modal, /await handleLead\(composeKind, composeText\)/);
  assert.doesNotMatch(modal, /Tirar uma dúvida/);
});
