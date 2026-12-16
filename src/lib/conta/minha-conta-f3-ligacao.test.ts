// Minha conta F3: a ligação do horário de silêncio (Notificações) e das formas de entrar (Segurança).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const ler = (p: string) => readFileSync(new URL(`../../../${p}`, import.meta.url), "utf8");

test("F3L-1 a tela de Notificações mostra o horário de silêncio pelo texto único, sem interruptor", () => {
  const t = ler("src/components/account/tela-notificacoes.tsx");
  assert.match(t, /import \{[^}]*\bHORARIO_SILENCIO\b[^}]*\} from "@\/lib\/conta\/tela-notificacoes";/);
  const i = t.indexOf('data-testid="notif-silencio"');
  assert.ok(i >= 0, "o bloco do silêncio existe");
  const bloco = t.slice(t.lastIndexOf("<section", i), t.indexOf("</section>", i));
  assert.match(bloco, /\{HORARIO_SILENCIO\.titulo\}/);
  assert.match(bloco, /\{HORARIO_SILENCIO\.texto\}/);
  assert.match(bloco, /\{HORARIO_SILENCIO\.nota\}/);
  assert.doesNotMatch(bloco, /<Switch/);
  assert.ok(i < t.indexOf('data-testid="notif-neste-aparelho"'), "o silêncio vem antes do 'Neste aparelho'");
});

test("F3L-2 as formas de entrar leem as ligações da sessão e as flags do site; a Segurança mostra o cartão", () => {
  const c = ler("src/components/account/formas-de-entrar.tsx");
  assert.match(c, /await supabase\.auth\.getUser\(\)/);
  assert.match(c, /formasDeEntrar\(\{ identidades: user\.identities, google: LOGIN_GOOGLE_ATIVO, apple: LOGIN_APPLE_ATIVO, emailDaConta: user\.email \?\? null \}\)/);
  assert.match(c, /data-testid="formas-de-entrar-falha"/);
  assert.match(c, /data-testid="forma-de-entrar"/);
  assert.match(c, /data-forma=\{f\.chave\}/);
  assert.match(c, /data-estado=\{f\.estado\}/);
  const s = ler("src/app/(dashboard)/dashboard/conta/seguranca/page.tsx");
  assert.match(s, /import \{ FormasDeEntrar \} from "@\/components\/account\/formas-de-entrar";/);
  assert.ok(s.indexOf("<FormasDeEntrar />") > s.indexOf("<ChangePassword />"), "depois da senha");
  assert.ok(s.indexOf("<FormasDeEntrar />") < s.indexOf("<SairDeTodosAparelhos />"), "antes de sair de todos os aparelhos");
});
