/*
  E1427 + E1423 — o MENU ÚNICO a sério (ordem do Gerente: "um só menu para tudo", forma aprovada a 11/12, protótipo #4561).
  1. o modelo: nenhum destino em dois sítios, nada do E1368/E1375, a Conta toda dentro do menu, a equipe só com a porta,
     os nomes da fonte única e cada destino com página;
  2. a conta real → o menu (rotina pura que a casca e o cabeçalho público chamam);
  3. a faixa: sino · foto · ≡ (≡ no fim, à direita); a foto leva ao Perfil e NÃO abre o menu;
  4. o painel: um só, pela direita, igual no celular e no computador; grupos que abrem no sítio; sem "Ver como";
  5. a casca do painel usa a faixa no computador, no celular e no app; o "Conta ▾" e as abas do topo saíram;
  6. o cabeçalho público, com sessão, mostra a faixa em todas as larguras (a busca incluída);
  e as réguas de estilo da casa nos ficheiros novos.
  Roda: node --test src/lib/menu-unico/e1427-menu-unico.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { FAIXA, FORA_DO_MENU, destinosDoMenu, menuUnico, type ContaDoMenu } from "./menu-unico.ts";
import { contaDoMenu, contagensDoMenu, papeisDaConta } from "./conta-do-menu.ts";
import { ABAS_MORADOR, ABAS_PARCEIRO, ABAS_PROPRIETARIO } from "../../config/abas-painel.ts";
import { SECOES_CONTA } from "../conta/secoes.ts";
import { portaParaServicoEscondido } from "../parceiros/portas-servicos.ts";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";
import { violacoesEstilo } from "../estilo/regras-estilo.ts";

const RAIZ = new URL("../../../", import.meta.url).pathname;
const ler = (p: string) => readFileSync(join(RAIZ, p), "utf8");
const fonte = (p: string) => fonteSemComentarios(ler(p));
const PAINEL = "src/components/menu-unico/painel-menu-unico.tsx";
const FAIXA_TSX = "src/components/menu-unico/faixa-sessao.tsx";
const CASCA = "src/components/layout/dashboard-shell.tsx";
const TOPO = "src/components/layout/topo-dono.tsx";
const NAVBAR = "src/components/layout/navbar.tsx";

/** Todas as combinações de papéis (com e sem estadia, com e sem carteira e indicações). */
function contas(): ContaDoMenu[] {
  const lista: ContaDoMenu[] = [];
  for (let m = 0; m < 64; m++) {
    const b = (k: number) => !!(m & (1 << k));
    lista.push({ morador: true, proprietario: b(0), avaliador: b(1), equipe: b(2), estadiaAtiva: b(3), imoveisAtivos: b(4) ? 5 : 0, indicacoes: b(5) });
  }
  return lista;
}

test("1a. nenhum destino em dois sítios do menu (todas as combinações de papéis)", () => {
  for (const c of contas()) {
    const d = destinosDoMenu(menuUnico(c));
    assert.deepEqual(d.filter((h, i) => d.indexOf(h) !== i), [], JSON.stringify(c));
  }
});

test("1b. nada do E1368 (serviços de parceiros escondidos) nem do E1375 (plano gestor)", () => {
  for (const h of contas().flatMap((c) => destinosDoMenu(menuUnico(c)))) {
    assert.equal(portaParaServicoEscondido(h, false), false, `E1368: ${h}`);
    for (const re of FORA_DO_MENU) assert.doesNotMatch(h, re, h);
  }
});

test("1c. a Conta mora toda no menu (Notificações e Avaliações só lá); quem é dono e morador vê os dois grupos", () => {
  for (const c of contas()) {
    const m = menuUnico(c);
    const conta = m.pessoal.find((i) => i.id === "conta")!;
    assert.deepEqual(conta.filhos!.map((f) => f.href).sort(), SECOES_CONTA.filter((s) => s.id !== "ajuda").map((s) => s.href).sort());
    for (const i of m.trabalho) for (const h of i.filhos?.map((f) => f.href) ?? [i.href]) assert.ok(!["/dashboard/notificacoes", "/dashboard/avaliacoes"].includes(h!), h);
    if (c.proprietario) assert.ok(m.trabalho.some((i) => i.id === "moradia") && m.trabalho.some((i) => i.id === "imoveis"));
    assert.ok(m.pessoal.some((i) => i.id === "ajuda") && m.sair.acao === "sair");
  }
});

