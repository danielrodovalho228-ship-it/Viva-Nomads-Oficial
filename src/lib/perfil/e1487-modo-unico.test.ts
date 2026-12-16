/*
  Decisão do coordenador (16/12): a etiqueta "Perfil · X", os números do cartão "Seu perfil público" e a frase do
  arranque a frio leem o MESMO valor do modo ativo que o seletor do menu mostra. Nenhuma outra leitura do papel (nem o
  papel guardado no perfil, nem um `world` fixo). Trava PURA (node --test) da ligação.
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";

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
  assert.match(menu, /const modoDaBarra: ModoDoMenu = barra\.papel \?\? "morador";/, "o seletor mostra o papel da barra");
});

test("MODO-2. a etiqueta, os números e a frase do arranque a frio leem o MESMO useModoDoPerfil (o valor do seletor)", () => {
  const c = ler("src/components/account/reputacao-do-modo.tsx");
  assert.match(c, /export function useModoDoPerfil\(\): ModoDaReputacao \{\s*return useBarraDoPapel\(useMundoDaCasca\(\), false\)\.papel \?\? "morador";\s*\}/);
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
