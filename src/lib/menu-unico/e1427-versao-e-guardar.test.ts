/*
  E1427, curas das telas 15 a 18 — fatia B, decisões do Gerente:
  - MU-3: "a versão mostrada é a versão real da app, vinda da configuração, não o número de exemplo do mockup". O app
    (viva-nomads-app) diz a sua versão — Constants.expoConfig.version, a do app.json — no User-Agent do WebView:
    "VivaNomadsApp/<versão> (expo)" (src/vistoria/apresentacao.ts de lá). Dentro do app, o fim do menu e as Configurações
    mostram ESSA; no navegador, sem app, a do site (package.json, VERSAO_DA_VIVA).
  - d17 Guardar: "vale o mockup, activo e ligado à gravação real". O que a tela deixa escolher é o idioma do aplicativo;
    Guardar grava a escolha na conta (user_metadata.idioma_app, o mesmo regime da Privacidade e das Notificações, sem
    migração). Só um idioma disponível aceita gravação: o inglês "em breve" é recusado.
  Roda: node --test src/lib/menu-unico/e1427-versao-e-guardar.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { VERSAO_DA_VIVA } from "./menu-unico.ts";
import { versaoDoApp, versaoMostrada } from "./versao.ts";
import { idiomaParaGravar, normalizarIdiomaApp } from "./configuracoes.ts";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";

const SRC = new URL("../../", import.meta.url).pathname;
const ler = (p: string) => fonteSemComentarios(readFileSync(join(SRC, p), "utf8"));
const CHROME = "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36";

test("MU-3: a versão do app vem do User-Agent que o app anuncia (a do app.json); sem app, a do site", () => {
  assert.equal(versaoDoApp(`${CHROME} VivaNomadsApp/1.1.1 (expo)`), "1.1.1");
  assert.equal(versaoDoApp(`${CHROME} VivaNomadsApp/2.0.10 (expo; piloto)`), "2.0.10");
  assert.equal(versaoDoApp(CHROME), null);
  assert.equal(versaoDoApp(null), null);
  assert.equal(versaoDoApp(undefined), null);
  assert.equal(versaoDoApp(`${CHROME} VivaNomadsApp/abc (expo)`), null, "só número de versão");
  assert.equal(versaoDoApp(`${CHROME} XVivaNomadsApp/1.1.1 (expo)`), null, "a marca inteira, não um pedaço");
  assert.equal(versaoMostrada(`${CHROME} VivaNomadsApp/1.1.1 (expo)`), "1.1.1");
  assert.equal(versaoMostrada(CHROME), VERSAO_DA_VIVA);
  // O número de exemplo do mockup não entra em lado nenhum.
  for (const f of ["lib/menu-unico/versao.ts", "lib/menu-unico/menu-unico.ts", "app/(dashboard)/dashboard/configuracoes/page.tsx", "components/menu-unico/menu-unico-da-casca.tsx"]) {
    assert.doesNotMatch(ler(f), /["'`]1\.0\.0["'`]/, f);
  }
});

test("MU-3: as Configurações leem o User-Agent no servidor; o fim do menu, no aparelho, sem trocar o HTML da hidratação", () => {
  const pag = ler("app/(dashboard)/dashboard/configuracoes/page.tsx");
  assert.match(pag, /import \{ headers \} from "next\/headers";/);
  assert.match(pag, /versaoMostrada\(\(await headers\(\)\)\.get\("user-agent"\)\)/);
  assert.match(pag, /data-testid="config-versao">Versão \{versao\}</);
  const casca = ler("components/menu-unico/menu-unico-da-casca.tsx");
  // No servidor e na hidratação, a do site; no aparelho, a lida do navigator.userAgent.
  assert.match(casca, /useSyncExternalStore\(\s*semAssinatura,\s*\(\) => versaoMostrada\(navigator\.userAgent\),\s*\(\) => VERSAO_DA_VIVA,?\s*\)/);
  assert.match(casca, /menu=\{\{ \.\.\.menu, versao \}\}/);
});

test("d17 Guardar: só um idioma disponível se grava; o resto volta ao padrão", () => {
  assert.equal(idiomaParaGravar("pt"), "pt");
  assert.equal(idiomaParaGravar("en"), null, "o inglês está em breve");
  assert.equal(idiomaParaGravar("xx"), null);
  assert.equal(idiomaParaGravar(undefined), null);
  assert.equal(idiomaParaGravar(1), null);
  assert.equal(normalizarIdiomaApp("pt"), "pt");
  assert.equal(normalizarIdiomaApp("en"), "pt");
  assert.equal(normalizarIdiomaApp(null), "pt");
});

test("d17 Guardar: a ação grava na conta (user_metadata.idioma_app), só com sessão e só o que é válido", () => {
  const a = ler("lib/data/configuracoes-actions.ts");
  assert.match(a, /^"use server";/);
  assert.match(a, /export async function getIdiomaApp\(\)/);
  assert.match(a, /export async function setIdiomaApp\(bruto: unknown\)/);
  const set = a.slice(a.indexOf("export async function setIdiomaApp"));
  const i = (s: string) => {
    const n = set.indexOf(s);
    assert.ok(n >= 0, s);
    return n;
  };
  assert.ok(i("idiomaParaGravar(bruto)") < i("createClient()"), "valida antes de abrir a conta");
  assert.ok(i("auth.getUser()") < i("auth.updateUser({ data: { idioma_app: idioma } })"), "só com sessão");
  assert.match(set, /if \(!user\) return \{ ok: false/);
  assert.match(set, /if \(error\) return \{ ok: false/);
});

test("d17 Guardar: activo como no mockup, grava a escolha do idioma e diz que guardou", () => {
  const pag = ler("app/(dashboard)/dashboard/configuracoes/page.tsx");
  assert.match(pag, /const idioma = await getIdiomaApp\(\);/);
  assert.match(pag, /<EscolhaDoIdioma idioma=\{idioma\} \/>/);
  assert.match(pag, /<FormConfiguracoes>[\s\S]*data-testid="config-idioma"[\s\S]*<\/FormConfiguracoes>/);
  assert.doesNotMatch(pag, /config-guardar/, "o botão mora no formulário (cliente)");
  const f = ler("components/menu-unico/form-configuracoes.tsx");
  assert.match(f, /^"use client";/);
  // A escolha é de verdade: rádios com o nome do idioma; o "em breve" não se escolhe.
  assert.match(f, /type="radio"/);
  assert.match(f, /name="idioma_app"/);
  assert.match(f, /disabled=\{!i\.disponivel\}/);
  // Activo: só desliga enquanto grava; grava pela ação e diz o resultado num status.
  assert.match(f, /<Button type="submit" variant="fim" disabled=\{gravando\}[^>]*data-testid="config-guardar"/);
  assert.doesNotMatch(f, /<Button[^>]*\bdisabled\b(?!=\{gravando\})[^>]*data-testid="config-guardar"/);
  assert.match(f, /await semQuedaDeRede\(setIdiomaApp\(escolha\)\)/);
  assert.match(f, /role="status"[^>]*data-testid="config-guardado"/);
  // O formulário envolve os cartões: tem a mesma coluna da TelaDoFim (senão os cartões ficam colados).
  const coluna = ler("components/menu-unico/tela-do-fim.tsx").match(/<div className="mx-auto (flex w-full max-w-lg flex-col gap-3) pb-8"/)?.[1];
  assert.equal(coluna, "flex w-full max-w-lg flex-col gap-3");
  assert.match(f, /className="flex flex-col gap-3"\s+data-testid="form-configuracoes"/);
});
