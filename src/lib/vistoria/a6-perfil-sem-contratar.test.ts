/*
  A6 (ranking do embaraço; coordenador 03/12, ordem do Gerente 04/12) — enquanto não há caminho para contratar uma
  avaliação (o serviço não abriu no pré-lançamento), o perfil do avaliador deixa de convidar a contratar: o "Novo na Viva"
  diz só que ainda não há avaliações. E a página de credenciamento liga a um perfil publicado (o Zeus não achava "link
  para o perfil na página de credenciamento"), escolhido pela MESMA regra de visibilidade da vitrine (fontesDaVitrine) —
  nunca uma conta de teste, nunca um número escrito à mão; sem perfil (ou leitura falhada), sem ligação.
  Roda: node --test src/lib/vistoria/a6-perfil-sem-contratar.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { TEXTO_NOVO_NA_VIVA, perfilDeExemplo, type FonteAvaliador } from "./vitrine-avaliadores.ts";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";

const fonte = (numero: string, extra: Partial<FonteAvaliador> = {}): FonteAvaliador => ({
  numero, nome: "X", cidade: "Uberlândia", selo: null, avaliacoesFeitas: 0, notaConduta: null, contaTeste: false, fotoUrl: null, ...extra,
});

test("A6: o 'Novo na Viva' não convida a contratar", () => {
  assert.equal(TEXTO_NOVO_NA_VIVA, "Este avaliador ainda não tem avaliações.");
  assert.doesNotMatch(TEXTO_NOVO_NA_VIVA, /contrat/i);
});

test("A6: nenhum texto do perfil público convida a contratar", () => {
  const perfil = readFileSync(new URL("../../app/(public)/avaliadores/[numero]/page.tsx", import.meta.url), "utf8");
  // O ajudante único (E1164): nada de cópia à mão do "tira comentários".
  assert.doesNotMatch(fonteSemComentarios(perfil), /[Cc]ontrat(e|ar|ação)/);
});

test("A6: o perfil de exemplo — o primeiro publicado que não é conta de teste, pela ordem do número", () => {
  assert.equal(perfilDeExemplo([fonte("UDI-007"), fonte("UDI-003"), fonte("UDI-001", { contaTeste: true })]), "UDI-003");
  assert.equal(perfilDeExemplo([fonte("UDI-001", { contaTeste: true })]), null);
  assert.equal(perfilDeExemplo([]), null);
});

test("A6: a página de credenciamento liga ao perfil pela regra da vitrine; leitura falhada = sem ligação", () => {
  const p = readFileSync(new URL("../../app/(public)/parceiros/avaliadores/page.tsx", import.meta.url), "utf8");
  assert.match(p, /import \{ fontesDaVitrine \} from "@\/lib\/vistoria\/vitrine-servidor";/);
  assert.match(p, /await fontesDaVitrine\(admin\)\.then\(perfilDeExemplo\)\.catch\(\(\) => null\)/);
  assert.match(p, /\{exemplo && \(/);
  assert.match(p, /href=\{`\/avaliadores\/\$\{exemplo\}`\}/);
  assert.match(p, /data-testid="recrutamento-perfil-exemplo"/);
  // W8 (mordida da Pista 3): a ligação é ligação de texto — um <Link> sublinhado dentro do bloco, nunca um botão
  // (ButtonLink/Button) nem um fundo cheio; o único botão cheio da página continua a ser o do topo.
  const bloco = p.slice(p.indexOf('data-testid="recrutamento-perfil-exemplo"'), p.indexOf("</p>", p.indexOf('data-testid="recrutamento-perfil-exemplo"')));
  assert.match(bloco, /<Link href=\{`\/avaliadores\/\$\{exemplo\}`\} className="[^"]*\bunderline\b[^"]*"/);
  assert.doesNotMatch(bloco, /ButtonLink|<Button\b|variant=|\bbg-(?!transparent)[\w-]+|\brounded-(?:full|lg|xl)\b/);
  assert.equal((fonteSemComentarios(p).match(/variant="primary"/g) ?? []).length, 1, "um só botão cheio (o do topo)");
  // Nenhum número de avaliador escrito à mão na página.
  assert.doesNotMatch(p, /[A-Z]{3}-\d{3}/);
});
