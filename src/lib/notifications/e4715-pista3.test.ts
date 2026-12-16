/*
  Pista 3, mordida do #4715 (E1416 fatia 2): travas para dois mutantes que sobreviveram.
  1. A linha social só leva rede COM símbolo e some quando as redes estão desligadas (linhaSocialHtml recebe a
     configuração; hoje só há o Instagram, por isso o filtro e o "ativo" não eram exercitados).
  2. Os e-mails montados fora do catálogo (atendimento, leads, decisão de documento, avisos proativos) também
     largaram os verdes da moldura antiga: a E1416-b1 só vê o catálogo, as contas do Supabase e as pioneiras.
  Roda: node --test src/lib/notifications/e4715-pista3.test.ts
*/
import test from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { linhaSocialHtml, RODAPE_OPCIONAL, type RodapeOpcional } from "./modelo-email.ts";

const SITE = "https://vivanomads.com.br";
const RAIZ = new URL("../../../", import.meta.url).pathname;
const INSTA = { nome: "Instagram", url: "https://www.instagram.com/vivanomads/" };
// ASSERÇÃO ALTERADA (E1416, 15/12/2026): o YouTube passou a ter símbolo (email-youtube.png), por isso deixou de ser o
// exemplo de "rede sem símbolo". Antes: const YOUTUBE = { nome: "YouTube", url: "https://www.youtube.com/@vivanomads" };
// e as asserções abaixo usavam YOUTUBE e /youtube/i. Agora o exemplo é uma rede que não tem símbolo nos e-mails.
const SEM_SIMBOLO = { nome: "TikTok", url: "https://www.tiktok.com/@exemplo" };
const cfg = (ativo: boolean, links: { nome: string; url: string | null }[]): RodapeOpcional => ({ ...RODAPE_OPCIONAL, redes: { ativo, links } });

test("linha social: rede sem símbolo não entra (nem ligação de reserva nem imagem sem arquivo)", () => {
  const h = linhaSocialHtml(SITE, cfg(true, [INSTA, SEM_SIMBOLO]));
  assert.match(h, /email-instagram\.png/);
  assert.doesNotMatch(h, /tiktok/i);
  assert.doesNotMatch(h, /undefined/);
  assert.equal(linhaSocialHtml(SITE, cfg(true, [SEM_SIMBOLO])), "", "só rede sem símbolo: linha vazia");
});

test("linha social: redes desligadas não desenham nada, mesmo com links", () => {
  assert.equal(linhaSocialHtml(SITE, cfg(false, [INSTA])), "");
});

const VERDES_ANTIGOS = ["#f2fbe9", "#8fd63a", "#dcefc5", "#1c6b3a", "#123b26"];

function fontes(dir: string): string[] {
  const out: string[] = [];
  for (const n of readdirSync(join(RAIZ, dir))) {
    const p = join(dir, n);
    if (statSync(join(RAIZ, p)).isDirectory()) out.push(...fontes(p));
    else if (/\.tsx?$/.test(n) && !/\.test\.tsx?$/.test(n)) out.push(p);
  }
  return out;
}

test("e-mails fora do catálogo: nenhum verde da moldura antiga no código que os monta", () => {
  const arquivos = [
    ...fontes("src/lib/notifications"),
    ...fontes("src/lib/atendimento"),
    ...fontes("src/lib/data"),
    ...fontes("src/lib/documento"),
    "src/lib/leads.ts",
  ];
  assert.ok(arquivos.length > 50, `só ${arquivos.length} arquivos`);
  for (const a of arquivos) {
    const t = readFileSync(join(RAIZ, a), "utf8").toLowerCase();
    for (const v of VERDES_ANTIGOS) assert.ok(!t.includes(v), `${a}: ainda tem o verde ${v}`);
  }
});
