/*
  E1416, decisão do Daniel de 15/12/2026 (04:20 CST), ao aprovar a prévia dos e-mails: "só adiciona do YouTube também.
  O ícone do YouTube aí fica YouTube e Instagram. Está aprovado pode produzir."
  Trava: o rodapé da moldura única dos e-mails leva os DOIS símbolos, o do Instagram e, ao lado, o do YouTube, no mesmo
  tamanho e padrão. O endereço do canal sai de uma constante única em src/config/redes.ts, ainda PENDENTE (o Daniel não
  definiu o canal): enquanto for null, o símbolo aparece sem ligação, sem endereço inventado.
  Roda: node --test src/lib/notifications/e1416-youtube-rodape.test.ts
*/
import test from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import * as redes from "../../config/redes.ts";
import { linhaSocialHtml, layoutEmail, RODAPE_OPCIONAL, ICONE_REDE } from "./modelo-email.ts";
import { catalogoEmails } from "./catalogo-emails.ts";
import { templatesSupabase } from "./templates-supabase.ts";

const SITE = "https://vivanomads.com.br";
const RAIZ = new URL("../../../", import.meta.url).pathname;
const INSTA_IMG = `<img src="${SITE}/email-instagram.png" width="26" height="26" alt="Instagram" style="display:block;border:0;">`;
const YT_IMG = `<img src="${SITE}/email-youtube.png" width="26" height="26" alt="YouTube" style="display:block;border:0;">`;
const r = redes as Record<string, unknown>;

/** Largura, altura e tipo de cor de um PNG, lidos do cabeçalho IHDR. */
function ihdr(caminho: string) {
  const b = readFileSync(caminho);
  assert.equal(b.subarray(1, 4).toString("latin1"), "PNG", `${caminho}: não é PNG`);
  return { largura: b.readUInt32BE(16), altura: b.readUInt32BE(20), profundidade: b[24], cor: b[25] };
}

test("E1416-yt1: o endereço do canal é uma constante única em src/config/redes.ts, marcada como pendente e sem endereço inventado", () => {
  assert.ok("YOUTUBE_CANAL_URL" in r, "falta a constante YOUTUBE_CANAL_URL em src/config/redes.ts");
  assert.equal(r.YOUTUBE_CANAL_URL, null, "o Daniel ainda não definiu o canal: a constante fica null");
  const fonte = readFileSync(join(RAIZ, "src/config/redes.ts"), "utf8");
  assert.match(fonte, /PENDENTE[^\n]*endereço do canal/i, "a constante diz que está pendente do endereço do canal");
  assert.doesNotMatch(fonte, /youtube\.com|youtu\.be|@vivanomads/i, "nenhum handle nem endereço do YouTube inventado");
  // O rodapé do site e a /ajuda seguem só com as redes de endereço confirmado.
  assert.deepEqual(redes.REDES_OFICIAIS, [{ nome: "Instagram", url: "https://www.instagram.com/vivanomads/" }]);
  assert.deepEqual(RODAPE_OPCIONAL.redes.links, [...redes.REDES_OFICIAIS, { nome: "YouTube", url: r.YOUTUBE_CANAL_URL }]);
});

test("E1416-yt2: a linha social leva o Instagram e, ao lado, o YouTube, no mesmo tamanho e padrão", () => {
  assert.equal(ICONE_REDE.YouTube, "email-youtube.png");
  const h = linhaSocialHtml(SITE);
  const iInsta = h.indexOf(INSTA_IMG);
  const iYt = h.indexOf(YT_IMG);
  assert.ok(iInsta >= 0, "o símbolo do Instagram");
  assert.ok(iYt > iInsta, "o YouTube vem ao lado do Instagram, a seguir");
  assert.doesNotMatch(h, /undefined|null|href=""/);
  // Pendente: sem ligação (nada de endereço inventado), mas no mesmo bloco e espaçamento do Instagram.
  assert.doesNotMatch(h, /<a\b[^>]*aria-label="YouTube/);
  assert.match(h, new RegExp(`<span style="display:inline-block;margin-right:10px;">${YT_IMG.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}</span>`));
});

test("E1416-yt3: com o endereço do canal definido, o YouTube passa a ligação igual à do Instagram", () => {
  const url = "https://canal.exemplo/teste";
  const h = linhaSocialHtml(SITE, { ...RODAPE_OPCIONAL, redes: { ativo: true, links: [{ nome: "Instagram", url: "https://www.instagram.com/vivanomads/" }, { nome: "YouTube", url }] } });
  assert.ok(h.includes(`<a href="${url}" aria-label="YouTube da Viva Nomads" rel="noopener" style="display:inline-block;margin-right:10px;text-decoration:none;">${YT_IMG}</a>`));
  assert.doesNotMatch(h, /<span/);
});

test("E1416-yt4: public/email-youtube.png existe no mesmo padrão do email-instagram.png (52×52, RGBA, cor da marca)", () => {
  const yt = ihdr(join(RAIZ, "public/email-youtube.png"));
  const ig = ihdr(join(RAIZ, "public/email-instagram.png"));
  assert.deepEqual(yt, ig);
  assert.deepEqual(yt, { largura: 52, altura: 52, profundidade: 8, cor: 6 });
});

test("E1416-yt5: todo e-mail da Viva (catálogo e os 6 modelos de conta) leva os DOIS símbolos no rodapé", () => {
  const todos = [
    ...catalogoEmails(SITE).map((e) => ({ chave: e.chave, html: e.html })),
    ...templatesSupabase().map((t) => ({ chave: t.arquivo, html: t.html })),
  ];
  assert.ok(todos.length > 200);
  for (const e of todos) {
    const rod = e.html.slice(e.html.indexOf('class="vn-rod"'));
    assert.ok(rod.indexOf(YT_IMG) > rod.indexOf(INSTA_IMG) && rod.indexOf(INSTA_IMG) > 0, `${e.chave}: Instagram e YouTube no rodapé`);
    assert.equal(e.html.split(YT_IMG).length - 1, 1, `${e.chave}: o YouTube aparece uma vez`);
  }
  assert.ok(layoutEmail("x", { siteUrl: SITE }).includes(YT_IMG));
});

test("E1416-yt6: os 6 arquivos de supabase/templates/ levam os dois símbolos", () => {
  const dir = join(RAIZ, "supabase/templates");
  const arquivos = readdirSync(dir).filter((n) => n.endsWith(".html") && statSync(join(dir, n)).isFile());
  assert.equal(arquivos.length, 6, arquivos.join(", "));
  for (const n of arquivos) {
    const h = readFileSync(join(dir, n), "utf8");
    assert.ok(h.includes(INSTA_IMG), `${n}: o Instagram`);
    assert.ok(h.indexOf(YT_IMG) > h.indexOf(INSTA_IMG), `${n}: o YouTube ao lado do Instagram`);
  }
});
