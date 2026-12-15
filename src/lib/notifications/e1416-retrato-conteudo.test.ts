/*
  E1416, cerca (a) do coordenador: o padrão novo dos e-mails troca SÓ a moldura. Antes de mexer, o conteúdo de cada
  e-mail da Viva fica retratado aqui (assunto, pré-cabeçalho, texto que a pessoa lê, links, imagens e a versão em
  texto puro, sem o rodapé). Se uma frase, um link ou um código do conteúdo mudar, esta trava falha.
  O conteúdo é o que fica entre as marcas <!--vn:conteudo--> e <!--/vn:conteudo--> da moldura (modelo-email.ts).
  Roda: node --test src/lib/notifications/e1416-retrato-conteudo.test.ts
  Gravar o retrato (só antes da troca da moldura, com o conteúdo de sempre):
    RETRATO_GRAVAR=1 node --test src/lib/notifications/e1416-retrato-conteudo.test.ts
*/
import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { catalogoEmails } from "./catalogo-emails.ts";
import { templatesSupabase } from "./templates-supabase.ts";
import { rodapeTexto } from "./modelo-email.ts";
import { PIONEIRAS, emailPioneira } from "./pioneiras-e287.ts";

const SITE = "https://vivanomads.com.br";
const ARQUIVO = new URL("./e1416-retrato-conteudo.json", import.meta.url).pathname;

type Retrato = { assunto: string; pre: string; texto: string; links: string[]; imagens: string[]; puro: string };

/** O que está entre duas marcas; erro se a marca não aparecer exatamente uma vez. */
function entre(html: string, nome: string, chave: string): string {
  const a = `<!--vn:${nome}-->`;
  const b = `<!--/vn:${nome}-->`;
  const i = html.indexOf(a);
  const j = html.indexOf(b);
  assert.ok(i >= 0 && j > i, `${chave}: sem a marca ${a}`);
  assert.equal(html.indexOf(a, i + 1), -1, `${chave}: a marca ${a} aparece mais de uma vez`);
  return html.slice(i + a.length, j);
}

function visivel(html: string): string {
  return html
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

const atributos = (html: string, attr: string) => [...html.matchAll(new RegExp(`\\s${attr}="([^"]*)"`, "g"))].map((m) => m[1]);

/** A versão em texto puro sem o rodapé (que é da moldura). */
function puroSemRodape(texto: string | undefined): string {
  if (!texto) return "";
  const r = rodapeTexto(SITE);
  const i = texto.indexOf(r);
  return (i >= 0 ? texto.slice(0, i) : texto).trim();
}

function retratar(chave: string, assunto: string, html: string, texto?: string): Retrato {
  const c = entre(html, "conteudo", chave);
  const temPre = html.includes("<!--vn:pre-->");
  return {
    assunto,
    pre: temPre ? visivel(entre(html, "pre", chave)) : "",
    texto: visivel(c),
    links: atributos(c, "href"),
    imagens: atributos(c, "src"),
    puro: puroSemRodape(texto),
  };
}

function retratoAtual(): Record<string, Retrato> {
  const r: Record<string, Retrato> = {};
  for (const e of catalogoEmails(SITE)) {
    assert.ok(!r[e.chave], `chave repetida no catálogo: ${e.chave}`);
    r[e.chave] = retratar(e.chave, e.assunto, e.html, e.text);
  }
  for (const t of templatesSupabase()) r[`supabase:${t.arquivo}`] = retratar(t.arquivo, t.assunto, t.html);
  // Os e-mails das pioneiras (E287) saem pela mesma moldura, fora do catálogo.
  for (const p of PIONEIRAS) {
    const e = emailPioneira(p, SITE);
    r[`pioneira:${p.chave}`] = retratar(p.chave, e.subject, e.html, e.text);
  }
  return r;
}

test("E1416-a1: todo e-mail da Viva (catálogo, modelos de conta do Supabase e pioneiras) marca o conteúdo uma vez só", () => {
  const atual = retratoAtual();
  assert.ok(Object.keys(atual).length >= 200, `só ${Object.keys(atual).length} e-mails retratados`);
  for (const [k, v] of Object.entries(atual)) assert.ok(v.texto.length > 0, `${k}: conteúdo vazio`);
});

test("E1416-a2: o conteúdo de cada e-mail é o do retrato (nenhuma frase, link, código ou imagem muda)", () => {
  const atual = retratoAtual();
  if (process.env.RETRATO_GRAVAR === "1") writeFileSync(ARQUIVO, JSON.stringify(atual, null, 1) + "\n");
  assert.ok(existsSync(ARQUIVO), "falta o retrato e1416-retrato-conteudo.json");
  const antes = JSON.parse(readFileSync(ARQUIVO, "utf8")) as Record<string, Retrato>;
  assert.deepEqual(Object.keys(atual).sort(), Object.keys(antes).sort(), "o conjunto de e-mails mudou");
  for (const k of Object.keys(antes)) assert.deepEqual(atual[k], antes[k], `o conteúdo de ${k} mudou`);
});
