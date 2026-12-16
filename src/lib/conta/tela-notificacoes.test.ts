/*
  A6 — Conta › Notificações (mockup perfil-06): textos dos cartões, regras puras e as travas de envio.
  Roda: node --test src/lib/conta/tela-notificacoes.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { CANAIS_AVISO, TIPOS_AVISO, canaisPadrao, categoriasDesligadasDe, normalizarCanais } from "./tela-notificacoes.ts";

const ler = (p: string) => readFileSync(new URL(`../../../${p}`, import.meta.url), "utf8");

test("os três tipos e os três canais na ordem do desenho", () => {
  // Asserção alterada (menu, tela 11): a ordem do mockup menu-destinos-celular — as sugestões antes das novidades e os
  // canais no aplicativo, WhatsApp, e-mail (antes: a do perfil-06). Os nomes não mudam.
  assert.deepEqual(TIPOS_AVISO.map((t) => t.titulo), ["Novas mensagens", "Lembretes da estadia", "Sugestões e novidades", "Novidades e dicas da Viva"]);
  assert.deepEqual(CANAIS_AVISO.map((c) => c.titulo), ["Notificação no celular (push)", "WhatsApp", "Avisos por e-mail"]);
});

test("vocabulário: sem check-in, check-out, reserva nem viagens", () => {
  const textos = [...TIPOS_AVISO, ...CANAIS_AVISO].map((t) => `${t.titulo} ${t.texto}`).join(" ");
  assert.doesNotMatch(textos, /check-in|check-out|reserva|viage|acomoda|hósped|temporada/i);
  // ASSERÇÃO ALTERADA (vistoria em tudo, decisão do Daniel de 13/12): o texto diz vistoria de entrada e de saída.
  assert.match(textos, /vistoria de entrada e de saída/);
  assert.match(textos, /imóveis mobiliados/);
});

test("sem preferência salva = ligado; só false desliga", () => {
  assert.deepEqual(canaisPadrao(), { email: true, push: true, whatsapp: true });
  assert.deepEqual(normalizarCanais({}), { email: true, push: true, whatsapp: true });
  assert.deepEqual(normalizarCanais({ email: false, push: null, whatsapp: "x" }), { email: false, push: true, whatsapp: true });
});

test("interruptor desligado vira categoria desligada", () => {
  assert.deepEqual(categoriasDesligadasDe({ mensagens: true, lembretes: true, outros: true, sugestoes: true }), []);
  assert.deepEqual(categoriasDesligadasDe({ mensagens: false, lembretes: true, outros: false, sugestoes: true }), ["mensagens", "outros"]);
  assert.deepEqual(categoriasDesligadasDe({ mensagens: true, lembretes: true, outros: true, sugestoes: false }), ["sugestoes"]);
});

test("a tela grava as duas preferências num só 'Guardar' e não liga envio", () => {
  const tela = ler("src/components/account/tela-notificacoes.tsx");
  // Asserção alterada (menu, tela 11): o botão do mockup chama-se "Guardar" (antes "Salvar preferências").
  assert.match(tela, /\} Guardar\s*<\/Button>/);
  assert.match(tela, /setCategoriasDesligadas\(categoriasDesligadasDe\(tipos\)\)/);
  assert.match(tela, /setCanais\(canais\)/);
  assert.doesNotMatch(tela, /window\.confirm|alert\(/);
  const acoes = ler("src/lib/data/canais-actions.ts");
  // Só grava preferência: nada de envio, número oficial ou chave de SMS.
  assert.doesNotMatch(acoes, /enviar|sendWhats|SMS_ATIVO|fetch\(/i);
  assert.match(acoes, /updateUser\(\{ data: \{ notif_push: c\.push \} \}\)/);
  // E176 (parte 2): a página única de Notificações (a do sino) mostra o mockup perfil-06 na casca da Conta.
  const pagina = ler("src/app/(dashboard)/dashboard/notificacoes/page.tsx");
  // Asserção alterada (cura CD-1 da Pista 4, tela 11): a cabeça do mockup (cabecaDoMenu).
  // Asserção alterada (prova ao vivo do Gerente, 15/12, item 3): a tela recebe também o fato único da conta (dono).
  assert.match(pagina, /<CascaConta ativo="notificacoes" cabecaDoMenu>\s*<TelaNotificacoes inicial=\{inicial\} dono=\{dono\} \/>/);
});
