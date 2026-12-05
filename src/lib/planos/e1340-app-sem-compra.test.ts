/* Roda: node --test src/lib/planos/e1340-app-sem-compra.test.ts
  E1340 (decisão do Daniel, 04/12/2026; regra 3.1.1 da Apple): o APLICATIVO não mostra compra de planos — nem botão,
  nem preço de compra, nem texto que empurre para comprar ou contratar no site. A área de planos dentro do app é
  Conta › Plano (só o dono): no app fica a taxa de hoje e a escada (é a comissão do contrato, não uma compra), SEM a
  linha das carteiras ("fale com a Viva"). No site, nada muda. As rotas da página de preços (/precos, /planos e a antiga
  /dashboard/assinatura) não chegam ao app.
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";
import { textoTaxaNaConta } from "./gestor.ts";
import { FRASE_ESCADA_TAXAS } from "../../config/textos-regulados.ts";
import { TEXTO_CARTEIRAS } from "../../config/planos.ts";
import { isMarketingPath } from "../app-mode.ts";

const ler = (p: string) => fonteSemComentarios(readFileSync(join(process.cwd(), p), "utf8"));

/** Tudo o que é oferta de compra ou empurra para o site: verbos de compra, plano pago, contato comercial, site, preço. */
const OFERTA_DE_COMPRA =
  /compr[ae]|assin(?:e|ar|atura)\b|contrat(?:e|ar)\b|upgrade|mensalidade|plano (?:pago|gestor|pro)|fale com a viva|carteira a partir|administradora|no site|pelo site|vivanomads|https?:|www\.|R\$/i;

const CONTAS = [
  { taxa: 0.12, origem: "faixa" as const, imoveisAtivos: 1 },
  { taxa: 0.1, origem: "faixa" as const, imoveisAtivos: 4 },
  { taxa: 0.08, origem: "faixa_com_queda_recente" as const, imoveisAtivos: 2 },
  { taxa: 0.05, origem: "admin" as const, imoveisAtivos: 30 },
  { taxa: 0.12, origem: "faixa" as const, imoveisAtivos: 0 },
];

test("A1 no app, Conta › Plano não traz oferta de compra nem a linha das carteiras — para toda a origem da taxa e sem leitura", async () => {
  const { textoDoPlanoNaConta } = await import("./gestor.ts");
  for (const t of [...CONTAS, null]) {
    const app = textoDoPlanoNaConta(t, true);
    assert.doesNotMatch(app, OFERTA_DE_COMPRA, `app: ${app}`);
    assert.ok(!app.includes(TEXTO_CARTEIRAS), app);
    // Fica a escada (a comissão do contrato) e, quando há leitura, a taxa de hoje.
    assert.match(app, /Quanto mais imóveis ativos, menor a taxa: /);
    if (t) assert.match(app, /^Sua taxa de serviço hoje é de /);
  }
});

test("A2 no site, Conta › Plano diz exatamente o de hoje (a taxa, a escada e a linha das carteiras)", async () => {
  const { textoDoPlanoNaConta } = await import("./gestor.ts");
  for (const t of CONTAS) assert.equal(textoDoPlanoNaConta(t, false), textoTaxaNaConta(t));
  assert.equal(textoDoPlanoNaConta(null, false), FRASE_ESCADA_TAXAS);
  assert.ok(FRASE_ESCADA_TAXAS.endsWith(TEXTO_CARTEIRAS), "a oferta das carteiras continua no site");
  // O app é o texto do site sem a linha das carteiras — nem uma palavra a mais.
  for (const t of [...CONTAS, null]) {
    assert.equal(textoDoPlanoNaConta(t, true), textoDoPlanoNaConta(t, false).replace(` ${TEXTO_CARTEIRAS}`, ""));
  }
});

test("A3 a tela de Conta › Plano lê o modo app e passa-o ao texto; nada desenha antes de saber o modo", () => {
  const comp = ler("src/components/account/plano-gestor-conta.tsx");
  assert.match(comp, /const app = useModoApp\(\);/);
  assert.match(comp, /t === undefined \|\| app === null \? "Carregando…" : textoDoPlanoNaConta\(t, app\)/);
  assert.match(comp, /data-modo=\{app === null \? undefined : app \? "app" : "site"\}/);
  // Nenhum outro texto, botão ou link na secção.
  assert.doesNotMatch(comp, /<(?:button|a|Link|ButtonLink|Button)\b/);
  assert.doesNotMatch(comp, /FRASE_ESCADA_TAXAS|textoTaxaNaConta|TEXTO_CARTEIRAS/, "o texto sai só de textoDoPlanoNaConta");
});

test("A4 as rotas da página de preços não chegam ao app: /precos e /planos saem pelo proxy, /dashboard/assinatura vai a uma delas ou ao painel", () => {
  for (const r of ["/precos", "/planos"]) assert.ok(isMarketingPath(r), r);
  const proxy = ler("src/proxy.ts");
  assert.match(proxy, /if \(ehApp && isMarketingPath\(pathname\)\) \{/);
  const cfg = ler("next.config.ts");
  assert.match(cfg, /\{ source: "\/dashboard\/assinatura", destination: precosVisivel \? "\/precos" : "\/dashboard", permanent: false \}/);
  assert.match(cfg, /\{ source: "\/planos", destination: precosVisivel \? "\/precos" : "\/", permanent: precosVisivel \}/);
  const pag = ler("src/app/(dashboard)/dashboard/assinatura/page.tsx");
  assert.match(pag, /redirect\(PRECOS_VISIVEL \? "\/precos" : "\/dashboard"\)/);
});
