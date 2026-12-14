/*
  E1494 (14/12) — Conta › Notificações.
  (a) MU-8: "você", nunca "te" (tu), nos textos da tela.
  (b) A secção "Equipe" só aparece em conta da equipe (admin), nunca numa conta comum: a leitura devolve null para quem
      não é admin, as duas leituras da tela (servidor e navegador) passam por ela, e a secção só abre com um valor.
  Roda: node --test --experimental-strip-types src/lib/conta/e1494-notificacoes.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";
import { TIPOS_AVISO } from "./tela-notificacoes.ts";

const ler = (p: string) => fonteSemComentarios(readFileSync(new URL(`../../${p}`, import.meta.url), "utf8"));

test("NT-1 (a): MU-8 — 'você', nunca 'te' nos textos da tela", () => {
  assert.equal(TIPOS_AVISO.find((t) => t.categoria === "mensagens")?.texto, "Receba quando alguém enviar uma mensagem para você");
  for (const t of TIPOS_AVISO) assert.doesNotMatch(`${t.titulo} ${t.texto}`, /\bte\b/i, t.titulo);
  assert.doesNotMatch(ler("components/account/tela-notificacoes.tsx"), /\bte (enviar|avis|mand|cham|diz)/i);
});

test("NT-2 (b): a leitura dos alertas da equipe devolve null para quem não é admin", () => {
  const acoes = ler("lib/data/pedidos-actions.ts");
  const f = acoes.slice(acoes.indexOf("export async function getAlertasEquipe("), acoes.indexOf("export async function setAlertasEquipe("));
  assert.match(f, /if \(data\?\.role !== "admin"\) return null;/);
  assert.match(f, /if \(!user\) return null;/);
});

test("NT-2 (b): a secção Equipe só abre com o valor dessa leitura, nas duas leituras da tela", () => {
  const tela = ler("components/account/tela-notificacoes.tsx");
  assert.match(tela, /\{equipe !== null && \(\s*<section[^>]*aria-label="Equipe"/);
  assert.equal((tela.match(/aria-label="Equipe"/g) ?? []).length, 1);
  assert.match(tela, /getAlertasEquipe\(\)\.catch\(\(\) => null\)/);
  assert.match(tela, /useState<boolean \| null>\(inicial\?\.equipe \?\? null\)/);
  const pagina = ler("app/(dashboard)/dashboard/notificacoes/page.tsx");
  assert.match(pagina, /getAlertasEquipe\(\)\.catch\(\(\) => null\)/);
});
