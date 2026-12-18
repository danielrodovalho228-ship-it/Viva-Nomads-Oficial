/*
  E1427, produção (Gerente, 12/12/2026: "o Daniel aprovou todos os mockups do menu e das telas seguintes e mandou
  produzir"). As ligações do menu único: cada item cai no destino que o mapa de docs/mockups/menu-destinos-celular.html
  (ramo `mockups`) nomeia — telas 1 a 18. Nenhum item sem destino, nenhum destino duplicado, os itens da Conta só dentro
  da Conta e as ferramentas só dentro dos grupos delas. Onde a tela do mapa ainda não existe em produção (6, 10, 12 e 13),
  o item aponta para a rota do mapa e a lacuna fica escrita em LACUNAS_DO_MAPA (e relatada ao Gerente); até a tela
  chegar, a rota mostra a página que hoje faz esse papel, sem página inventada.
  Roda: node --test src/lib/menu-unico/e1427-producao-ligacoes.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { ANUNCIE_ESTACIONADO, DESTINOS_DO_MAPA, LACUNAS_DO_MAPA, destinosDoMenu, menuUnico, modoDaVisaoGeral, type ContaDoMenu, type ItemMenuUnico } from "./menu-unico.ts";
import { HREF_TAXAS_E_PAGAMENTOS, TITULO_TAXAS_E_PAGAMENTOS } from "../conta/taxas-e-pagamentos.ts";
import { HREF_DOCUMENTOS_E_VERIFICACAO, TITULO_DOCUMENTOS_E_VERIFICACAO } from "../conta/documentos-e-verificacao.ts";
import { ALIAS_SECAO, itemDaSecao, secaoDaRota } from "../conta/secoes.ts";
import { HREF_DADOS_FISCAIS, TITULO_DADOS_FISCAIS } from "../conta/tela-dados-fiscais.ts";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";

const RAIZ = new URL("../../../", import.meta.url).pathname;
const ler = (p: string) => readFileSync(join(RAIZ, p), "utf8");

function contas(): ContaDoMenu[] {
  const lista: ContaDoMenu[] = [];
  for (let m = 0; m < 64; m++) {
    const b = (k: number) => !!(m & (1 << k));
    lista.push({ morador: true, proprietario: b(0), avaliador: b(1), equipe: b(2), estadiaAtiva: b(3), imoveisAtivos: b(4) ? 5 : 0, indicacoes: b(5) });
  }
  return lista;
}
const PAULO: ContaDoMenu = { morador: true, proprietario: true, avaliador: false, equipe: false, estadiaAtiva: true, imoveisAtivos: 3, indicacoes: false };

// ASSERÇÃO ALTERADA (E1487, v3.1 do coordenador, 14/12): o cartão "Ver perfil" (tela 1) leva ao Perfil, o mesmo destino
// da foto (antes /dashboard/conta/perfil-publico); as duas Visões gerais com ?modo= saíram e no topo fica o Início único
// (/dashboard); o grupo "Mensagens e Ferramentas" abre pelas Mensagens. Os itens passam a morar nos grupos da v3.1.
test("o mapa do ficheiro de destinos: cada item do mockup no destino que o mapa nomeia (telas 1 a 18)", () => {
  assert.deepEqual(DESTINOS_DO_MAPA, {
    verPerfil: "/dashboard/conta/perfil", // 1 (E1487: um perfil só)
    inicio: "/dashboard", // E1487: o Início único
    pedidosMoradia: "/dashboard/pedidos-cidade", // 2 e 3
    mensagens: "/dashboard/mensagens", // E1487
    meusPedidos: "/dashboard/pedidos", // 4
    minhaEstadia: "/dashboard/locacoes", // o conjunto da Estadia
    chamados: "/dashboard/solicitacoes", // o conjunto dos Chamados
    verificacoes: "/dashboard/verificacoes", // 5 — asserção alterada (menu, tela 5): a tela própria (antes, o fluxo da verificação)
    editarAnuncio: "/dashboard/imoveis/editar", // 6
    meusImoveis: "/dashboard/imoveis", // 7
    favoritos: "/dashboard/favoritos", // 8
    buscas: "/dashboard/buscas", // 9
    taxasEPagamentos: "/dashboard/conta/taxas-e-pagamentos", // 10
    notificacoes: "/dashboard/notificacoes", // 11
    documentosEVerificacao: "/dashboard/conta/documentos-e-verificacao", // 12
    dadosFiscais: "/dashboard/conta/dados-fiscais", // 13 (a página própria, menu tela 13)
    // ASSERÇÃO ALTERADA (#4691, menu tela 14, mockup menu-destinos-celular.html aprovado pelo Daniel): a entrada do Anuncie.
    anunciar: "/dashboard/anunciar", // 14
    fale: "/dashboard/fale-com-a-viva", // 15
    avalie: "/dashboard/avalie-o-aplicativo", // 16
    configuracoes: "/dashboard/configuracoes", // 17
    sair: "/dashboard/sair", // 18
  });
  const m = menuUnico(PAULO);
  const d = DESTINOS_DO_MAPA;
  const href = (id: string) => m.itens.find((i) => i.id === id)!.href;
  const filho = (g: string, id: string) => m.itens.find((i) => i.id === g)!.filhos!.find((f) => f.id === id)!.href;
  assert.equal(m.perfil, d.verPerfil);
  assert.equal(href("inicio"), d.inicio);
  assert.equal(filho("imoveis", "pedidos-moradia"), d.pedidosMoradia);
  assert.equal(filho("moradia", "meus-pedidos"), d.meusPedidos);
  assert.equal(filho("moradia", "minha-estadia"), d.minhaEstadia);
  assert.equal(filho("moradia", "chamados"), d.chamados);
  assert.equal(filho("moradia", "verificacoes"), d.verificacoes);
  assert.equal(filho("moradia", "favoritos"), d.favoritos);
  assert.equal(filho("moradia", "buscas"), d.buscas);
  assert.equal(filho("mensagens-ferramentas", "mensagens"), d.mensagens);
  assert.equal(filho("mensagens-ferramentas", "todas-as-ferramentas"), "/dashboard/ferramentas");
  assert.equal(filho("imoveis", "editar-anuncio"), d.editarAnuncio);
  assert.equal(filho("imoveis", "anuncios"), d.meusImoveis);
  assert.equal(filho("imoveis", "anunciar"), d.anunciar);
  // Asserção alterada (Gerente, respostas de 12/12 às dúvidas 7–11): as quatro folhas na ordem do mockup, cada uma com o
  // nome da página que abre (antes, os nomes do mockup). Os destinos seguem os do mapa. E1487: Configurações (tela 17)
  // fecha a Conta.
  assert.deepEqual(m.itens.find((i) => i.id === "conta")!.filhos!.map((f) => [f.rotulo, f.href, !!f.saida]), [
    ["Taxas e pagamentos", d.taxasEPagamentos, true], // asserção alterada (menu, tela 10): a página própria
    ["Notificações", d.notificacoes, true],
    ["Documentos", d.documentosEVerificacao, false], // asserção alterada (menu, tela 12): a página própria; asserção alterada (§34, PR de textos, 17/12): "Documentos e verificação" passa a "Documentos"
    ["Dados fiscais", d.dadosFiscais, false], // asserção alterada (menu, tela 13): a página própria
    ["Configurações", d.configuracoes, false],
  ]);
  // E1487: Fale com a Viva e Avalie o aplicativo (telas 15 e 16) moram na Ajuda.
  assert.equal(filho("ajuda", "fale"), d.fale);
  assert.equal(filho("ajuda", "avaliar"), d.avalie);
  // Asserção alterada (SM-4, coordenador 15/12): quem ainda não anunciou já não tem a tela 14 solta na lista (anuncia pelo
  // convite do seletor); o item fica estacionado, com o mesmo destino.
  assert.equal(menuUnico({ ...PAULO, proprietario: false }).itens.find((i) => i.id === "anunciar"), undefined);
  assert.equal(ANUNCIE_ESTACIONADO.href, d.anunciar);
  assert.equal(m.sair.href, d.sair, "Sair leva à confirmação (tela 18), não sai logo");
  assert.ok(!("acao" in m.sair), "o Sair é destino, não acção");
});

test("nenhum item sem destino e nenhum destino duplicado, em todas as combinações de papéis", () => {
  for (const c of contas()) {
    const m = menuUnico(c);
    for (const i of [...m.itens, m.sair]) {
      assert.ok(i.href || i.filhos?.length, `item sem destino: ${i.id}`);
      for (const f of i.filhos ?? []) assert.ok(f.href, `folha sem destino: ${i.id}/${f.id}`);
    }
    const todos = [...destinosDoMenu(m), m.sair.href!, m.perfil];
    const repetidos = todos.filter((h, k) => todos.indexOf(h) !== k);
    assert.deepEqual(repetidos, [], JSON.stringify(c));
  }
});

test("os itens da Conta só dentro da Conta; as ferramentas só dentro dos grupos delas", () => {
  for (const c of contas()) {
    const m = menuUnico(c);
    const soltos = (m.itens as ItemMenuUnico[]).filter((i) => !i.filhos).map((i) => i.href);
    // ASSERÇÃO ALTERADA (E1487): os grupos da v3.1 (antes: conta, ferramentas-morador, ferramentas-proprietario).
    for (const g of ["conta", "ajuda", "moradia", "imoveis", "dinheiro", "mensagens-ferramentas", "avaliador"]) {
      const grupo = m.itens.find((i) => i.id === g);
      if (!grupo) continue;
      for (const f of grupo.filhos!) {
        assert.ok(!soltos.includes(f.href), `${f.rotulo} (${g}) também solto no menu`);
        const noutro = m.itens.filter((i) => i.id !== g && i.filhos?.some((x) => x.href === f.href));
        assert.deepEqual(noutro.map((i) => i.id), [], `${f.rotulo} (${g}) noutro grupo`);
      }
    }
  }
});

// ASSERÇÃO ALTERADA (E1487, v3.1 de 14/12: "sai a troca de modo do menu"): as Visões gerais deixaram de ser destino do
// menu (a troca de modo é o interruptor do Início, E1467). Os endereços antigos com ?modo= (links guardados) continuam a
// acertar o modo ao chegar, na casca do painel. Antes: as duas Visões gerais eram folhas dos grupos de ferramentas.
test("E1487: nenhuma Visão geral no menu; os endereços antigos com ?modo= ainda acertam o modo ao chegar", () => {
  for (const c of contas()) assert.ok(!destinosDoMenu(menuUnico(c)).some((h) => /[?&]modo=/.test(h)), JSON.stringify(c));
  assert.equal(modoDaVisaoGeral("/dashboard?modo=morador"), "tenant");
  assert.equal(modoDaVisaoGeral("/dashboard?modo=proprietario"), "owner");
  assert.equal(modoDaVisaoGeral("/dashboard"), null);
  assert.equal(modoDaVisaoGeral("/dashboard/pedidos"), null);
  // Ao chegar por endereço (link guardado, página pública): a casca do painel acerta o modo uma vez, ao montar.
  const casca = fonteSemComentarios(ler("src/components/layout/dashboard-shell.tsx"));
  assert.match(casca, /const alvo = modoDaVisaoGeral\(`\$\{window\.location\.pathname\}\$\{window\.location\.search\}`\);\s*if \(alvo\) void irParaModo\(alvo\);[\s\S]{0,120}\}, \[\]\);/);
});

// Asserção alterada (Gerente, respostas de 12/12 às dúvidas 7–11): a tela 6 saiu das lacunas — com um anúncio, direto à
// edição; com vários, a tela de escolha, agora feita neste PR e provada em e1427-escolher-casa.test.ts (a decisão, as
// linhas e a página). Antes: lacuna, e a rota só encaminhava (sem tela). As três da Conta seguem como lacunas.
// Asserção alterada (menu, tela 10): a 10 saiu das lacunas — tem a página própria (conta/taxas-e-pagamentos, provada
// em lib/conta/taxas-e-pagamentos.test.ts). O apelido fica, para a Conta acender a Pagamentos nela.
// Asserção alterada (menu, tela 12): a 12 saiu das lacunas — tem a página própria (conta/documentos-e-verificacao,
// provada em lib/conta/documentos-e-verificacao.test.ts). O apelido fica, para a Conta acender a Segurança nela.
// Asserção alterada (menu, tela 13): a 13 saiu das lacunas — tem a página própria (conta/dados-fiscais, provada em
// lib/conta/tela-dados-fiscais.test.ts). O apelido fica, para a Conta acender Meus dados nela.
test("as lacunas do mapa: rota do mapa, o que a mostra hoje e nenhuma página inventada das outras áreas", () => {
  assert.deepEqual(
    LACUNAS_DO_MAPA.map((l) => [l.tela, l.rota]),
    [],
  );
  for (const l of LACUNAS_DO_MAPA) assert.ok(l.hoje.length > 10 && l.falta.length > 10, `lacuna ${l.tela} sem descrição`);
  // Asserção alterada (cura da casca da Conta, SEQ-1): as três telas da Conta já não são apelido de uma secção
  // antiga (só serviam para a barra lateral, que saiu, acender "Pagamentos", "Segurança e verificações" e "Dados"):
  // são secções com o nome do mockup, e cada endereço é a secção dele (provado em lib/conta/conta-sem-lateral.test.ts).
  for (const id of ["taxas-e-pagamentos", "documentos-e-verificacao", "dados-fiscais"]) assert.equal(ALIAS_SECAO[id], undefined, id);
  // Asserção alterada (decisão do Gerente de 21:40 CST, mockup aprovado da tela 6): antes exigia ali o redirect de um
  // anúncio só, que deixava de mostrar uma tela; agora exige a lista de escolha ligada ao menu — o "Editar anúncio" aponta
  // para a rota, a página existe, não encaminha para lado nenhum e desenha as linhas da escolha. Vale para a página deste
  // PR e para a da Code 6 (#4687), que é a final quando os dois se juntarem.
  const editar = "src/app/(dashboard)/dashboard/imoveis/editar/page.tsx";
  const hrefsEditar = menuUnico(PAULO).itens.flatMap((i) => [i, ...(i.filhos ?? [])]).filter((i) => i.rotulo === "Editar anúncio").map((i) => i.href);
  assert.deepEqual(hrefsEditar, [DESTINOS_DO_MAPA.editarAnuncio]);
  assert.equal(DESTINOS_DO_MAPA.editarAnuncio, "/dashboard/imoveis/editar");
  assert.ok(existsSync(join(RAIZ, editar)));
  const fonteEditar = fonteSemComentarios(ler(editar));
  assert.doesNotMatch(fonteEditar, /redirect\(/, "a lista aparece sempre, mesmo com um só anúncio");
  assert.match(fonteEditar, /linhasDaEscolha\(/);
  assert.match(fonteEditar, /escolher-casa-linha/);
});

// Gerente, 12/12 (respostas às dúvidas 7–11): cada folha da Conta tem o nome da página que abre. A página sai da própria
// rota (secaoDaRota, com os apelidos do mapa), e o nome é o da Conta (secoes.ts, a fonte única) — nunca escrito à mão.
// ASSERÇÃO ALTERADA (E1487): as Configurações (tela 17, a sua própria tela) fecham a Conta e não são seção da Conta.
test("cada folha da Conta tem o nome da página que abre (secoes.ts)", () => {
  for (const c of [PAULO, { ...PAULO, proprietario: false }]) {
    for (const f of menuUnico(c).itens.find((i) => i.id === "conta")!.filhos!.filter((x) => x.id !== "configuracoes")) {
      const secao = secaoDaRota(f.href!);
      assert.ok(secao, `${f.href}: a rota abre uma seção da Conta`);
      const s = itemDaSecao(secao);
      // Asserção alterada (menu, telas 10, 12 e 13): a folha que abre uma página PRÓPRIA (não a seção) leva o nome dessa página.
      const propria = f.href === HREF_TAXAS_E_PAGAMENTOS ? TITULO_TAXAS_E_PAGAMENTOS : f.href === HREF_DOCUMENTOS_E_VERIFICACAO ? TITULO_DOCUMENTOS_E_VERIFICACAO : f.href === HREF_DADOS_FISCAIS ? TITULO_DADOS_FISCAIS : null;
      assert.equal(f.rotulo, propria ?? s.rotuloMenu ?? s.rotulo, `${f.href}: o nome da página que abre`);
    }
  }
});
