/*
  E1487 — o menu do computador igual ao do celular, na definição v3.1 do coordenador (14/12, "Definindo o destino dos
  itens do menu"). Travas do MODELO (puro): a mesma lista nas duas larguras sai de menuUnico().
  1. Sem troca de modo no menu: nenhum destino com ?modo=; no topo, um "Início" único.
  2. Os grupos da v3.1, com os nomes lidos da lista única (config/menu-por-papel.ts, GRUPOS_DO_MENU), na ordem:
     Início · Minha moradia · Meus imóveis · Contratos e dinheiro · Mensagens e Ferramentas · (avaliador) · … · Conta ·
     Ajuda · Sair. Saem "Ferramentas do morador" e "Ferramentas do proprietário". Só os grupos dos papéis da conta.
  3. Um perfil só: o cartão "Ver perfil" e a foto da faixa levam ao mesmo endereço, /dashboard/conta/perfil.
  4. Nenhum destino do mapa aprovado (telas 2 a 18) se perde; nenhum destino repetido.
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { DESTINOS_DO_MAPA, FAIXA, HREF_VISAO_GERAL, destinosDoMenu, menuUnico, modoDaVisaoGeral, type ContaDoMenu, type MenuUnico } from "./menu-unico.ts";
import { GRUPOS_DO_MENU } from "../../config/menu-por-papel.ts";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";

const BASE: ContaDoMenu = { morador: true, proprietario: false, avaliador: false, equipe: false, estadiaAtiva: false, imoveisAtivos: 0, indicacoes: false };

/** As 32 contas: proprietário, avaliador, equipe, estadia e indicações ligados e desligados (todo o mundo é morador). */
function todasAsContas(): ContaDoMenu[] {
  const r: ContaDoMenu[] = [];
  for (let m = 0; m < 32; m++)
    r.push({ ...BASE, proprietario: !!(m & 1), avaliador: !!(m & 2), equipe: !!(m & 4), estadiaAtiva: !!(m & 8), indicacoes: !!(m & 16), imoveisAtivos: m & 1 ? 3 : 0 });
  return r;
}

const grupos = (m: MenuUnico) => m.itens.filter((i) => i.filhos?.length).map((i) => i.rotulo);
const todos = (m: MenuUnico) => [...m.itens.map((i) => i.rotulo), m.sair.rotulo];

test("E1487 1. nenhum destino do menu tem ?modo= (em nenhuma conta); o topo é um Início único, no endereço do Início", () => {
  for (const c of todasAsContas()) {
    const m = menuUnico(c);
    const comModo = destinosDoMenu(m).filter((h) => /[?&]modo=/.test(h));
    assert.deepEqual(comModo, [], JSON.stringify(c));
    assert.equal(m.itens[0].rotulo, GRUPOS_DO_MENU.inicio);
    assert.equal(m.itens[0].href, HREF_VISAO_GERAL, "o Início é o endereço do Início, sem papel");
    assert.equal(m.itens.filter((i) => i.rotulo === GRUPOS_DO_MENU.inicio).length, 1, "um Início só");
    assert.ok(!m.itens.some((i) => i.filhos?.some((f) => f.rotulo === "Visão geral")), "as Visões gerais saíram");
  }
  assert.ok(!Object.keys(DESTINOS_DO_MAPA).some((k) => /VisaoGeral$/.test(k)), "o mapa já não tem as Visões gerais");
});

test("E1487 2. os grupos da v3.1, na ordem e com os nomes da lista única (menu-por-papel.ts)", () => {
  const G = GRUPOS_DO_MENU;
  assert.deepEqual(
    [G.inicio, G.moradia, G.imoveis, G.dinheiro, G.mensagensEFerramentas, G.avaliador, G.conta, G.ajuda, G.sair],
    ["Início", "Minha moradia", "Meus imóveis", "Contratos e dinheiro", "Mensagens e Ferramentas", "Meu trabalho de avaliador", "Conta", "Ajuda", "Sair"],
  );
  const tudo = menuUnico({ ...BASE, proprietario: true, avaliador: true, imoveisAtivos: 3 });
  assert.deepEqual(grupos(tudo), [G.moradia, G.imoveis, G.dinheiro, G.mensagensEFerramentas, G.avaliador, G.conta, G.ajuda]);
  const rotulos = todos(tudo);
  assert.equal(rotulos[0], G.inicio);
  assert.deepEqual(rotulos.slice(-3), [G.conta, G.ajuda, G.sair], "Conta e Ajuda; Sair por fim");
  for (const c of todasAsContas()) {
    const nomes = todos(menuUnico(c));
    assert.ok(!nomes.includes("Ferramentas do morador") && !nomes.includes("Ferramentas do proprietário"), "os grupos antigos saíram");
  }
});

