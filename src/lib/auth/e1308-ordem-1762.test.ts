/*
  E1308 — ORDEM-DUET-1762 (correção e dúvidas do diff do PR 4336):
    B1 no aplicativo (noApp) os botões do Google e da Apple NÃO aparecem, com as flags ligadas; na web aparecem. Os dois
       lados: a lista pura e a página que a usa (o bloco "ou", os botões e o aviso do e-mail saem todos da mesma lista);
    B2 no aplicativo, a dica "Entrou com Google no site?" aparece sempre (já não há botão do Google lá);
    C1 o evento concluir_cadastro leva o caminho anotado: "codigo" (a entrada por código) ou "google" (a volta do
       provedor). O navegador só pode mandar o caminho no concluir_cadastro e só com um valor da lista.
  A rota real da volta (o caminho Google gravado no servidor) corre em e1308-evento-rota-real.test.ts.
  Roda: node --test src/lib/auth/e1308-ordem-1762.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { provedoresSociais } from "./provedores-sociais.ts";
import { CAMINHOS_CADASTRO, validarEvento } from "../eventos/eventos.ts";

const ler = (rel: string) => readFileSync(new URL(`../../../${rel}`, import.meta.url), "utf8");

test("B1 — a lista: no aplicativo, nenhum botão social, com as duas flags ligadas; na web, os dois", () => {
  assert.deepEqual(provedoresSociais({ google: true, apple: true, noApp: true }), []);
  assert.deepEqual(provedoresSociais({ google: true, apple: false, noApp: true }), []);
  assert.deepEqual(provedoresSociais({ google: false, apple: true, noApp: true }), []);
  assert.deepEqual(provedoresSociais({ google: true, apple: true, noApp: false }), ["google", "apple"]);
  assert.deepEqual(provedoresSociais({ google: true, apple: false, noApp: false }), ["google"]);
});

test("B1 — a página: o bloco social, os botões e o aviso do e-mail saem da lista que já sabe do aplicativo", () => {
  const pagina = ler("src/app/auth/page.tsx");
  assert.match(pagina, /const sociais = provedoresSociais\(\{ google: LOGIN_GOOGLE_ATIVO, apple: LOGIN_APPLE_ATIVO, noApp: modoApp \}\);/);
  // E1311: o bloco "ou", os botões e o aviso mudaram-se para src/components/auth/bloco-social.tsx (a página passa a lista).
  assert.match(pagina, /<BlocoSocial\s+sociais=\{sociais\}/);
  const bloco = ler("src/components/auth/bloco-social.tsx");
  assert.match(bloco, /if \(!bloco\.divisor\) return null;/, "o bloco \"ou\" só com algum botão");
  assert.match(bloco, /\{bloco\.botoes\.map\(\(p\) =>/);
  assert.match(bloco, /\{bloco\.avisoGoogle && \(\s*<p data-testid="aviso-email-google"/, "o aviso só com o botão do Google");
  assert.equal((pagina.match(/provedoresSociais\(/g) ?? []).length, 1, "uma lista só");
  assert.ok(!/\(LOGIN_GOOGLE_ATIVO \|\| LOGIN_APPLE_ATIVO\) && \(/.test(pagina), "o bloco já não decide pelas flags sozinhas");
});

test("B2 — no aplicativo, a dica para quem entrou com Google no site aparece sempre", () => {
  const pagina = ler("src/app/auth/page.tsx");
  assert.match(pagina, /\{noApp && \(\s*<p className="text-xs text-muted" data-testid="dica-google-app">/);
});

test("C1 — o caminho do concluir_cadastro: código ou Google; fora disso, nada", () => {
  assert.deepEqual([...CAMINHOS_CADASTRO], ["codigo", "google", "apple"]);
  assert.equal(validarEvento({ tipo: "concluir_cadastro", caminho: "codigo" }, "")?.caminho, "codigo");
  assert.equal(validarEvento({ tipo: "concluir_cadastro", caminho: "google" }, "")?.caminho, null, "ORDEM-1766: google só do servidor");
  assert.equal(validarEvento({ tipo: "concluir_cadastro" }, "")?.caminho, null);
  assert.equal(validarEvento({ tipo: "concluir_cadastro", caminho: "x; drop" }, "")?.caminho, null);
  assert.equal(validarEvento({ tipo: "busca", caminho: "codigo" }, "")?.caminho, null, "só o concluir_cadastro leva caminho");
});

test("C1 — os dois caminhos gravam o MESMO evento: o código pelo navegador, o Google na volta do provedor", () => {
  const pagina = ler("src/app/auth/page.tsx");
  assert.match(pagina, /if \(u\.novo\) registrarEvento\("concluir_cadastro", \{ caminho: CAMINHO_DA_ENTRADA_POR_CODIGO \}\);/);
  assert.match(ler("src/lib/eventos/registrar.ts"), /export const CAMINHO_DA_ENTRADA_POR_CODIGO = "codigo" satisfies CaminhoCadastro;/);
  assert.match(ler("src/lib/eventos/registrar.ts"), /caminho: extra\.caminho \?\? undefined,/);
  const rota = ler("src/app/auth/callback/route.ts");
  assert.match(rota, /gravarEvento\(request, \{ tipo: "concluir_cadastro", imovel_id: null, cidade_chave: null, plataforma: "web", caminho: caminhoDaVoltaSocial\(user\) \}, user\.id\)/);
  const gravar = ler("src/lib/eventos/gravar.ts");
  assert.match(gravar, /if \(evento\.caminho\) linha\.caminho = evento\.caminho;/);
  assert.match(ler("src/app/api/evento/route.ts"), /await gravarEvento\(request, evento, usuarioId\);/);
});

test("C1 — a coluna: a 0383 (aplicar e rollback) com a lista fechada dos caminhos", () => {
  const m = ler("supabase/migrations/0383_eventos_caminho_e1308.sql");
  const ap = ler("supabase/producao/aplicar-0383.sql");
  for (const sql of [m, ap]) {
    assert.match(sql, /alter table public\.eventos add column if not exists caminho text;/);
    assert.match(sql, /check \(caminho is null or \(tipo = 'concluir_cadastro' and caminho in \('codigo', 'google', 'apple'\)\)\)/);
  }
  assert.match(ap, /'20261204000383', '0383_eventos_caminho_e1308'/);
  assert.match(ler("supabase/producao/rollback/0383_rollback.sql"), /alter table public\.eventos drop column if exists caminho;/);
});
