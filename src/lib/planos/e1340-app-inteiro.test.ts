/* Roda: node --test src/lib/planos/e1340-app-inteiro.test.ts
  E1340 delta (ORDEM-DUET-1966): a regra do aplicativo alarga ao app inteiro. No modo app, nenhuma superfície descreve,
  dá preço ou explica como comprar planos ou carteiras pagas, nem manda a pessoa ao site para isso. A taxa de serviço e
  a escada ficam. No site, tudo igual letra a letra. Uma regra só: todas as superfícies leem a mesma deteção do modo app
  (lib/app-mode.ts: cookie vn_app=1 ou user-agent VivaNomadsApp; no navegador, a marca <html data-app> posta pela mesma
  regra) e o mesmo filtro (lib/planos/app-sem-planos.ts).
  Superfícies da varredura: Conta › Plano (E1340), /parceiros (cartão Gestores), Central de Ajuda (respostas e links),
  guias, chat da Viva e chamados atendidos pela Viva.
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";
import { TEXTO_CARTEIRAS } from "../../config/planos.ts";
import { FRASE_ESCADA_SO_TAXAS, FRASE_ESCADA_TAXAS } from "../../config/textos-regulados.ts";
import { linksDoCartaoGestores } from "../parceiros/tipos-parceria.ts";

const ler = (p: string) => fonteSemComentarios(readFileSync(join(process.cwd(), p), "utf8"));
const sha = (s: string) => createHash("sha256").update(s).digest("hex");

/** Menção a planos ou carteiras pagas, preço de plano, ou envio ao site/páginas de preço. */
// ASSERÇÃO ALTERADA (E1340 delta 6, ORDEM-DUET-2020): "no site" passa a "no site(?! ou no app)". A resposta excluir-conta
// que veio da main (4414) diz "no site ou no app" — o mesmo caminho nos dois, não manda ao site. Qualquer outro "no site" segue.
const MENCAO_DE_PLANOS = /carteira|\bplanos?\b|administradora[^.]*fale com|fale com a viva|\/precos|\/planos|\/dashboard\/assinatura|#carteiras|no site(?! ou no app)|pelo site|https?:|www\./i;

const FRASE = "Não consigo ajudar com planos pelo aplicativo.";
/** O prompt do app sem a linha da própria regra (que nomeia planos e carteiras para os proibir). */
const semARegra = (prompt: string) => prompt.split("\n").filter((l) => !l.includes(`"${FRASE}"`)).join("\n");

test("D0 a frase do coordenador é a resposta fixa do app", async () => {
  const m = await import("./app-sem-planos.ts");
  assert.equal(m.RESPOSTA_PLANOS_APP, FRASE);
});

test("D1 textoParaOApp tira a linha das carteiras e troca a escada com carteiras pela escada só; sem elas, devolve igual", async () => {
  const { textoParaOApp } = await import("./app-sem-planos.ts");
  assert.equal(textoParaOApp(`Taxa menor por volume. ${TEXTO_CARTEIRAS}`), "Taxa menor por volume.");
  assert.equal(textoParaOApp(`Antes. ${FRASE_ESCADA_TAXAS}`), `Antes. ${FRASE_ESCADA_SO_TAXAS}`);
  assert.equal(textoParaOApp(`${TEXTO_CARTEIRAS} Exemplo: x.`), "Exemplo: x.");
  for (const igual of ["Anunciar é grátis.", FRASE_ESCADA_SO_TAXAS, "Uma frase qualquer. Outra."]) assert.equal(textoParaOApp(igual), igual);
});

test("D2 linksParaOApp tira as portas dos planos (preços, planos, assinatura e as âncoras das taxas/carteiras); o resto fica", async () => {
  const { linksParaOApp } = await import("./app-sem-planos.ts");
  for (const visivel of [true, false]) assert.deepEqual(linksParaOApp(linksDoCartaoGestores(visivel)), [], `precosVisivel=${visivel}`);
  const fica = [{ href: "/parceiros/buscar?categoria=montagem", rotulo: "a" }, { href: "/ajuda", rotulo: "b" }, { href: "/empresas", rotulo: "c" }];
  assert.deepEqual(linksParaOApp(fica), fica);
  for (const href of ["/precos", "/precos#carteiras", "/planos", "/dashboard/assinatura", "/para-proprietarios#taxa"]) {
    assert.deepEqual(linksParaOApp([{ href, rotulo: "x" }]), [], href);
  }
});