test("E1487 3. só os grupos dos papéis da conta (sem 'Ver como')", () => {
  const G = GRUPOS_DO_MENU;
  const morador = grupos(menuUnico(BASE));
  assert.deepEqual(morador, [G.moradia, G.mensagensEFerramentas, G.conta, G.ajuda]);
  const dono = grupos(menuUnico({ ...BASE, proprietario: true }));
  assert.deepEqual(dono, [G.moradia, G.imoveis, G.dinheiro, G.mensagensEFerramentas, G.conta, G.ajuda]);
  const avaliador = grupos(menuUnico({ ...BASE, avaliador: true }));
  assert.deepEqual(avaliador, [G.moradia, G.mensagensEFerramentas, G.avaliador, G.conta, G.ajuda]);
});

test("E1487 4. um perfil só: o cartão 'Ver perfil' e a foto da faixa levam a /dashboard/conta/perfil", () => {
  for (const c of todasAsContas()) assert.equal(menuUnico(c).perfil, "/dashboard/conta/perfil");
  assert.equal(FAIXA.foto, "/dashboard/conta/perfil");
  assert.ok(!Object.values(DESTINOS_DO_MAPA).includes("/dashboard/conta/perfil-publico" as never), "perfil-publico não é destino de porta nenhuma");
});

test("E1487 5. nenhum destino do mapa aprovado se perde (conta com todos os papéis) e nenhum se repete", () => {
  const cheia: ContaDoMenu = { ...BASE, proprietario: true, avaliador: true, equipe: true, estadiaAtiva: true, imoveisAtivos: 3, indicacoes: true };
  const destinos = destinosDoMenu(menuUnico(cheia));
  const faltam = Object.entries(DESTINOS_DO_MAPA)
    .filter(([k]) => k !== "sair" && k !== "verPerfil")
    .filter(([, h]) => !destinos.includes(h))
    .map(([k]) => k);
  assert.deepEqual(faltam, []);
  for (const c of todasAsContas()) {
    const d = destinosDoMenu(menuUnico(c));
    assert.equal(new Set(d).size, d.length, `destino repetido: ${JSON.stringify(c)}`);
  }
  // O que estava no menu de 12/12 continua lá: Ganhos, contratos, recibos, simulador, agenda, favoritos, buscas…
  for (const h of ["/dashboard/ganhos", "/dashboard/simulador", "/dashboard/agenda", "/dashboard/ferramentas", "/dashboard/mensagens", "/dashboard/carteira", "/dashboard/indicacoes", "/admin"])
    assert.ok(destinos.includes(h), h);
});

test("E1487 6. menu-unico.ts não escreve o nome de nenhum grupo: lê-os de GRUPOS_DO_MENU", () => {
  const fonte = fonteSemComentarios(readFileSync("src/lib/menu-unico/menu-unico.ts", "utf8"));
  for (const nome of Object.values(GRUPOS_DO_MENU)) assert.ok(!fonte.includes(`"${nome}"`), `o nome "${nome}" está escrito no menu`);
  assert.match(fonte, /GRUPOS_DO_MENU/);
});

test("E1487 7. os endereços antigos com ?modo= (links guardados) ainda acertam o modo, mas não são destino do menu", () => {
  assert.equal(modoDaVisaoGeral("/dashboard?modo=morador"), "tenant");
  assert.equal(modoDaVisaoGeral("/dashboard?modo=proprietario"), "owner");
  assert.equal(modoDaVisaoGeral("/dashboard"), null);
});
