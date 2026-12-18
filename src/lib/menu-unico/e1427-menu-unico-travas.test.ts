/*
  E1427 — as travas do menu único (ordem do Gerente, 11/12, com a aprovação do Daniel; desenho v3.1 do coordenador):
  1. UMA lista para o celular e o computador: o mesmo painel, a mesma função, nenhum menu à parte no computador;
  2. nenhum destino em dois sítios do menu (em todas as pessoas do ensaio e em todas as combinações de papéis);
  3. nenhum item para os serviços escondidos do E1368 nem para o plano gestor do E1375;
  4. as capturas de referência existem (390 e 1280), para a fidelidade de 0,5% (t2472);
  e o que o desenho fixa: a forma da faixa (sino · nome · foto · ≡ à direita), o painel pela direita, sem "Ver como",
  a Conta dentro do menu e fora da barra, 5 abas de trabalho por papel, o visitante sem barra, a equipe só com a porta,
  os nomes da fonte única (abas e Conta) e cada destino com página de verdade. Rota do protótipo: 404 em produção.
  Roda: node --test src/lib/menu-unico/e1427-menu-unico-travas.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { ENTRAR_VISITANTE, FAIXA, FORA_DO_MENU, HREF_VISAO_GERAL, MENU_VISITANTE, VERSAO_DA_VIVA, destinosDoMenu, ehExterno, menuUnico, tituloDaFaixa, type ContaDoMenu } from "./menu-unico.ts";
import { ABAS_MORADOR, ABAS_PARCEIRO, ABAS_PROPRIETARIO } from "../../config/abas-painel.ts";
import { portaParaServicoEscondido } from "../parceiros/portas-servicos.ts";
import { PASTA_CAPTURAS, PESSOAS, capturasDoPrototipo } from "../prototipos/menu-unico/fixtures.ts";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";
import { violacoesEstilo } from "../estilo/regras-estilo.ts";
import { emProducaoVercel } from "../test-guard.ts";

const RAIZ = new URL("../../../", import.meta.url).pathname;
const ler = (p: string) => readFileSync(join(RAIZ, p), "utf8");
const CASCA = "src/components/menu-unico/casca-menu-unico.tsx";
/** E1427 (construção): as peças (faixa, painel, barra) que o protótipo e a casca real partilham. */
const PECAS = "src/components/menu-unico/pecas.tsx";
const REAL = "src/components/menu-unico/menu-unico-da-casca.tsx";
const PUBLICO = "src/components/menu-unico/cabecalho-publico.tsx";
const PAINEL_CASCA = "src/components/layout/dashboard-shell.tsx";
const BARRA_REAL = "src/components/layout/mobile-tab-bar.tsx";
const PAGINA = "src/app/laboratorio/prototipos/menu-unico/[pessoa]/page.tsx";

/** Todas as combinações de papéis (com e sem estadia, com e sem carteira e indicações). */
function contas(): ContaDoMenu[] {
  const lista: ContaDoMenu[] = [];
  for (let m = 0; m < 64; m++) {
    const b = (k: number) => !!(m & (1 << k));
    lista.push({ morador: true, proprietario: b(0), avaliador: b(1), equipe: b(2), estadiaAtiva: b(3), imoveisAtivos: b(4) ? 5 : 0, indicacoes: b(5) });
  }
  return lista;
}

