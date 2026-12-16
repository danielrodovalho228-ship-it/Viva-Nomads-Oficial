/*
  E1310 (ORDEM-DUET-1751) — correção do E1161: o rótulo "Avisos por e-mail" e a dica do coordenador (DICA_EMAIL) entraram
  no NotificationsPanel de conta-secoes.tsx, que nenhuma rota monta. A rota /dashboard/notificacoes renderiza
  TelaNotificacoes, cujo canal de e-mail grava profiles.notif_email — o mesmo interruptor que o notify() lê. Os textos do
  PR #4323, à letra, vivem aqui; esta trava prova-os no caminho que a rota renderiza (a t2237 prova-os na tela real).
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { CANAIS_AVISO } from "./tela-notificacoes.ts";
import { DICA_EMAIL } from "../../config/dica-email-notificacoes.ts";

const ler = (p: string) => readFileSync(new URL(`../../../${p}`, import.meta.url), "utf8");
const ROTA = "src/app/(dashboard)/dashboard/notificacoes/page.tsx";
const TELA = "src/components/account/tela-notificacoes.tsx";

test("E1310: o canal de e-mail da tela da rota diz 'Avisos por e-mail' e a dica do coordenador, à letra", () => {
  const email = CANAIS_AVISO.find((c) => c.canal === "email");
  assert.ok(email);
  assert.equal(email.titulo, "Avisos por e-mail");
  assert.equal(email.texto, DICA_EMAIL);
  assert.equal(
    email.texto,
    "Mensagens, perguntas de interessados, lembretes e atualizações dos seus pedidos. Decisões, contrato, pagamentos e avisos de segurança chegam sempre por e-mail. Ligado por padrão. Os avisos no app sempre aparecem.",
  );
});

test("E1310: a dica vem da constante (nada de cópia à mão em tela-notificacoes.ts)", () => {
  const s = ler("src/lib/conta/tela-notificacoes.ts");
  assert.match(s, /import \{ DICA_EMAIL \} from "\.\.\/\.\.\/config\/dica-email-notificacoes\.ts"/);
  assert.match(s, /\{ canal: "email", titulo: "Avisos por e-mail", texto: DICA_EMAIL \}/);
  assert.doesNotMatch(s, /Enviaremos notificações no seu e-mail cadastrado/);
});

test("E1310: o caminho renderizado — a rota monta TelaNotificacoes, que desenha cada canal com titulo, texto e rótulo do interruptor", () => {
  const rota = ler(ROTA);
  assert.match(rota, /import \{ TelaNotificacoes \} from "@\/components\/account\/tela-notificacoes";/);
  assert.match(rota, /<TelaNotificacoes\b/);
  const tela = ler(TELA);
  // Asserção alterada (prova ao vivo do Gerente, 15/12, item 3): o texto de cada canal passa por textoParaAConta — o dono
  // lê a dica aprovada à letra; quem não tem casa, a mesma sem "perguntas de interessados".
  assert.match(tela, /CANAIS_AVISO\.map\(\(c\) => \(\s*<Linha key=\{c\.canal\} titulo=\{c\.titulo\} texto=\{textoParaAConta\(c\.texto, dono\)\}/);
  assert.match(tela, /label=\{c\.titulo\} testId=\{`notif-canal-\$\{c\.canal\}`\}/);
});
