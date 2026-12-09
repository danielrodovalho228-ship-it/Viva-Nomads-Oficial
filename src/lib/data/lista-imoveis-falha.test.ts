/*
  Auditoria de erros e estados vazios — achado nº 4: em "Meus imóveis", uma falha do banco virava lista vazia e a tela
  dizia que o dono ainda não tinha imóveis (o que leva a cadastrar o mesmo imóvel de novo). Agora a tela pede a lista
  com `exigir`: a falha lança e o painel mostra "Não conseguimos abrir esta tela" com "Tentar de novo". As outras telas
  que só contam imóveis seguem com a lista vazia na falha (não derrubam o painel).
  Roda: node --test src/lib/data/lista-imoveis-falha.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const ler = (p: string) => readFileSync(new URL(`../../../${p}`, import.meta.url), "utf8");

test("listMyProperties: com exigir, a falha do banco lança — nunca vira 'você ainda não tem imóveis'", () => {
  const src = ler("src/lib/data/properties.ts");
  const fn = src.slice(src.indexOf("export async function listMyProperties"), src.indexOf("export async function listMyProperties") + 1200);
  assert.match(fn, /listMyProperties\(opcoes: \{ exigir\?: boolean \} = \{\}\)/);
  assert.match(fn, /if \(error && opcoes\.exigir\) throw new Error\(MSG_IMOVEIS_NAO_CARREGARAM\);\n\s*if \(error \|\| !data\) return \[\];/);
});

test("a tela Meus imóveis pede com exigir; o painel tem a tela de erro com 'Tentar de novo'", () => {
  assert.match(ler("src/app/(dashboard)/dashboard/imoveis/page.tsx"), /listMyProperties\(\{ exigir: true \}\)/);
  const erro = ler("src/app/(dashboard)/dashboard/error.tsx");
  assert.match(erro, /Não conseguimos abrir esta tela/);
  assert.match(erro, /Tentar de novo/);
  // A rota de API não passa exigir. O Início passa, mas a falha é pega ali mesmo (`ou("imoveis", …)`): vira o aviso "Não foi
  // possível ler agora: seus anúncios…" no topo, em vez de "0 anúncios" calado — e não derruba o painel inteiro.
  // ASSERÇÃO ALTERADA (E1360, ORDEM-DUET-2172): antes `doesNotMatch(rota, /listMyProperties\(\{ exigir: true \}\)/)` na rota
  // inteira. O clique "Usar dados do meu imóvel" do Simulador passou a pedir `?exigir=1` (a falha tem de aparecer, não virar
  // lista vazia). O que se guarda continua: SEM o parâmetro (o useProperties das outras telas), a rota não exige; com ele,
  // a exigência só existe dentro do ramo `exigir === "1"`, com try/catch que responde 500.
  const rota = ler("src/app/api/properties/mine/route.ts");
  const [ramoExigir, resto] = rota.split(/\n  \}\n  const properties = await listMyProperties\(\);/);
  assert.ok(resto !== undefined, "sem o parâmetro, a rota chama listMyProperties() sem exigir");
  assert.match(ramoExigir, /searchParams\.get\("exigir"\) === "1"/);
  assert.match(ramoExigir, /try \{\s*const properties = await listMyProperties\(\{ exigir: true \}\);[\s\S]*\} catch[\s\S]*status: 500/);
  assert.doesNotMatch(resto, /exigir/);
  assert.match(ler("src/app/(dashboard)/dashboard/inicio-dados.tsx"), /ou\("imoveis", listMyProperties\(\{ exigir: true \}\), \[\]\)/);
  // Ganhos: o enquadramento da reforma exige a leitura, mas a falha é pega ali mesmo (o cartão diz que não calculou) —
  // a tela de Ganhos não cai inteira.
  const ganhos = ler("src/app/(dashboard)/dashboard/ganhos/page.tsx");
  assert.match(ganhos, /try \{\s*\[contratos, imoveis\] = await Promise\.all\(\[getMeusContratos\(\{ exigir: true \}\), listMyProperties\(\{ exigir: true \}\)\]\);\s*\} catch \{\s*return \{ indisponivel: true \};/);
});
