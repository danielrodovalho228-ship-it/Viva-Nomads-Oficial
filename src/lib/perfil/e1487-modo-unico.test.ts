/*
  Decisão do coordenador (16/12): a etiqueta "Perfil · X", os números do cartão "Seu perfil público" e a frase do
  arranque a frio leem o MESMO valor do modo ativo que o seletor do menu mostra. Nenhuma outra leitura do papel (nem o
  papel guardado no perfil, nem um `world` fixo). Trava PURA (node --test) da ligação.
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";
import { menuUnico, modoDoMenu, type ContaDoMenu } from "../menu-unico/menu-unico.ts";
import { ETIQUETA_DO_MODO, type ModoDaReputacao } from "./reputacao-do-modo.ts";

const ler = (rel: string) => fonteSemComentarios(readFileSync(new URL(`../../../${rel}`, import.meta.url), "utf8"));

test("MODO-1. um world só: a casca (menu com o seletor e barra de baixo) e o Perfil usam useMundoDaCasca", () => {
  const hook = ler("src/components/layout/use-barra-do-papel.ts");
  assert.match(hook, /export function useMundoDaCasca\(\): "tenant" \| "owner" \{\s*return useViewMode\(\)\.mode === "owner" \? "owner" : "tenant";\s*\}/);
  const casca = ler("src/components/layout/dashboard-shell.tsx");
  assert.match(casca, /const mundo = useMundoDaCasca\(\);/);
  assert.equal((casca.match(/world=\{mundo\}/g) ?? []).length, 2, "o menu único e a barra de baixo");
  assert.doesNotMatch(casca, /world=\{mode === "owner"/, "nenhum world calculado à parte");
  const menu = ler("src/components/menu-unico/menu-unico-da-casca.tsx");
  assert.match(menu, /const barra = useBarraDoPapel\(world, comContrato\);/);
  // Asserção alterada (MU-1, Pista 4): o seletor NÃO mostra barra.papel cru; mostra modoDoMenu da conta com esse papel.
  assert.match(menu, /const modoDaBarra: ModoDoMenu = barra\.papel \?\? "morador";/);
  assert.match(menu, /const menu = menuUnico\(\{ \.\.\.conta, modo, aguardando: sino\.aguardando \}\);/);
  assert.match(ler("src/lib/menu-unico/menu-unico.ts"), /const modo = modoDoMenu\(c\);[\s\S]{0,400}seletor: seletorDeModo\(c, modo, c\.aguardando\)/, "o seletor recebe o modo normalizado");
});

test("MODO-3 (MU-1). a MESMA conta vai ao menu e ao Perfil, e o Perfil normaliza como o seletor", () => {
  const casca = ler("src/components/layout/dashboard-shell.tsx");
  assert.match(casca, /const contaDoMenu: ContaDoMenu = \{ morador: true, proprietario: temImovel, avaliador: parceiroAprovado,/);
  assert.match(casca, /conta=\{contaDoMenu\}/, "o menu recebe a conta");
  assert.match(casca, /<ProvedorContaDoMenu value=\{papelTopo \? contaDoMenu : null\}>\s*<ProvedorContaDaCasca value=\{\{ itens: itensConta, onAcao: aoAcaoConta \}\}>\{children\}<\/ProvedorContaDaCasca>\s*<\/ProvedorContaDoMenu>/, "o conteúdo recebe a MESMA conta");
  const c = ler("src/components/account/reputacao-do-modo.tsx");
  assert.match(c, /const papel = useBarraDoPapel\(useMundoDaCasca\(\), false\)\.papel \?\? "morador";\s*const conta = useContaDoMenuDaCasca\(\);\s*return conta \? modoDoMenu\(\{ \.\.\.conta, modo: papel \}\) : papel;/);
});

test("MODO-4 (MU-1). o modo que o seletor recebe é o modo da etiqueta, em todas as contas e papéis", () => {
  const base: ContaDoMenu = { morador: true, proprietario: false, avaliador: false, equipe: false, estadiaAtiva: false, imoveisAtivos: 0, indicacoes: false };
  // O caso medido pela Pista 4: modo proprietário guardado, sem imóvel → o seletor marca Morador, e a etiqueta também.
  assert.equal(modoDoMenu({ ...base, modo: "proprietario" }), "morador");
  assert.equal(ETIQUETA_DO_MODO[modoDoMenu({ ...base, modo: "proprietario" })], "Perfil · Morador");
  for (const proprietario of [false, true])
    for (const avaliador of [false, true])
      for (const papel of ["morador", "proprietario", "parceiro"] as ModoDaReputacao[]) {
        const conta = { ...base, proprietario, avaliador };
        const doPerfil = modoDoMenu({ ...conta, modo: papel }); // o que useModoDoPerfil devolve dentro da casca
        const doSeletor = menuUnico({ ...conta, modo: papel }).seletor?.opcoes.find((o) => o.ativo)?.papel;
        assert.equal(doSeletor, doPerfil, `dono=${proprietario} avaliador=${avaliador} papel=${papel}`);
      }
});

test("MODO-2. a etiqueta, os números e a frase do arranque a frio leem o MESMO useModoDoPerfil (o valor do seletor)", () => {
  const c = ler("src/components/account/reputacao-do-modo.tsx");
  assert.match(c, /export function useModoDoPerfil\(\): ModoDaReputacao \{\s*const papel = useBarraDoPapel\(useMundoDaCasca\(\), false\)\.papel \?\? "morador";/);
  const etiqueta = c.slice(c.indexOf("export function EtiquetaDoModo"), c.indexOf("function useFatosDaReputacao"));
  assert.match(etiqueta, /const modo = useModoDoPerfil\(\);/);
  const numeros = c.slice(c.indexOf("export function NumerosDoModo"));
  assert.match(numeros, /const modo = useModoDoPerfil\(\);/);
  assert.match(numeros, /reputacaoDoModo\(modo, fatos\)/);
  // Nenhuma outra leitura do papel no Perfil: nem o papel guardado (role/ehDono/activeMode), nem useViewMode à parte.
  for (const rel of ["src/components/account/reputacao-do-modo.tsx", "src/components/account/seu-perfil-publico.tsx", "src/components/account/como-os-outros-te-veem.tsx"]) {
    const s = ler(rel);
    assert.doesNotMatch(s, /useViewMode|activeMode|useModoAtual|\.role\b|ehDono|useBarraDoPapel\("(tenant|owner)"/, `${rel}: nenhuma outra leitura do papel`);
  }
  assert.equal((c.match(/useBarraDoPapel\(/g) ?? []).length, 1, "uma leitura do modo só, em useModoDoPerfil");
});