test("1d. a equipe vê só a porta \"Área da equipe\" (/admin)", () => {
  for (const c of contas()) {
    const admin = destinosDoMenu(menuUnico(c)).filter((h) => h.startsWith("/admin"));
    assert.deepEqual(admin, c.equipe ? ["/admin"] : []);
  }
});

test("1e. os nomes vêm da fonte única e cada destino tem página", () => {
  const m = menuUnico({ morador: true, proprietario: true, avaliador: true, equipe: true, estadiaAtiva: true, imoveisAtivos: 9, indicacoes: true });
  const itens = [...ABAS_MORADOR, ...ABAS_PROPRIETARIO, ...ABAS_PARCEIRO].flatMap((a) => [a, ...(a.subabas ?? [])]);
  for (const i of [...m.trabalho, ...m.pessoal]) {
    for (const f of i.filhos ?? []) {
      const subs = itens.filter((x) => x.href === f.href).map((x) => x.rotulo);
      const secao = SECOES_CONTA.find((s) => s.href === f.href)?.rotulo;
      if (subs.length || secao) assert.ok(subs.includes(f.rotulo) || secao === f.rotulo || (f.href === "/buscar" && f.rotulo === "Buscar"), `${f.href}: "${f.rotulo}"`);
    }
  }
  const paginas = new Set<string>();
  const varrer = (d: string) => {
    for (const n of readdirSync(join(RAIZ, d))) {
      const p = `${d}/${n}`;
      if (statSync(join(RAIZ, p)).isDirectory()) varrer(p);
      else if (n === "page.tsx") paginas.add("/" + d.replace(/^src\/app\/?/, "").split("/").filter((s) => !/^\(.*\)$/.test(s)).join("/"));
    }
  };
  varrer("src/app");
  for (const h of [...destinosDoMenu(m), m.perfil, FAIXA.sino]) {
    const c = h.split(/[?#]/)[0];
    const existe = paginas.has(c) || [...paginas].some((p) => p.includes("[") && new RegExp(`^${p.replace(/\[[^\]]+\]/g, "[^/]+")}$`).test(c));
    assert.ok(existe, `sem página: ${h}`);
  }
});

test("2. a conta real → o menu: morador sempre; dono = já anunciou; avaliador = parceria aprovada; equipe = admin", () => {
  const base = { temImovel: false, parceiroAprovado: false, admin: false, estadiaAtiva: false, imoveisAtivos: 0, indicacoes: false };
  assert.deepEqual(contaDoMenu(base), { morador: true, proprietario: false, avaliador: false, equipe: false, estadiaAtiva: false, imoveisAtivos: 0, indicacoes: false });
  assert.deepEqual(contaDoMenu({ ...base, temImovel: true, parceiroAprovado: true, admin: true, estadiaAtiva: true, imoveisAtivos: 4, indicacoes: true }), {
    morador: true, proprietario: true, avaliador: true, equipe: true, estadiaAtiva: true, imoveisAtivos: 4, indicacoes: true,
  });
  assert.equal(papeisDaConta(contaDoMenu(base)), "Morador");
  assert.equal(papeisDaConta(contaDoMenu({ ...base, temImovel: true })), "Proprietário e morador");
  assert.equal(papeisDaConta(contaDoMenu({ ...base, temImovel: true, parceiroAprovado: true })), "Proprietário, morador e avaliador");
  // Os números que a casca já lê (contadores do painel e avisos do sino); o que não tem fonte fica 0 (o número não aparece).
  assert.deepEqual(contagensDoMenu({ propostasAguardando: 2, contratosParaAssinar: 1 }, 5), { mensagens: 0, interessados: 0, avisos: 5, propostas: 2, pedidos: 0, contratos: 1 });
});

test("3. a faixa: sino · foto · ≡ (≡ no fim); a foto é um link ao Perfil e não abre o menu", () => {
  const f = fonte(FAIXA_TSX);
  const pos = ["<SinoAvisos", 'data-testid="faixa-foto"', "<PainelMenuUnico"].map((s) => f.indexOf(s));
  assert.ok(pos.every((p) => p > 0), pos.join());
  assert.deepEqual([...pos].sort((a, b) => a - b), pos, "ordem: sino, foto, ≡");
  const foto = f.slice(f.lastIndexOf("<Link", pos[1]), f.indexOf("</Link>", pos[1]));
  assert.match(foto, /href=\{FAIXA\.foto\}/);
  assert.doesNotMatch(foto, /aberto|abrir|onClick/);
  assert.match(foto, /<Avatar /, "a foto (ou as iniciais) da pessoa");
});

test("4. o painel: um só, pela direita em todas as larguras, com o cartão da pessoa no topo, grupos que abrem no sítio e sem \"Ver como\"", () => {
  const p = fonte(PAINEL);
  assert.equal(p.match(/data-testid="menu-unico-painel"/g)?.length, 1, "um painel só");
  assert.equal(p.match(/data-testid="abrir-menu-unico"/g)?.length, 1, "um ≡ só");
  const painel = p.slice(p.indexOf('role="dialog"'), p.indexOf('data-testid="menu-unico-painel"'));
  assert.match(painel, /fixed inset-y-0 right-0/, "entra pela direita");
  assert.doesNotMatch(painel, /\b(?:sm|md|lg|xl):(?:hidden|block|flex|static|relative|left-|inset-x)/);
  assert.match(p, /aria-label="Abrir o menu"/);
  assert.match(p, /aria-label="Fechar o menu"/);
  assert.match(p, /data-testid="menu-unico-cartao-perfil"/);
  assert.ok(p.indexOf('data-testid="menu-unico-cartao-perfil"') < p.indexOf("menu.trabalho"), "o cartão vem antes dos grupos");
  assert.match(p, /aria-expanded=\{temFilhos \? estaAberto : undefined\}/, "o grupo abre no sítio (acordeão)");
  assert.match(p, /e\.key === "Escape"/);
  assert.doesNotMatch(p + fonte("src/lib/menu-unico/menu-unico.ts"), /Ver como|modo-morador|modo-proprietario/);
  // Folhas são links de verdade (Next), não botões que mudam estado.
  assert.match(p, /<Link\b[^>]*data-testid="menu-unico-folha"|data-testid="menu-unico-folha"[^>]*\/?>/);
});

test("5. a casca do painel: a faixa no computador, no celular e no app; sem \"Conta ▾\" nem abas no topo", () => {
  const c = fonte(CASCA);
  assert.match(c, /<FaixaDaSessao\b/);
  assert.doesNotMatch(c, /<MenuConta\b/, "o menu da Conta (avatar) saiu: tudo está no ≡");
  assert.match(c, /contaDoMenu\(/);
  const t = fonte(TOPO);
  const topo = t.slice(t.indexOf("export function TopoPainel"), t.indexOf("export function Sino"));
  assert.match(topo, /<FaixaDaSessao\b/);
  assert.doesNotMatch(topo, /<MenuConta\b|abas-\$\{px\}|p\.abas\.map/, "o topo do computador não repete o menu em abas");
  assert.match(topo, /href="\/buscar"/, "a busca fica à vista no topo do computador");
});

test("6. o cabeçalho público, com sessão, mostra a faixa em todas as larguras (a busca incluída); sem \"Meu painel\"", () => {
  const n = fonte(NAVBAR);
  assert.match(n, /<FaixaDaSessao\b/);
  assert.doesNotMatch(n, /function MeuPainel|nav-meu-painel/);
  // Sem sessão o cabeçalho segue fora do celular (E1404); com sessão, fica.
  assert.match(n, /!loggedIn && "max-md:hidden"/);
});

test("réguas da casa nos ficheiros novos: sem style inline, sem cor à mão, classes do estilo", () => {
  const achados: string[] = [];
  for (const f of [PAINEL, FAIXA_TSX]) {
    const s = fonte(f);
    if (/\bstyle=\{/.test(s)) achados.push(`${f}: style inline`);
    for (const m of s.matchAll(/#[0-9a-fA-F]{3,8}\b|\brgba?\(/g)) achados.push(`${f}: cor à mão ${m[0]}`);
    for (const v of violacoesEstilo(s)) achados.push(`${f}:${v.linha} ${v.tipo} ${v.classe}`);
  }
  assert.deepEqual(achados, []);
});
