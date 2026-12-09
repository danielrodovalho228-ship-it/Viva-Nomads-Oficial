/*
  ORDEM-DUET-2163 (E972, ronda das 03h): /dashboard/conta pintava esqueleto cinzento em toda a tela, prévia incluída,
  apesar do PR #3874 e da t1666 verde. Causa (provada no lab com PAINEL_SESSAO_SERVIDOR=piloto, a chave da produção):
  com a sessão lida no servidor, o AuthGuard libera o 1º quadro, e o primeiro a pintar é o loading.tsx do painel — o
  SkeletonLista — enquanto a página espera getPerfilInicial + meuPerfilPublico (a prévia que o #3874 trouxe para o
  servidor). Numa leitura lenta, o esqueleto fica o tempo todo. A t1666 não via: corre com a chave desligada e só
  conta o esqueleto da prévia (espelho-carregando).
  Cura: como o Início (E797), na Conta o 1º quadro é a CASCA da seção (menu e título), nunca o esqueleto.
  Roda: node --test "src/app/(dashboard)/dashboard/e972-conta-sem-esqueleto.test.ts"
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const loading = readFileSync("src/app/(dashboard)/dashboard/loading.tsx", "utf8");

test("E972: na Conta, o carregamento desenha a casca da seção — nunca o SkeletonLista", () => {
  assert.match(loading, /import \{ CascaConta \} from "@\/components\/account\/casca-conta";/);
  assert.match(loading, /import \{ secaoDaRota \} from "@\/lib\/conta\/secoes";/);
  // O Início (E797) fica como está; o resto do painel passa por CarregandoForaDoInicio, que decide a Conta ANTES do
  // esqueleto genérico. Um usePathname por componente, no topo (nada de hook condicional).
  assert.match(loading, /return <CarregandoForaDoInicio \/>;\n\}/);
  const ini = loading.indexOf("function CarregandoForaDoInicio()");
  assert.ok(ini > loading.indexOf("export default function Loading()"));
  const corpo = loading.slice(ini);
  assert.match(corpo, /^function CarregandoForaDoInicio\(\) \{\n  const caminho = usePathname\(\) \?\? "";/);
  assert.equal((corpo.match(/usePathname\(\)/g) ?? []).length, 1);
  const iConta = corpo.indexOf('caminho.startsWith("/dashboard/conta")');
  const iEsqueleto = corpo.indexOf("return <SkeletonLista />");
  assert.ok(iConta > 0 && iEsqueleto > 0 && iConta < iEsqueleto, "a Conta decide ANTES do esqueleto genérico");
  // /dashboard/conta (menu no celular; no computador, vai ao Perfil): nada de cinza.
  assert.match(corpo, /if \(caminho === "\/dashboard\/conta"\) return null;/);
  // /dashboard/conta/<seção>: a casca daquela seção, com o título do Perfil à direita como na página.
  // ASSERÇÃO ALTERADA (ORDEM-DUET-2170, CURA-E972-casca-provisoria): a casca do loading passa a ser `provisoria` (inert/aria-hidden).
  assert.match(corpo, /const secao = secaoDaRota\(caminho\);\s*\n\s*if \(secao\) return <CascaConta ativo=\{secao\} topoDireita=\{secao === "perfil"\} provisoria>\{null\}<\/CascaConta>;/);
});

test("E972: a casca da Conta não traz blocos cinzentos (nada de Skeleton / animate-pulse)", () => {
  const casca = readFileSync("src/components/account/casca-conta.tsx", "utf8");
  assert.doesNotMatch(casca, /Skeleton|animate-pulse/);
});
