/*
  Cura da casca da Conta no computador (SEQ-1 a SEQ-11; MU-1, MU-4, MU-5). Ordem do Gerente, prompt do coordenador:
  1. sai a barra lateral "CONTA" de todas as telas da Conta, em todas as larguras; a navegação da Conta vive só no menu
     único (o grupo Conta); a coluna lateral fica estacionada (não se apaga);
  2. um nome por destino, lido de uma só fonte (secoes.ts): "Taxas e pagamentos", "Documentos e verificação", "Dados
     fiscais", no título da tela e no item do menu; os apelidos de ALIAS_SECAO ficam para os endereços antigos;
  3. o "ativo" passa a ser do menu: com o menu aberto, o item da tela atual vem marcado (aria-current="page" e o estilo
     do mockup), lido do endereço da página, em todo o menu.
  Roda: node --test --experimental-strip-types src/lib/conta/conta-sem-lateral.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";
import { ALIAS_SECAO, SECOES_CONTA, SECOES_MENU_CONTA, itemDaSecao, secaoDaRota } from "./secoes.ts";
import { TITULO_TAXAS_E_PAGAMENTOS, HREF_TAXAS_E_PAGAMENTOS } from "./taxas-e-pagamentos.ts";
import { TITULO_DOCUMENTOS_E_VERIFICACAO, HREF_DOCUMENTOS_E_VERIFICACAO } from "./documentos-e-verificacao.ts";
import { TITULO_DADOS_FISCAIS, HREF_DADOS_FISCAIS } from "./tela-dados-fiscais.ts";
import { ehPerfilAtual, itemAtualDoMenu, menuUnico, type ContaDoMenu } from "../menu-unico/menu-unico.ts";

const SRC = new URL("../../", import.meta.url).pathname;
const ler = (p: string) => fonteSemComentarios(readFileSync(join(SRC, p), "utf8"));
const CONTA: ContaDoMenu = { morador: true, proprietario: true, avaliador: true, equipe: false, estadiaAtiva: true, imoveisAtivos: 3, indicacoes: true };

/** As três telas do menu da Conta com nome do mockup (10, 12 e 13): id, nome, endereço. */
const TRES = [
  ["taxas-e-pagamentos", "Taxas e pagamentos", "/dashboard/conta/taxas-e-pagamentos"],
  ["documentos-e-verificacao", "Documentos", "/dashboard/conta/documentos-e-verificacao"], // asserção alterada (§34, PR de textos, 17/12): "Documentos e verificação" passa a "Documentos"
  ["dados-fiscais", "Dados fiscais", "/dashboard/conta/dados-fiscais"],
] as const;

test("SEQ nomes: as três secções do mockup estão em secoes.ts, com o nome e o endereço do mockup", () => {
  for (const [id, nome, href] of TRES) {
    const s = SECOES_CONTA.find((x) => x.id === id);
    assert.ok(s, id);
    assert.equal(s!.rotulo, nome, id);
    assert.equal(s!.href, href, id);
    assert.equal(s!.rotuloMenu, undefined, `${id}: um nome só (sem rótulo de menu à parte)`);
    // No celular nada muda: a lista da Conta (/dashboard/conta) continua com as secções de sempre.
    assert.ok(!SECOES_MENU_CONTA.some((x) => x.id === id), `${id}: fora da lista do celular`);
  }
});