// Asserção alterada (E1427, construção): as peças saíram da casca do protótipo para pecas.tsx, que o protótipo e a casca
// real usam; a trava passa a ler as peças e a conferir que o protótipo e a casca real montam as mesmas.
test("1. uma lista só: o celular e o computador abrem o MESMO painel, da mesma função", () => {
  const pecas = fonteSemComentarios(ler(PECAS));
  assert.equal(pecas.match(/data-testid="mu-painel"/g)?.length, 1, "um painel só");
  assert.equal(pecas.match(/data-testid="mu-abrir-menu"/g)?.length, 1, "um ≡ só");
  // O painel não se esconde nem muda de lado por largura (sem lg:hidden / lg:block / lg:left / lg:static no painel).
  const painel = pecas.slice(pecas.indexOf('id="mu-painel"'), pecas.indexOf('data-testid="mu-painel"'));
  assert.doesNotMatch(painel, /\b(?:lg|md|xl):(?:hidden|block|flex|static|relative|left-|inset-x)/);
  assert.match(painel, /fixed inset-y-0 right-0/, "entra pela direita");
  // Nenhuma coluna fixa no computador: nada de <aside> nem de barra lateral nas peças, no protótipo e na casca real.
  for (const f of [PECAS, CASCA, REAL, PUBLICO]) assert.doesNotMatch(fonteSemComentarios(ler(f)), /<aside\b|barra-lateral|lg:grid-cols-\[/, f);
  // O protótipo e a casca real montam as MESMAS peças.
  for (const f of [CASCA, REAL]) {
    const fonte = fonteSemComentarios(ler(f));
    assert.match(fonte, /<FaixaMenuUnico\b/, f);
    assert.match(fonte, /<PainelMenuUnico\b/, f);
  }
  // A página do protótipo e a casca real montam o menu da função real, uma vez.
  assert.equal(fonteSemComentarios(ler(PAGINA)).match(/menuUnico\(/g)?.length, 1);
  assert.equal(fonteSemComentarios(ler(REAL)).match(/menuUnico\(/g)?.length, 1);
});

test("construção: um menu só nas telas com sessão — painel (fora do /admin) e páginas públicas (a busca incluída)", () => {
  const casca = fonteSemComentarios(ler(PAINEL_CASCA));
  assert.equal(casca.match(/<MenuUnicoDaCasca\b/g)?.length, 1, "o painel monta o menu único uma vez");
  // O menu antigo da Conta (avatar que abria a Conta) e o topo de abas do computador saíram da casca.
  assert.doesNotMatch(casca, /<MenuConta\b|<TopoPainel\b|<Sino\b|contaCelular/);
  // A faixa só não aparece no /admin (papelTopo nulo): lá fica o cabeçalho da equipe.
  assert.match(casca, /const menuUnico = papelTopo \? \(/);
  assert.match(casca, /\{menuUnico \?\? <AppHeader /);
  // Páginas públicas: com sessão, a mesma faixa (Navbar e cabeçalho curto só sem sessão).
  const publico = fonteSemComentarios(ler(PUBLICO));
  assert.match(publico, /if \(!logado\) \{/);
  assert.equal(publico.match(/<MenuUnicoDaCasca\b/g)?.length, 1);
  const layout = fonteSemComentarios(ler("src/app/(public)/layout.tsx"));
  assert.match(layout, /<CabecalhoPublico\b/);
  assert.doesNotMatch(layout, /<Navbar\b|<AppHeader\b/);
  // A busca não tem layout próprio que fuja do (public).
  assert.ok(existsSync(join(RAIZ, "src/app/(public)/buscar")));
});

// Asserção alterada (E1461, Daniel 12/12 — mais recente): o visitante do site segue com Chat e Entrar (abasDaBarraWeb
// com logado=false). Com sessão, nunca a aba Conta.
test("construção: a barra de baixo só com os botões de trabalho — sem aba Conta nem aba Menu (com sessão, no site e no app)", () => {
  const barra = fonteSemComentarios(ler(BARRA_REAL));
  assert.match(barra, /<BarraMenuUnico\b/);
  assert.doesNotMatch(barra, /abaDaConta|"Conta"|"Menu"/);
  assert.match(barra, /user \? tabs : abasDaBarraWeb\(papel, \{ comContrato: contrato \}, false\)/);
  assert.deepEqual(ABAS_MORADOR.map((a) => a.rotulo), ["Início", "Buscar", "Pedidos", "Mensagens", "Estadia"]);
});

// Asserção alterada (E1427 atualizado, Gerente 12/12, mockups sobre os prints do Furnished Finder): os dois grupos de
// ferramentas abrem com "Visão geral", e o Início é uma página só (abre o do papel ativo). Esse é o único destino que o
// mockup repete; o resto continua num sítio só.
// Asserção alterada (E1427 produção, Gerente 12/12: "nenhum destino duplicado"): sai a excepção das duas Visões gerais,
// que agora levam cada uma ao Início do seu papel (DESTINOS_DO_MAPA); a régua fica mais forte (nenhuma excepção).
test("2. nenhum destino em dois sítios do menu (todas as combinações de papéis)", () => {
  for (const c of contas()) {
    const d = destinosDoMenu(menuUnico(c));
    // ASSERÇÃO ALTERADA (E1487, v3.1 de 14/12): as Visões gerais com ?modo= saíram; o Início único leva ao endereço do
    // Início, sem papel, uma vez só. Antes: "nenhuma Visão geral sem papel" (!d.includes(HREF_VISAO_GERAL)).
    assert.equal(d.filter((h) => h === HREF_VISAO_GERAL).length, 1, "o Início único");
    assert.ok(!d.some((h) => /[?&]modo=/.test(h)), "nenhum destino com ?modo=");
    const repetidos = d.filter((h, i) => d.indexOf(h) !== i);
    assert.deepEqual(repetidos, [], JSON.stringify(c));
  }
  const v = MENU_VISITANTE.map((i) => i.href);
  assert.equal(new Set(v).size, v.length, "visitante");
  assert.ok(!v.includes(ENTRAR_VISITANTE.href), "Entrar é o botão de baixo, não um item");
});

test("3. nada do E1368 (serviços de parceiros escondidos) nem do E1375 (plano gestor)", () => {
  const todos = [...contas().flatMap((c) => destinosDoMenu(menuUnico(c))), ...MENU_VISITANTE.map((i) => i.href!)];
  for (const h of todos) {
    assert.equal(portaParaServicoEscondido(h, false), false, `E1368: ${h}`);
    for (const re of FORA_DO_MENU) assert.doesNotMatch(h, re, h);
  }
  assert.ok(!todos.includes("/dashboard/servicos"));
  const fonte = fonteSemComentarios(ler("src/lib/menu-unico/menu-unico.ts")).replace(/export const FORA_DO_MENU[^\n]*\n/, "");
  assert.doesNotMatch(fonte, /plano-gestor|\/precos|assinatura|\/parceiros\/(?!avaliadores)/);
});

test("4. as capturas de referência existem: 5 pessoas × fechado/aberto × 390/1280 (com o texto visível)", () => {
  const esperadas = capturasDoPrototipo();
  assert.equal(esperadas.length, 20);
  assert.deepEqual([...new Set(esperadas.map((c) => c.largura))], [390, 1280]);
  const faltam = esperadas.flatMap((c) => [c.arquivo, c.arquivo.replace(/\.png$/, ".txt")]).filter((n) => !existsSync(join(RAIZ, PASTA_CAPTURAS, n)));
  assert.deepEqual(faltam, []);
});

test("forma do v3.1: faixa sino · nome · foto · ≡ (≡ no fim, à direita); a foto vai ao Perfil e não abre o menu; X no topo do painel", () => {
  // Asserção alterada (E1427, construção): a faixa mora nas peças (pecas.tsx); a foto é um destino (link na casca real,
  // botão no protótipo) para o Perfil — nunca o ≡.
  const pecas = fonteSemComentarios(ler(PECAS));
  const faixa = pecas.slice(pecas.indexOf('data-testid="mu-faixa"'), pecas.indexOf("</header>"));
  // Asserção alterada (§45/§46 (b), 18/12): o nome saiu da faixa (o logótipo oficial está à esquerda em todas as telas,
  // como no mockup aprovado). Mesma força: a ordem exata das peças que ficam, e o nome ausente.
  const pos = ["mu-logo", "mu-sino", "mu-foto", "mu-abrir-menu"].map((id) => Math.max(faixa.indexOf(`data-testid="${id}"`), faixa.indexOf(`testId="${id}"`)));
  assert.ok(pos.every((p) => p > 0), pos.join());
  assert.deepEqual([...pos].sort((a, b) => a - b), pos, "ordem: logótipo, sino, foto, ≡");
  assert.ok(!faixa.includes('data-testid="mu-titulo"'), "sem o nome na faixa");
  const foto = faixa.slice(faixa.lastIndexOf("<Destino", pos[2]), pos[2]);
  assert.match(foto, /tela=\{\{ rotulo: "Perfil", href: perfil \}\}/);
  assert.doesNotMatch(foto, /onAbrir|setAberto/);
  assert.match(pecas, /aria-label="Fechar o menu"/);
  assert.match(pecas, /"sticky top-0 z-30 flex h-11 items-center/, "faixa de 44 px no celular");
  // O sino da casca real é o dos avisos, com o desenho da faixa; a foto da faixa é o Perfil (FAIXA.foto).
  const real = fonteSemComentarios(ler(REAL));
  assert.match(real, /sino=\{<SinoAvisos px="faixa" naFaixa \/>\}/);
  assert.match(real, /perfil=\{FAIXA\.foto\}/);
  // Sem "Ver como": nada de troca de modo no menu.
  assert.doesNotMatch(pecas + fonteSemComentarios(ler(CASCA)) + real + fonteSemComentarios(ler("src/lib/menu-unico/menu-unico.ts")), /Ver como|modo-morador|modo-proprietario/);
});

// Asserção alterada (E1427 atualizado, Gerente 12/12): a Conta do mockup abre por dentro com quatro folhas, na ordem do
// mockup (pagamentos, notificações, verificação, dados), cada uma com o nome da página que abre (fonte única,
// src/lib/conta/secoes.ts; E85, t542: um destino, um nome); os nomes do mockup ficam em "Dúvidas" do PR. O resto da Conta (Privacidade, Avaliações, Como você usa a Viva)
// abre em "Configurações" (/dashboard/conta, a página da Conta). Antes: as 8 seções da Conta dentro do grupo.
test("a Conta mora no menu e fica fora da barra; 5 abas por papel; visitante sem barra de sessão", () => {
  for (const c of contas()) {
    const m = menuUnico(c);
    const conta = m.itens.find((i) => i.id === "conta")!;
    // Asserção alterada (E1427 produção, Gerente 12/12: o Daniel aprovou os mockups): os nomes da Conta são os do mockup
    // e os destinos os do mapa (telas 10 a 13; e1427-producao-ligacoes); Configurações é a tela 17, não a página da Conta.
    // Asserção alterada (Gerente, respostas de 12/12 às dúvidas 7–11): na ordem do mockup, com o nome da página que abre.
    // ASSERÇÃO ALTERADA (E1487, v3.1 de 14/12: "depois Conta e Ajuda; Sair por fim"): as Configurações (tela 17) entram
    // na Conta, no fim; antes eram um item solto depois da Conta.
    assert.deepEqual(conta.filhos!.map((f) => [f.rotulo, f.href]), [
      ["Taxas e pagamentos", "/dashboard/conta/taxas-e-pagamentos"], // asserção alterada (menu, tela 10): a página própria
      ["Notificações", "/dashboard/notificacoes"],
      ["Documentos", "/dashboard/conta/documentos-e-verificacao"], // asserção alterada (menu, tela 12): a página própria; asserção alterada (§34, PR de textos, 17/12): "Documentos e verificação" passa a "Documentos"
      ["Dados fiscais", "/dashboard/conta/dados-fiscais"], // asserção alterada (menu, tela 13): a página própria
      ["Configurações", "/dashboard/configuracoes"],
    ]);
    // ASSERÇÃO ALTERADA (E1487): sem "Ver como" e só os grupos dos papéis da conta. Saíram "Ferramentas do morador" e
    // "Ferramentas do proprietário"; todo o mundo tem Minha moradia e Mensagens e Ferramentas; o dono, os seus dois grupos.
    assert.ok(m.itens.some((i) => i.id === "moradia") && m.itens.some((i) => i.id === "mensagens-ferramentas"), JSON.stringify(c));
    assert.equal(m.itens.some((i) => i.id === "imoveis"), c.proprietario, JSON.stringify(c));
    assert.ok(!m.itens.some((i) => i.id === "ferramentas-morador" || i.id === "ferramentas-proprietario"), JSON.stringify(c));
  }
  for (const abas of [ABAS_MORADOR, ABAS_PROPRIETARIO, ABAS_PARCEIRO]) {
    assert.equal(abas.length, 5);
    assert.ok(!abas.some((a) => /conta/i.test(a.id) || a.href.startsWith("/dashboard/conta")));
  }
  const pagina = fonteSemComentarios(ler(PAGINA));
  assert.match(pagina, /pessoa=\{p\.conta \?/, "sem conta, a casca não recebe pessoa (sem barra)");
  assert.match(fonteSemComentarios(ler(CASCA)), /const barra = papel \? ABAS_POR_PAPEL\[papel\] : \[\];/);
});

// ASSERÇÃO ALTERADA (E1487, v3.1 do coordenador, 14/12, "Definindo o destino dos itens do menu"): a lista de 12/12
// (Pedidos de moradia, Ferramentas do morador, Ferramentas do proprietário, Editar anúncio, Meus imóveis, Imóveis
// favoritos, Buscas salvas, Conta, Anuncie, Fale, Avalie, Configurações; cartão "Ver perfil" em /perfil-publico) dá lugar
// à v3.1: Início único, os grupos lidos de menu-por-papel.ts, Conta e Ajuda, Sair por fim; o cartão no Perfil (o mesmo
// destino da foto). Os destinos são os mesmos do mapa; mudam os grupos onde moram.
test("E1487 (v3.1): a lista na ordem, com a marca de saída onde o mockup a tem, e a versão no fim", () => {
  const paulo = menuUnico({ morador: true, proprietario: true, avaliador: false, equipe: false, estadiaAtiva: true, imoveisAtivos: 3, indicacoes: false });
  const marca = (i: { rotulo: string; saida?: boolean }) => `${i.rotulo}${i.saida ? " ↗" : ""}`;
  assert.deepEqual(paulo.itens.map(marca), ["Início", "Minha moradia", "Meus imóveis", "Contratos e dinheiro", "Mensagens e Ferramentas", "Conta", "Ajuda"]);
  const grupo = (id: string) => paulo.itens.find((i) => i.id === id)!.filhos!.map(marca);
  // Asserção alterada (nota C do coordenador, 17/12, PROPOSTA DE TEXTO): "As minhas verificações" passa a "Minhas verificações".
  assert.deepEqual(grupo("moradia"), ["Meus pedidos", "A minha estadia", "Chamados", "Selos do perfil", "Imóveis favoritos", "Buscas salvas"]); // asserção alterada (§34, PR de textos, 17/12): "Minhas verificações" passa a "Selos do perfil"
  // ASSERÇÃO ALTERADA (E1488, coordenador 14/12: a 2.ª aba do dono chama-se "Anúncios"; "Meus imóveis" só no grupo do menu): o sub-item lê "Anúncios"; o grupo segue "Meus imóveis".
  assert.deepEqual(grupo("imoveis"), ["Pedidos de moradia ↗", "Anúncios", "Editar anúncio", "Anuncie o seu imóvel ↗"]);
  assert.deepEqual(grupo("dinheiro"), ["Contratos e blocos ↗", "Ganhos", "Recibos e documentos ↗"]);
  assert.deepEqual(grupo("mensagens-ferramentas"), ["Mensagens", "Todas as ferramentas", "Simulador do imóvel", "Análise da carteira", "Agenda e calendário"]);
  // Asserção alterada (menu, telas 10, 12 e 13): as folhas abrem as páginas próprias Taxas e pagamentos, Documentos e verificação e Dados fiscais, e levam o nome delas.
  assert.deepEqual(grupo("conta"), ["Taxas e pagamentos ↗", "Notificações ↗", "Documentos", "Dados fiscais", "Configurações"]); // asserção alterada (§34, PR de textos, 17/12): "Documentos e verificação" passa a "Documentos"
  assert.deepEqual(grupo("ajuda"), ["Fale com a Viva ↗", "Avalie o aplicativo ↗"]);
  assert.equal(paulo.sair.rotulo, "Sair");
  assert.equal(paulo.perfil, "/dashboard/conta/perfil");
  // A versão é a do site.
  assert.equal(paulo.versao, VERSAO_DA_VIVA);
  assert.equal(JSON.parse(ler("package.json")).version, VERSAO_DA_VIVA, "a versão do menu anda com a do package.json");
  // Asserção alterada (E1427 produção, Gerente 12/12): Editar anúncio aparece a todo proprietário e leva à tela 6
  // (escolher a casa); antes só com um anúncio, direto ao editor dele. Meus imóveis só para o dono.
  // E1487: dentro de Meus imóveis.
  assert.equal(paulo.itens.find((i) => i.id === "imoveis")!.filhos!.find((f) => f.id === "editar-anuncio")!.href, "/dashboard/imoveis/editar");
  const morador = menuUnico({ morador: true, proprietario: false, avaliador: false, equipe: false, estadiaAtiva: false, imoveisAtivos: 0, indicacoes: false });
  assert.ok(!morador.itens.some((i) => i.id === "imoveis" || i.id === "dinheiro"));
  // Asserção alterada (SM-4, coordenador 15/12): quem ainda não anunciou já não tem "Anuncie o seu imóvel" solto na lista;
  // anuncia pelo convite do seletor ("Anunciar meu imóvel"), a única entrada. O item fica estacionado (ANUNCIE_ESTACIONADO).
  assert.deepEqual(morador.itens.map(marca), ["Início", "Minha moradia", "Mensagens e Ferramentas", "Conta", "Ajuda"]);
  // Sem estadia, sem Chamados (como antes, com as Solicitações).
  assert.ok(!morador.itens.find((i) => i.id === "moradia")!.filhos!.some((f) => f.id === "chamados"));
  // Sem item Novidades em nenhuma conta (não está no desenho aprovado).
  for (const c of contas()) assert.ok(!JSON.stringify(menuUnico(c)).match(/Novidades/i));
  assert.ok(!MENU_VISITANTE.some((i) => /Novidades/i.test(i.rotulo)));
});

test("a equipe vê só a porta \"Área da equipe\" (/admin); nada da barra do admin entra no menu", () => {
  const com = destinosDoMenu(menuUnico({ ...PESSOAS.equipe.conta! }));
  assert.deepEqual(com.filter((h) => h.startsWith("/admin")), ["/admin"]);
  for (const c of contas().filter((x) => !x.equipe)) assert.ok(!destinosDoMenu(menuUnico(c)).some((h) => h.startsWith("/admin")));
});

// Asserção alterada (E1427 atualizado, Gerente 12/12): os nomes passam a ser os do mockup (que repõe, só no menu, nomes
// que o E1421 tinha aposentado, como "Contratos e blocos"). Fica a régua de que cada destino tem página de verdade.
// Asserção alterada (E1427 produção, Gerente 12/12): "Avalie o aplicativo" abre a tela 16, que leva à loja; o menu deixa
// de ter endereço de fora (lista vazia, antes só a loja). O Sair também é destino (a tela 18) e entra na conta.
test("cada destino do menu tem página (nenhum endereço de fora)", () => {
  const m = menuUnico({ morador: true, proprietario: true, avaliador: true, equipe: true, estadiaAtiva: true, imoveisAtivos: 9, indicacoes: true });
  const paginas = new Set<string>();
  const varrer = (d: string) => {
    for (const n of readdirSync(join(RAIZ, d))) {
      const p = `${d}/${n}`;
      if (statSync(join(RAIZ, p)).isDirectory()) varrer(p);
      else if (n === "page.tsx") paginas.add("/" + d.replace(/^src\/app\/?/, "").split("/").filter((s) => !/^\(.*\)$/.test(s)).join("/"));
    }
  };
  varrer("src/app");
  const todos = [...destinosDoMenu(m), m.sair.href!, ...MENU_VISITANTE.map((i) => i.href!), m.perfil, FAIXA.sino, ENTRAR_VISITANTE.href];
  assert.deepEqual(todos.filter(ehExterno), []);
  for (const h of todos.filter((x) => !ehExterno(x))) {
    const c = h.split(/[?#]/)[0];
    const existe = paginas.has(c) || [...paginas].some((p) => p.includes("[") && new RegExp(`^${p.replace(/\[[^\]]+\]/g, "[^/]+")}$`).test(c));
    assert.ok(existe, `sem página: ${h}`);
  }
  // A loja é a mesma da faixa "Abrir no app".
  assert.ok(ler("src/components/app/links-do-app.tsx").includes("play.google.com/store/apps/details?id=br.com.vivanomads.app"));
});

test("a rota do protótipo dá 404 em produção e não é indexada; as réguas da casa valem na casca", () => {
  const s = ler(PAGINA);
  assert.match(s.slice(s.indexOf("export default async function")).slice(0, 400), /if \(emProducaoVercel\(\)\) notFound\(\);/);
  assert.match(s, /robots: \{ index: false, follow: false \}/);
  const antes = process.env.VERCEL_ENV;
  try {
    process.env.VERCEL_ENV = "production";
    assert.equal(emProducaoVercel(), true);
  } finally {
    if (antes === undefined) delete process.env.VERCEL_ENV;
    else process.env.VERCEL_ENV = antes;
  }
  const achados: string[] = [];
  for (const f of [CASCA, PAGINA, PECAS, REAL, PUBLICO]) {
    const fonte = fonteSemComentarios(ler(f));
    if (/\bstyle=\{/.test(fonte)) achados.push(`${f}: style inline`);
    for (const m of fonte.matchAll(/#[0-9a-fA-F]{3,8}\b|\brgba?\(/g)) achados.push(`${f}: cor à mão ${m[0]}`);
    for (const v of violacoesEstilo(fonte)) achados.push(`${f}:${v.linha} ${v.tipo} ${v.classe}`);
  }
  assert.deepEqual(achados, []);
});

test("construção: no app a barra de baixo é a grelha do menu único (o CSS do app não a empilha)", () => {
  const css = ler("src/app/globals.css");
  assert.match(css, /html\[data-app\] \.vn-tabbar \{\s*display: grid !important;\s*\}/);
  assert.doesNotMatch(css, /html\[data-app\] \.vn-tabbar \{\s*display: block/);
});

test("faixa: o painel do parceiro tem o nome da aba acesa (Início ao abrir, como no mockup do avaliador), nunca 'Viva Nomads'", () => {
  assert.equal(tituloDaFaixa("/dashboard/parceiro", "Viva Nomads", null), "Início");
  assert.equal(tituloDaFaixa("/dashboard/parceiro", "Viva Nomads", "inicio"), "Início");
  assert.equal(tituloDaFaixa("/dashboard/parceiro", "Viva Nomads", "pedidos"), "Pedidos");
  assert.equal(tituloDaFaixa("/dashboard/parceiro/", "Viva Nomads", "ganhos"), "Ganhos");
  assert.equal(tituloDaFaixa("/dashboard", "Viva Nomads"), "Início");
  assert.equal(tituloDaFaixa("/dashboard/imoveis", "Anúncios"), "Anúncios");
});