test("D3 Central de Ajuda: no app nenhuma resposta (por perfil) nem link fala de planos/carteiras; no site, iguais", async () => {
  const { FAQ, respostaPara } = await import("../atendimento/faq.ts");
  const { textoParaOApp, linksParaOApp } = await import("./app-sem-planos.ts");
  let comCarteira = 0;
  for (const p of FAQ) {
    for (const perfil of ["visitante", "sem_contrato", "com_contrato"] as const) {
      const site = respostaPara(p, perfil);
      const app = textoParaOApp(site);
      assert.doesNotMatch(app, MENCAO_DE_PLANOS, `${p.id}/${perfil}: ${app}`);
      if (site.includes(TEXTO_CARTEIRAS)) comCarteira++;
      else assert.equal(app, site, `${p.id}/${perfil}: no app só muda o que falava de carteiras`);
    }
    for (const l of linksParaOApp([...(p.links ?? []), { href: "/precos", rotulo: "Ver os preços e a taxa de serviço" }])) {
      assert.doesNotMatch(l.href, /\/precos|\/planos/, p.id);
    }
  }
  assert.ok(comCarteira > 0, "a varredura achou a resposta com a linha das carteiras");
  const central = ler("src/components/ajuda/central-ajuda.tsx");
  assert.match(central, /useModoApp\(\)/);
  assert.match(central, /textoParaOApp\(respostaPara\(p, perfil\)\)/);
  // ASSERÇÃO ALTERADA (E1340 delta 2, ORDEM-DUET-1973): antes /linksParaOApp\(p\.links/ — a escolha pelo modo passou à função
  // pura linksDaAjuda (null → links do app), travada em e1340-fugitivos.test.ts (X19).
  assert.match(central, /linksDaAjuda\(p\.links, app\)/);
});

test("D4 guias: no app nenhum parágrafo fala de carteiras; a página lê o mesmo filtro", async () => {
  const { GUIAS } = await import("../guias/guias.ts");
  const { textoParaOApp } = await import("./app-sem-planos.ts");
  let mudou = 0;
  const { linksParaOApp } = await import("./app-sem-planos.ts");
  for (const g of GUIAS) for (const s of g.secoes) {
    for (const p of s.paragrafos) {
      const app = textoParaOApp(p);
      assert.doesNotMatch(app, MENCAO_DE_PLANOS, `${g.slug}: ${app}`);
      if (app !== p) mudou++;
    }
    // Os atalhos dos guias não são portas de planos (o mesmo filtro não tira nenhum): ficam iguais no app.
    assert.deepEqual(linksParaOApp(s.atalhos ?? []), s.atalhos ?? [], g.slug);
  }
  assert.ok(mudou > 0);
  const pagina = ler("src/app/(public)/guias/[slug]/page.tsx");
  assert.match(pagina, /<PorModo site=\{<TextoComRemissoes texto=\{p\} \/>\} app=\{<TextoComRemissoes texto=\{textoParaOApp\(p\)\} \/>\} \/>/);
});

test("D5 /parceiros: o cartão Gestores no app fica sem carteiras e sem a porta; no site, o texto e os links de hoje", async () => {
  const pagina = ler("src/app/(public)/parceiros/page.tsx");
  assert.match(pagina, /texto: `Taxa menor por volume\. \$\{TEXTO_CARTEIRAS\}`/);
  assert.match(pagina, /links: linksDoCartaoGestores\(PRECOS_VISIVEL\)/);
  assert.match(pagina, /<PorModo site=\{c\.texto\} app=\{textoParaOApp\(c\.texto\)\} \/>/);
  assert.match(pagina, /<PorModo site=\{<LinksDoCartao links=\{c\.links\} \/>\} app=\{<LinksDoCartao links=\{linksParaOApp\(c\.links\)\} \/>\} \/>/);
});