test("SEQ nomes: o título de cada tela lê o nome de secoes.ts (não o escreve à mão)", () => {
  assert.equal(TITULO_TAXAS_E_PAGAMENTOS, itemDaSecao("taxas-e-pagamentos").rotulo);
  assert.equal(TITULO_DOCUMENTOS_E_VERIFICACAO, itemDaSecao("documentos-e-verificacao").rotulo);
  assert.equal(TITULO_DADOS_FISCAIS, itemDaSecao("dados-fiscais").rotulo);
  assert.equal(HREF_TAXAS_E_PAGAMENTOS, itemDaSecao("taxas-e-pagamentos").href);
  assert.equal(HREF_DOCUMENTOS_E_VERIFICACAO, itemDaSecao("documentos-e-verificacao").href);
  assert.equal(HREF_DADOS_FISCAIS, itemDaSecao("dados-fiscais").href);
  for (const [f, id] of [
    ["lib/conta/taxas-e-pagamentos.ts", "taxas-e-pagamentos"],
    ["lib/conta/documentos-e-verificacao.ts", "documentos-e-verificacao"],
    ["lib/conta/tela-dados-fiscais.ts", "dados-fiscais"],
  ] as const) {
    const s = ler(f);
    assert.match(s, new RegExp(`export const TITULO_[A-Z_]+ = itemDaSecao\\("${id}"\\)\\.rotulo;`), f);
    assert.match(s, new RegExp(`export const HREF_[A-Z_]+ = itemDaSecao\\("${id}"\\)\\.href;`), f);
  }
});

test("SEQ nomes: o item do menu único de cada secção da Conta é o mesmo nome e o mesmo endereço de secoes.ts", () => {
  const conta = menuUnico(CONTA).itens.find((i) => i.id === "conta")!;
  for (const [id] of TRES) {
    const f = conta.filhos!.find((x) => x.href === itemDaSecao(id).href);
    assert.ok(f, id);
    assert.equal(f!.rotulo, itemDaSecao(id).rotulo, id);
  }
  const notif = conta.filhos!.find((x) => x.href === itemDaSecao("notificacoes").href)!;
  assert.equal(notif.rotulo, itemDaSecao("notificacoes").rotulo);
  // Nenhum destino destes leva um nome antigo.
  const nomes = conta.filhos!.map((f) => f.rotulo);
  for (const velho of ["Pagamentos", "Segurança e verificações", "Dados", "Meus dados"]) assert.ok(!nomes.includes(velho), velho);
});

test("SEQ nomes: as telas 10, 12 e 13 dizem à casca a secção delas (e não as antigas)", () => {
  const PAG = "app/(dashboard)/dashboard/conta";
  assert.match(ler(`${PAG}/taxas-e-pagamentos/page.tsx`), /<CascaConta ativo="taxas-e-pagamentos" cabecaDoMenu titulo=\{TITULO_TAXAS_E_PAGAMENTOS\}/);
  assert.match(ler(`${PAG}/documentos-e-verificacao/page.tsx`), /<CascaConta ativo="documentos-e-verificacao" cabecaDoMenu titulo=\{TITULO_DOCUMENTOS_E_VERIFICACAO\}/);
  assert.match(ler(`${PAG}/dados-fiscais/page.tsx`), /<CascaConta ativo="dados-fiscais" cabecaDoMenu titulo=\{TITULO_DADOS_FISCAIS\}/);
});

test("SEQ endereços: o endereço de cada tela é a secção dela; os apelidos dos endereços antigos ficam", () => {
  for (const [id, , href] of TRES) assert.equal(secaoDaRota(href), id, href);
  // Os endereços antigos continuam a abrir a secção certa.
  assert.equal(ALIAS_SECAO.excluir, "privacidade");
  assert.equal(ALIAS_SECAO.plano, "pagamentos");
  assert.equal(secaoDaRota("/dashboard/conta/plano"), "pagamentos");
  assert.equal(secaoDaRota("/dashboard/conta/excluir"), "privacidade");
  // Os três endereços das telas próprias deixam de ser apelido de uma secção antiga.
  for (const [id] of TRES) assert.equal(ALIAS_SECAO[id], undefined, id);
});

