/*
  E1495 (Gerente, ronda das 18h de 14/12, resíduo do E1487 provado ao vivo) — menu único SEM troca de modo.
  1. Nenhum grupo «Modo» com os botões Morador e Proprietário no painel (o interruptor do Início do E1467 sai).
  2. As abas de trabalho (faixa do computador e barra de baixo) são as da CONTA, lidas da fonte única (abas-painel.ts,
     papelDasAbasDaConta): proprietário quando a conta tem imóvel (o mesmo dado do grupo «Meus imóveis» do menu), senão
     morador. O conjunto não muda com o modo nem com a página aberta (ex.: /dashboard/pedidos já não troca para o
     conjunto do morador).
  3. Quem desenha as abas (o hook da barra, a casca e a faixa) não lê o modo para escolher o conjunto.
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";
import * as abas from "../../config/abas-painel.ts";
import { contaDaCasca } from "../conta/menu-conta-casca.ts";

const RAIZ = new URL("../../../", import.meta.url).pathname;
const fonte = (rel: string) => fonteSemComentarios(readFileSync(join(RAIZ, rel), "utf8"));

function arquivos(dir: string, saida: string[] = []): string[] {
  for (const nome of readdirSync(dir)) {
    const p = join(dir, nome);
    if (statSync(p).isDirectory()) arquivos(p, saida);
    else if (/\.tsx$/.test(nome) && !/\.test\.tsx$/.test(nome)) saida.push(p);
  }
  return saida;
}

test("E1495 1. nenhum grupo «Modo» com botões Morador e Proprietário no painel (nem o interruptor do Início)", () => {
  const achados: string[] = [];
  for (const f of arquivos(join(RAIZ, "src"))) {
    const t = fonteSemComentarios(readFileSync(f, "utf8"));
    if (/aria-label=["{]?["`]?Modo["`]?\}?/.test(t) || /<InterruptorModo\b/.test(t)) achados.push(f.slice(RAIZ.length));
  }
  assert.deepEqual(achados, [], "o grupo «Modo» saiu do painel");
  assert.ok(!existsSync(join(RAIZ, "src/components/painel/interruptor-modo.tsx")), "o interruptor do Início saiu");
  const vg = fonte("src/app/(dashboard)/dashboard/visao-geral-client.tsx");
  const topo = vg.slice(vg.indexOf("export function InicioTopo"), vg.indexOf("export function MarcadorSecaoInicio"));
  assert.ok(topo.length > 0, "o topo do Início existe");
  assert.doesNotMatch(topo, /inicio-modo|Morador|Proprietário|useViewMode/, "o topo do Início não tem troca de modo");
  assert.ok(!("MODOS_DO_INICIO" in (abas as Record<string, unknown>)));
  assert.doesNotMatch(fonte("src/lib/painel/inicio-morador.ts"), /MODOS_DO_INICIO/, "a lista dos botões do interruptor saiu");
});

const ROTAS = [
  "/dashboard",
  "/dashboard/pedidos",
  "/dashboard/candidaturas",
  "/dashboard/propostas",
  "/dashboard/visitas",
  "/dashboard/locacoes",
  "/dashboard/favoritos",
  "/buscar",
  "/dashboard/imoveis",
  "/dashboard/leads",
  "/dashboard/orcamentos",
  "/dashboard/contratos",
  "/dashboard/mensagens",
  "/dashboard/conta",
  "/ajuda",
];

type Fn = (p: { admin: boolean; pathname: string; proprietario: boolean; parceiroAprovado: boolean; preferenciaParceiro?: boolean }) => abas.PapelAbas | null;

test("E1495 2. as abas são as da conta, na fonte única: o mesmo conjunto em todas as páginas, sem modo", () => {
  const f = (abas as unknown as { papelDasAbasDaConta?: Fn }).papelDasAbasDaConta;
  assert.equal(typeof f, "function", "abas-painel.ts exporta papelDasAbasDaConta");
  for (const proprietario of [true, false])
    for (const admin of [false, true]) {
      const esperado = proprietario ? abas.ABAS_PROPRIETARIO : abas.ABAS_MORADOR;
      for (const pathname of ROTAS) {
        const papel = f!({ admin, pathname, proprietario, parceiroAprovado: false });
        assert.equal(abas.abasDoPapelPainel(papel), esperado, `${JSON.stringify({ proprietario, admin })} em ${pathname}`);
      }
    }
  // O caso provado ao vivo: o dono abre /dashboard/pedidos e as abas ficam as dele.
  assert.equal(f!({ admin: false, pathname: "/dashboard/pedidos", proprietario: true, parceiroAprovado: false }), "proprietario");
  // A regra não lê modo nenhum.
  const corpo = fonte("src/config/abas-painel.ts");
  const fn = corpo.slice(corpo.indexOf("export function papelDasAbasDaConta"), corpo.indexOf("\n}\n", corpo.indexOf("export function papelDasAbasDaConta")));
  assert.doesNotMatch(fn, /modo|papelDaRota|AREA_MORADOR|AREA_PROPRIETARIO/i, "sem modo e sem área de página");
});

test("E1495 2b. a casca: o papel das abas do topo e das subabas é o da conta (não muda com o modo nem com a página)", () => {
  for (const modo of ["owner", "tenant"] as const)
    for (const pathname of ROTAS) {
      const dono = contaDaCasca({ admin: false, modo, parceiroAprovado: false, pathname, temImovel: true });
      const morador = contaDaCasca({ admin: false, modo, parceiroAprovado: false, pathname, temImovel: false });
      assert.equal(dono.papelTopo, "proprietario", `dono em ${modo} ${pathname}`);
      assert.equal(morador.papelTopo, "morador", `morador em ${modo} ${pathname}`);
    }
});

test("E1495 3. quem desenha as abas não escolhe o conjunto pelo modo", () => {
  const hook = fonte("src/components/layout/use-barra-do-papel.ts");
  assert.match(hook, /papelDasAbasDaConta\(/, "o hook da barra e da faixa lê a regra da conta");
  assert.doesNotMatch(hook, /papelDaBarra\(|useModoAtual|activeMode|world/, "sem o modo ativo nem o `world`");
  const casca = fonte("src/lib/conta/menu-conta-casca.ts");
  assert.match(casca, /papelDasAbasDaConta\(/);
  for (const rel of ["src/components/menu-unico/menu-unico-da-casca.tsx", "src/components/layout/mobile-tab-bar.tsx"])
    assert.doesNotMatch(fonte(rel), /\bworld\b/, `${rel}: sem o \`world\` (o modo de onde vinham as abas)`);
  for (const rel of ["src/components/layout/dashboard-shell.tsx", "src/components/menu-unico/cabecalho-publico.tsx", "src/app/(public)/layout.tsx", "src/app/not-found.tsx"])
    assert.doesNotMatch(fonte(rel), /\bworld=/, `${rel}: não passa modo às abas`);
});