test("D6 PorModo: lê useModoApp; enquanto não se sabe, desenha os dois com web-only/app-only (sem piscar); depois, só um", () => {
  const c = ler("src/components/app/por-modo.tsx");
  assert.match(c, /^"use client";/);
  assert.match(c, /const app = useModoApp\(\);/);
  assert.match(c, /if \(app === true\) return <>\{app_\}<\/>;/);
  assert.match(c, /if \(app === false\) return <>\{site\}<\/>;/);
  assert.match(c, /<span className="web-only">\{site\}<\/span>/);
  assert.match(c, /<span className="app-only">\{app_\}<\/span>/);
});

test("D7 chat da Viva no app: pergunta de planos → a frase, sem modelo e sem preço; no site, o modelo com o prompt de sempre", async () => {
  const { responderChatViva, SYSTEM_VIVA_CHAT, systemVivaChat } = await import("../atendimento/viva-chat.ts");
  const chamadas: string[] = [];
  const deps = (app: boolean, resposta = "Resposta do modelo.") => ({
    ativa: true,
    app,
    limite: async () => "ok" as const,
    modelo: async (system: string) => {
      chamadas.push(system);
      return resposta;
    },
  });
  for (const pergunta of ["Quais são os planos?", "Quanto custa o plano para carteira de 30 imóveis?", "tem mensalidade?"]) {
    chamadas.length = 0;
    const r = await responderChatViva(deps(true), { mensagens: [{ role: "user", content: pergunta }] });
    assert.equal(r.body.resposta, FRASE, pergunta);
    assert.doesNotMatch(r.body.resposta, /R\$|\d+ ?%|site|\/precos/);
    assert.equal(chamadas.length, 0, "no app a pergunta de planos não chega ao modelo");
    chamadas.length = 0;
    const s = await responderChatViva(deps(false), { mensagens: [{ role: "user", content: pergunta }] });
    assert.equal(s.body.resposta, "Resposta do modelo.");
    assert.deepEqual(chamadas, [SYSTEM_VIVA_CHAT]);
  }
  // Outra pergunta no app: vai ao modelo com o prompt do app (sem carteiras); se o modelo falar de carteiras, a frase.
  chamadas.length = 0;
  const ok = await responderChatViva(deps(true), { mensagens: [{ role: "user", content: "Como anuncio meu imóvel?" }] });
  assert.equal(ok.body.resposta, "Resposta do modelo.");
  assert.deepEqual(chamadas, [systemVivaChat(true)]);
  const fuga = await responderChatViva(deps(true, `A taxa cai. ${TEXTO_CARTEIRAS}`), { mensagens: [{ role: "user", content: "Como anuncio?" }] });
  assert.equal(fuga.body.resposta, FRASE);
  // Prompt do app: sem carteiras, sem planos a explicar, com a regra da frase. Prompt do site: igual letra a letra.
  const app = systemVivaChat(true);
  assert.ok(!app.includes(TEXTO_CARTEIRAS));
  assert.doesNotMatch(semARegra(app), /carteira|\/precos|\/planos|Não há mensalidade nem planos/i);
  assert.ok(app.includes(`"${FRASE}"`));
  assert.equal(systemVivaChat(false), SYSTEM_VIVA_CHAT);
  assert.equal(sha(SYSTEM_VIVA_CHAT), "165de7b5e8913ec389205aff177ebf7eef92cd585c7795f2164801870eff4db3"); // ASSERÇÃO ALTERADA (delta 6): o hash do prompt do site como está hoje na main (mudou lá; neste ramo é igual letra a letra)
});