test("SEQ-1: a casca da Conta não desenha a barra lateral; a coluna fica estacionada noutro ficheiro, sem uso", () => {
  const casca = ler("components/account/casca-conta.tsx");
  assert.doesNotMatch(casca, /conta-menu-lateral|aria-label="Conta"|SECOES_MENU_CONTA|lg:grid-cols-\[15rem/);
  assert.doesNotMatch(casca, /NavLateralConta/);
  const estacionada = "components/account/nav-lateral-conta.tsx";
  assert.ok(existsSync(join(SRC, estacionada)), "a navegação lateral fica estacionada");
  assert.match(ler(estacionada), /export function NavLateralConta\(/);
  // Ninguém a desenha.
  const todos = (dir: string): string[] =>
    readdirSync(join(SRC, dir)).flatMap((n) => {
      const p = join(dir, n);
      if (statSync(join(SRC, p)).isDirectory()) return todos(p);
      return /\.tsx?$/.test(n) && !/\.test\.tsx?$/.test(n) ? [p] : [];
    });
  const usam = [...todos("app"), ...todos("components"), ...todos("lib")].filter((f) => f !== estacionada && /NavLateralConta/.test(ler(f)));
  assert.deepEqual(usam, []);
});

test("SEQ ativo: o item atual do menu sai do endereço da página, em todo o menu", () => {
  const menu = menuUnico(CONTA);
  // Cada folha e cada destino direto do menu é o atual na sua própria página.
  for (const i of [...menu.itens, menu.sair]) {
    if (i.href) assert.deepEqual(itemAtualDoMenu(menu, i.href.split(/[?#]/)[0]), { grupo: null, id: i.id }, i.href);
    for (const f of i.filhos ?? []) {
      const caminho = f.href.split(/[?#]/)[0];
      const achado = itemAtualDoMenu(menu, caminho);
      // Dois destinos com o mesmo endereço: vale o primeiro da lista (a ordem do menu).
      type Destino = { grupo: string | null; id: string; href: string };
      const todos: Destino[] = [...menu.itens, menu.sair].flatMap((x): Destino[] => (x.href ? [{ grupo: null, id: x.id, href: x.href }] : (x.filhos ?? []).map((y) => ({ grupo: x.id, id: y.id, href: y.href }))));
      const primeiro = todos.find((x) => x.href.split(/[?#]/)[0] === caminho)!;
      assert.deepEqual(achado, { grupo: primeiro.grupo, id: primeiro.id }, f.href);
    }
  }
  // As telas 10, 12 e 13: o item certo, no grupo Conta.
  for (const [id, , href] of TRES) {
    const a = itemAtualDoMenu(menu, href);
    assert.equal(a?.grupo, "conta", href);
    assert.equal(menu.itens.find((x) => x.id === "conta")!.filhos!.find((f) => f.id === a!.id)!.href, itemDaSecao(id).href);
  }
  // A barra final, o ?modo= e a âncora não mudam a resposta; uma página fora do menu não marca nada.
  assert.equal(itemAtualDoMenu(menu, "/dashboard/conta/dados-fiscais/")?.grupo, "conta");
  assert.equal(itemAtualDoMenu(menu, "/dashboard/conta/dados")?.id, undefined);
  assert.equal(itemAtualDoMenu(menu, "/dashboard/nao-existe"), null);
  assert.deepEqual(itemAtualDoMenu(menu, "/dashboard"), { grupo: null, id: "inicio" });
});

test("SEQ ativo: o painel marca o item atual (aria-current e o estilo do mockup) e abre o grupo dele", () => {
  const pecas = ler("components/menu-unico/pecas.tsx");
  // O painel recebe o endereço da página e passa-o à lista.
  assert.match(pecas, /atual\?: string \| null;/);
  assert.match(pecas, /const marcado = atual \? itemAtualDoMenu\(\{ itens, sair: null \}, atual\) : null;/);
  // Destino direto e folha: aria-current="page" e a marca do .on do mockup, a mesma da aba atual da barra de baixo.
  assert.match(pecas, /aria-current=\{marcado\?\.id === i\.id && !marcado\.grupo \? "page" : undefined\}/);
  assert.match(pecas, /aria-current=\{marcado\?\.grupo === i\.id && marcado\.id === f\.id \? "page" : undefined\}/);
  // Asserção alterada (seguimento da casca da Conta, coordenador 16/12; decisão do Gerente: o MU-7 alargado à casca): a
  // marca é o .on do mockup — #0B5136 a 800 —, lida de lib/menu-unico/casca-estilo.ts, e continua a mesma da aba atual da
  // barra de baixo. Antes: "font-semibold text-forest" escrito aqui (o tom não podia sair do botão). A mesma força: a marca
  // é uma constante não vazia, igual nas duas peças.
  assert.match(pecas, /export const MARCA_DO_ATUAL = ESTILO_CASCA\.marcaDoAtual;/);
  assert.match(ler("lib/menu-unico/casca-estilo.ts"), /marcaDoAtual: "font-botao-fim text-forest-800",/);
  assert.match(ler("lib/menu-unico/casca-estilo.ts"), /abaAtual: "font-botao-fim text-forest-800",/, "a mesma marca da aba atual da barra");
  assert.match(pecas, /t\.atual \? ESTILO_CASCA\.abaAtual : ESTILO_CASCA\.aba/);
  // Os hosts do painel dão o endereço; ao abrir, o grupo do item atual vem aberto.
  const casca = ler("components/menu-unico/menu-unico-da-casca.tsx");
  assert.match(casca, /<PainelMenuUnico [^\n]*atual=\{pathname\} \/>/);
  assert.match(casca, /onAbrir=\{\(\) => \{\s*setGrupo\(itemAtualDoMenu\(menu, pathname\)\?\.grupo \?\? grupo\);\s*setAberto\(true\);\s*\}\}/);
  // O cabeçalho das páginas públicas usa a mesma casca do menu (MenuUnicoDaCasca): a marca vale lá também.
  assert.match(ler("components/menu-unico/cabecalho-publico.tsx"), /<MenuUnicoDaCasca/);
  // O cartão do Perfil (topo do menu) vem marcado na tela do Perfil.
  assert.match(pecas, /aria-current=\{atual && ehPerfilAtual\(menu, atual\) \? "page" : undefined\}/);
});

test("SEQ ativo: na tela do Perfil, o cartão do topo do menu é o atual (e nenhuma linha)", () => {
  const menu = menuUnico(CONTA);
  assert.equal(ehPerfilAtual(menu, menu.perfil), true);
  assert.equal(ehPerfilAtual(menu, `${menu.perfil}/?x=1#a`), true);
  assert.equal(ehPerfilAtual(menu, "/dashboard/conta/dados-fiscais"), false);
  assert.equal(itemAtualDoMenu(menu, menu.perfil), null, "o Perfil não é uma linha do menu: só o cartão fica marcado");
});

// CC-2 (Pista 4, veredito de 15/12 no #4806): a trava da barra lateral era por nome (testid). Esta é por forma: a casca
// da Conta não tem ligação nenhuma para uma secção de secoes.ts, escrita ou montada, além das declaradas — o "← Conta" e
// a trilha (para /dashboard/conta, a lista) e o "← <secção>" da subtela. Nem uma <nav> além da trilha.
test("CC-2: a casca da Conta não liga para secções de secoes.ts (só o '← Conta', a trilha e o voltar da subtela)", () => {
  const casca = ler("components/account/casca-conta.tsx");
  const hrefs = [...casca.matchAll(/\bhref=(\{[^}]*\}|"[^"]*")/g)].map((m) => m[1]);
  assert.deepEqual(hrefs.sort(), ['"/dashboard/conta"', '"/dashboard/conta"', "{atual.href}"].sort(), "as ligações da casca");
  assert.match(casca, /\{subtela && <VoltarLista href=\{atual\.href\} rotulo=\{atual\.rotulo\} \/>\}/, "o atual.href só no voltar da subtela");
  const navs = [...casca.matchAll(/<nav\b[^>]*>/g)].map((m) => m[0]);
  assert.equal(navs.length, 1, `uma <nav> só, a trilha: ${navs.join(" | ")}`);
  assert.match(navs[0], /aria-label="Trilha"/);
  // Nada que monte uma lista de secções: nem as listas de secoes.ts, nem a coluna estacionada, nem um .map de ligações.
  assert.doesNotMatch(casca, /\bSECOES_(CONTA|MENU_CONTA)\b|NavLateralConta|nav-lateral-conta/);
  assert.doesNotMatch(casca, /\.map\(/);
  for (const s of SECOES_CONTA) assert.ok(!casca.includes(`"${s.href}"`), `a casca escreve a ligação de ${s.id}`);
  // O mesmo para a moldura do painel (o layout do /dashboard): nenhuma ligação escrita para uma secção da Conta.
  const layout = ler("app/(dashboard)/layout.tsx");
  for (const s of SECOES_CONTA) assert.ok(!layout.includes(`"${s.href}"`), `o layout do painel escreve a ligação de ${s.id}`);
  assert.doesNotMatch(layout, /\bSECOES_(CONTA|MENU_CONTA)\b|NavLateralConta/);
});

// CC-2b (Pista 4, remordida de 15/12, mutante MA6): a moldura geral do painel (dashboard-shell.tsx, que já recebe os
// itens da Conta) e o layout do (dashboard) não escrevem ligações para secções da Conta, nem montam listas delas. Os
// itens da Conta só passam ao ProvedorContaDaCasca (a lista da Conta no celular lê-os de lá).
test("CC-2b: dashboard-shell e layout do painel não escrevem nem montam ligações para secções da Conta", () => {
  const proibidos = /\bSECOES_(CONTA|MENU_CONTA)\b|NavLateralConta|nav-lateral-conta|itemDaSecao\(/;
  for (const f of ["components/layout/dashboard-shell.tsx", "app/(dashboard)/layout.tsx"]) {
    const src = ler(f);
    assert.doesNotMatch(src, proibidos, `${f}: lista ou ligação de secções da Conta`);
    for (const s of SECOES_CONTA) assert.ok(!src.includes(`"${s.href}"`) && !src.includes(`\`${s.href}`), `${f}: escreve a ligação de ${s.id}`);
  }
  const shell = ler("components/layout/dashboard-shell.tsx");
  const usos = [...shell.matchAll(/\bitensConta\b/g)].length;
  assert.equal(usos, 2, "itensConta: só lido de contaDaCasca e passado ao ProvedorContaDaCasca");
  assert.match(shell, /const \{ papelTopo, itensConta \} = contaDaCasca\(/);
  assert.match(shell, /<ProvedorContaDaCasca value=\{\{ itens: itensConta, onAcao: aoAcaoConta \}\}>\{children\}<\/ProvedorContaDaCasca>/);
});

// CC-2c (Pista 4, mutante MA5): a trava de código segue os componentes que a casca da Conta importa (em
// src/components, recursivamente): nenhum escreve ou monta ligações para secções da Conta.
test("CC-2c: os componentes que a casca da Conta importa não escrevem nem montam ligações para secções da Conta", () => {
  const proibidos = /\bSECOES_(CONTA|MENU_CONTA)\b|NavLateralConta|itemDaSecao\(/;
  const vistos = new Set<string>();
  const fila = ["components/account/casca-conta.tsx"];
  while (fila.length) {
    const f = fila.shift()!;
    if (vistos.has(f)) continue;
    vistos.add(f);
    const src = ler(f);
    for (const m of src.matchAll(/^import [^;]*? from "(?:@\/|\.\/|\.\.\/)([^"]+)";/gm)) {
      const alvo = m[0].includes('"@/') ? m[1] : join(f, "..", m[1]);
      if (!alvo.startsWith("components/")) continue;
      const comExt = [".tsx", ".ts"].map((e) => alvo + e).find((x) => existsSync(join(SRC, x)));
      if (comExt) fila.push(comExt);
    }
    if (f === "components/account/casca-conta.tsx") continue; // a própria casca: trava do CC-2 acima (usa itemDaSecao para o título)
    assert.doesNotMatch(src, proibidos, `${f} (importado pela casca): lista ou ligação de secções da Conta`);
    for (const s of SECOES_CONTA) assert.ok(!src.includes(`"${s.href}"`) && !src.includes(`\`${s.href}`), `${f} (importado pela casca): escreve a ligação de ${s.id}`);
  }
  assert.ok(vistos.size >= 4, `a casca e os seus componentes: ${[...vistos].join(", ")}`);
});
