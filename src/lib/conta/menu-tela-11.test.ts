import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { CANAIS_AVISO, HORARIO_SILENCIO, TIPOS_AVISO } from "./tela-notificacoes.ts";
import { DICA_EMAIL } from "../../config/dica-email-notificacoes.ts";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";

/*
  Menu, tela 11 (mockup menu-destinos-celular.html, ramo mockups): Conta › Notificações, as sobras por cima do #4697
  (o horário de silêncio). A tela já existia (/dashboard/notificacoes); aqui entra a forma do mockup: os canais primeiro
  (no aplicativo, WhatsApp, e-mail), depois os temas, a nota do silêncio e um só "Guardar" no fim, com o botão e a letra
  das telas do menu. Os textos que o mockup muda e que não são verdade hoje ficam como estão (Dúvidas do PR).
  Roda: node --test --experimental-strip-types src/lib/conta/menu-tela-11.test.ts
*/
const ler = (p: string) => readFileSync(new URL(`../../../${p}`, import.meta.url), "utf8");
const TELA = fonteSemComentarios(ler("src/components/account/tela-notificacoes.tsx"));
const pos = (s: string) => {
  const i = TELA.indexOf(s);
  assert.ok(i >= 0, `falta ${s}`);
  return i;
};

test("NT-1: a ordem do mockup — os canais, os temas, o silêncio e o Guardar, antes do 'Neste aparelho'", () => {
  const canais = pos('aria-labelledby="notif-canais-titulo"');
  const tipos = pos('aria-label="Tipos de aviso"');
  const silencio = pos('data-testid="notif-silencio"');
  const guardar = pos('data-testid="notif-salvar"');
  const aparelho = pos('data-testid="notif-neste-aparelho"');
  assert.ok(canais < tipos, "os canais antes dos temas");
  assert.ok(tipos < silencio, "os temas antes do silêncio");
  assert.ok(silencio < guardar, "o Guardar depois do silêncio: grava os canais e os temas de uma vez");
  assert.ok(guardar < aparelho, "o 'Neste aparelho' grava na hora, fora do Guardar");
  // Um só botão de gravar as preferências.
  assert.equal(TELA.match(/onClick=\{salvar\}/g)?.length, 1);
});

test("NT-2: os canais na ordem do mockup (no aplicativo, WhatsApp, e-mail); os dois temas do mockup no fim", () => {
  assert.deepEqual(
    CANAIS_AVISO.map((c) => c.canal),
    ["push", "whatsapp", "email"],
  );
  assert.deepEqual(
    TIPOS_AVISO.map((t) => t.categoria),
    ["mensagens", "lembretes", "sugestoes", "outros"],
  );
});

test("NT-3: o 'Guardar' do mockup, com o botão das telas do menu, e as mesmas travas de antes", () => {
  assert.match(TELA, /variant="fim"[^>]*onClick=\{salvar\}[^>]*disabled=\{salvando \|\| carregando\}[^>]*data-testid="notif-salvar"/);
  assert.match(TELA, /aria-hidden \/>\} Guardar\s*<\/Button>/);
  assert.doesNotMatch(TELA, /Salvar preferências/);
  assert.match(TELA, /"Preferências salvas\."/);
});

test("NT-4: a letra e as tintas do mockup nas linhas e nos títulos dos cartões", () => {
  assert.match(TELA, /import \{ COR_DO_FIM, LETRA_DO_FIM \} from "@\/components\/menu-unico\/tela-do-fim";/);
  const linha = TELA.slice(pos("function Linha("));
  assert.match(linha, /LETRA_DO_FIM\.rotulo/);
  assert.match(linha, /LETRA_DO_FIM\.apoio/);
  assert.match(linha, /COR_DO_FIM\.tinta/);
  assert.match(linha, /COR_DO_FIM\.apoio/);
  assert.doesNotMatch(linha, /text-lg|text-sm/);
  // Os cartões como os do mockup: borda e cantos de 12 px.
  assert.equal(TELA.match(/rounded-xl border border-line bg-white/g)?.length, 5);
  assert.match(TELA, /id="notif-canais-titulo" className=\{cn\("font-semibold", COR_DO_FIM\.tinta, LETRA_DO_FIM\.cartao\)\}/);
});

test("NT-5: os textos do mockup que não são verdade hoje não entram", () => {
  const textos = [...CANAIS_AVISO, ...TIPOS_AVISO].map((t) => `${t.titulo} ${t.texto}`).join(" ") + HORARIO_SILENCIO.texto + HORARIO_SILENCIO.nota;
  // O WhatsApp não é só para dinheiro e urgências (notify() manda quando quem chama passa o telefone); não há resumo das 9h.
  assert.doesNotMatch(textos, /dinheiro e urgências|resumo das 9h/);
  // A dica do e-mail continua a aprovada (E1161), à letra.
  assert.equal(CANAIS_AVISO.find((c) => c.canal === "email")!.texto, DICA_EMAIL);
  assert.doesNotMatch(TELA + textos, /\b(tu|teu|tua|teus|tuas|podes|recebes)\b/i);
});