test("D8 chamados da Viva no app: pergunta de planos → a frase sem modelo; outra → prompt do app; fuga → a frase; site igual", async () => {
  const { atenderViva } = await import("../atendimento/viva-motor.ts");
  const { SYSTEM_VIVA, systemViva } = await import("../atendimento/viva-prompt.ts");
  const entrada = (texto: string, app: boolean) => ({
    texto,
    categoria: "duvida",
    nome: null,
    contexto: "",
    historico: [],
    respostasIA: 1,
    prioridade: "p3" as const,
    temContratoAtivo: false,
    iaDisponivel: true,
    agora: new Date("2026-12-05T12:00:00Z"),
    app,
  });
  const sistemas: string[] = [];
  const modelo = (texto: string) => async (req: { system: string }) => {
    sistemas.push(req.system);
    return { content: [{ type: "text", text: texto }], stop_reason: "end_turn" };
  };
  const r = await atenderViva(entrada("Quais são os planos para carteira?", true), modelo("x") as never, {});
  assert.equal(r.resposta, FRASE);
  assert.equal(r.destino, "ia");
  assert.equal(sistemas.length, 0);
  const outra = await atenderViva(entrada("Como funciona a caução?", true), modelo("A caução volta no fim.") as never, {});
  assert.equal(outra.resposta, "A caução volta no fim.");
  assert.deepEqual(sistemas, [systemViva(true)]);
  const fuga = await atenderViva(entrada("Como funciona a taxa?", true), modelo(`A taxa cai. ${TEXTO_CARTEIRAS}`) as never, {});
  assert.equal(fuga.resposta, FRASE);
  sistemas.length = 0;
  await atenderViva(entrada("Quais são os planos?", false), modelo("Resposta.") as never, {});
  assert.deepEqual(sistemas, [SYSTEM_VIVA]);
  assert.equal(systemViva(false), SYSTEM_VIVA);
  assert.equal(sha(SYSTEM_VIVA), "edd41338c7038f396c668ea0f44797e9f344f198ba434ac3a2ffb99b724ccda6"); // ASSERÇÃO ALTERADA (delta 6): o hash do prompt do site como está hoje na main (mudou lá; neste ramo é igual letra a letra)
  const app = systemViva(true);
  assert.ok(!app.includes(TEXTO_CARTEIRAS));
  assert.doesNotMatch(semARegra(app), /carteira|\/precos|\/planos|Não há mensalidade nem planos/i);
  assert.ok(app.includes(`"${FRASE}"`));
});

test("D9 uma regra só: a deteção do app vem de lib/app-mode (ehPedidoDoApp) no proxy, no servidor, no chat e no chamado", () => {
  const modo = ler("src/lib/app-mode.ts");
  assert.match(modo, /export function ehPedidoDoApp\(cookieApp: string \| null \| undefined, ua: string \| null \| undefined\): boolean \{\s*return cookieApp === "1" \|\| isAppUserAgent\(ua\);\s*\}/);
  const proxy = ler("src/proxy.ts");
  assert.match(proxy, /ehPedidoDoApp\(request\.cookies\.get\(APP_COOKIE\)\?\.value, request\.headers\.get\("user-agent"\)\)/);
  assert.doesNotMatch(proxy, /value === "1" \|\| isAppUserAgent/);
  const servidor = ler("src/lib/modo-app-servidor.ts");
  assert.match(servidor, /ehPedidoDoApp\(\(await cookies\(\)\)\.get\(APP_COOKIE\)\?\.value, \(await headers\(\)\)\.get\("user-agent"\)\)/);
  const rota = ler("src/app/api/viva/chat/route.ts");
  assert.match(rota, /app: await ehAppNoServidor\(\),/);
  const acoes = ler("src/lib/data/atendimento-actions.ts");
  assert.match(acoes, /canal: input\.canal === "app" \|\| \(await ehAppNoServidor\(\)\) \? "app" : "site",/);
  const viva = ler("src/lib/atendimento/viva-servidor.ts");
  assert.match(viva, /app: c\.canal === "app",/);
  const gestor = ler("src/lib/planos/gestor.ts");
  assert.match(gestor, /return app \? textoParaOApp\(site\) : site;/);
  // Ninguém fora de lib/app-mode reconhece o app por conta própria no servidor.
  for (const f of ["src/lib/modo-app-servidor.ts", "src/app/api/viva/chat/route.ts", "src/lib/data/atendimento-actions.ts"]) {
    assert.doesNotMatch(ler(f), /VivaNomadsApp|"vn_app"|isAppUserAgent\(/, f);
  }
});
