/*
  Mensagens, fatia 1 — os cartões REAIS da conversa (cartoes-conversa.tsx) desenhados com o que a regra pura monta
  (lib/mensagens/cartoes-conversa.ts), contra os mockups aprovados (telas 5, 6, 12 e 13). E a ligação na tela de
  Mensagens (messages-client.tsx): onde cada cartão entra e o que sai do lugar.
  Roda: node --test --experimental-strip-types src/components/mensagens/cartoes-conversa.render.test.ts
*/
import { register } from "node:module";
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

register("./cartoes-harness/loader.mjs", import.meta.url);

const { createElement } = await import("react");
const { renderToStaticMarkup } = await import("react-dom/server");
const { PedidoFixoCartao, CartaoPropostaConversa, FichaSobreConversa, TEXTO_FICHA_SO_CARTOES } = await import("./cartoes-conversa.tsx");
const { montarPedidoFixo, montarCartaoProposta, montarFicha } = await import("../../lib/mensagens/cartoes-conversa.ts");

/** O cartão de uma proposta COM versões (o caso sem versões dá null: CC-16). */
const cartaoDe = (...a: Parameters<typeof montarCartaoProposta>) => montarCartaoProposta(...a)!;
const LEAD = { id: "lead-1", criadoEm: "2026-12-10T13:05:00Z", inicio: "2026-12-10", fim: "2027-04-09", ocupantes: 3, motivo: "relocacao_corporativa" };
const termos = (valorBase: number, dias = 120) => ({
  valorBase, descontoPct: 0, descontoValor: 0, motivoDesconto: null, descontoEstadiaPct: 0, meses: dias / 30, dias, dataEntrada: "2026-12-10",
  condominio: 400, consumo: 200, limpezasMes: 0, valorLimpeza: 0, taxaPet: 0, limpezaUnica: 250,
});
const V1 = { versao: 1, autor: "owner" as const, termos: termos(3500), pessoas: 3 };
const V2 = { versao: 2, autor: "tenant" as const, termos: termos(3300, 180), pessoas: 3 };
const PROPOSTA = { id: "prop-1", numero: "ORC-2026-0087", status: "enviada" as const, versoes: [V1] };

const texto = (html: string) => html.replace(/<br\/?>/g, "\n").replace(/<[^>]+>/g, " ").replace(/&#x27;/g, "'").replace(/\s+/g, " ").trim();
const render = (el: unknown) => renderToStaticMarkup(el as never);

test("CR-1 (tela 5): o pedido fixo: 'O seu pedido', período, pessoas, motivo partilhado e 'Ver o pedido' para a candidatura", () => {
  const html = render(createElement(PedidoFixoCartao, { pedido: montarPedidoFixo(LEAD, "morador") }));
  assert.match(html, /data-testid="conversa-pedido"/);
  assert.match(texto(html), /O seu pedido 10 de dezembro a 9 de abril · 4 meses 3 pessoas Motivo partilhado: Relocação corporativa Ver o pedido/);
  assert.match(html, /<a href="\/dashboard\/candidaturas#candidatura-lead-1"[^>]*data-testid="conversa-pedido-ver"/);
});

test("CR-2: sem motivo partilhado, a linha do motivo não existe", () => {
  const html = render(createElement(PedidoFixoCartao, { pedido: montarPedidoFixo({ ...LEAD, motivo: null }, "morador") }));
  assert.doesNotMatch(html, /Motivo/);
  assert.doesNotMatch(html, /conversa-pedido-motivo/);
});

test("CR-3 (tela 6): o cartão da proposta: as linhas da proposta, 'Ver a proposta' no mesmo alvo de sempre e a nota de quem é a vez", () => {
  const html = render(createElement(CartaoPropostaConversa, { cartao: cartaoDe(PROPOSTA, "dono", "Marina") }));
  // Asserção alterada (coordenador, 15/12: o verificador de português proíbe "à espera"; o texto diz "aguardando").
  assert.match(texto(html), /^Proposta · ORC-2026-0087 Período 10\/12 a 09\/04 Total por mês R\$ 4\.100 Limpeza de preparo R\$ 250 · uma vez Caução R\$ 7\.000 Ver a proposta Aguardando a resposta de Marina\.$/);
  assert.match(html, /<a href="\/dashboard\/propostas\/prop-1"[^>]*data-testid="cartao-proposta"[^>]*>Ver a proposta<\/a>/);
  assert.doesNotMatch(html, /data-contraproposta/);
  assert.doesNotMatch(html, /data-minha-vez/);
});

test("CR-4 (tela 12): a contraproposta DENTRO do cartão: 'a sua oferta', o 'Era' e a vez do outro lado", () => {
  const html = render(createElement(CartaoPropostaConversa, { cartao: cartaoDe({ ...PROPOSTA, status: "contraproposta", versoes: [V1, V2] }, "morador", "Paulo") }));
  assert.match(texto(html), /^Contraproposta · a sua oferta Período 10\/12 a 08\/06 · 6 meses Total por mês R\$ 3\.900 Era R\$ 4\.100 por 4 meses /);
  // Asserção alterada (coordenador, 15/12: o verificador de português proíbe "à espera"; o texto diz "aguardando").
  assert.match(texto(html), /Aguardando a resposta de Paulo\. Pode aceitar ou fazer outra contraproposta\.$/);
  assert.match(html, /data-contraproposta="1"/);
  // Um cartão só: a contraproposta não é um segundo cartão.
  assert.equal((html.match(/data-testid="conversa-cartao-proposta"/g) ?? []).length, 1);
  // Sem a ação ligada (onRetirar), o botão não aparece.
  assert.doesNotMatch(html, /conversa-retirar-contraproposta/);
});

test("CR-8 (tela 12): 'Retirar a contraproposta' no cartão de quem a fez, com a ação ligada; nunca do outro lado", () => {
  const contra = { ...PROPOSTA, status: "contraproposta" as const, versoes: [V1, V2] };
  const meu = render(createElement(CartaoPropostaConversa, { cartao: cartaoDe(contra, "morador", "Paulo"), onRetirar: async () => null }));
  assert.match(meu, /<button[^>]*data-testid="conversa-retirar-contraproposta"[^>]*>Retirar a contraproposta<\/button>/);
  // A ordem do desenho: as linhas, o botão de retirar e a nota.
  assert.ok(meu.indexOf("conversa-retirar-contraproposta") < meu.indexOf("conversa-cartao-proposta-nota"));
  const dele = render(createElement(CartaoPropostaConversa, { cartao: cartaoDe(contra, "dono", "Marina"), onRetirar: async () => null }));
  assert.doesNotMatch(dele, /conversa-retirar-contraproposta/);
});

test("CR-5 (tela 13): a ficha 'Sobre esta conversa' com o imóvel, os passos, o combinado e a regra dos cartões; a mesma para os dois lados", () => {
  const dados = { lado: "morador" as const, imovel: { titulo: "Casa 3 quartos · Tibery", cidade: "Uberlândia" }, pedido: LEAD, proposta: { ...PROPOSTA, status: "contraproposta" as const, versoes: [V1, V2] } };
  const morador = render(createElement(FichaSobreConversa, { ficha: montarFicha(dados, { nomeOutro: "Paulo", contratoFechado: false }), onVoltar: () => {} }));
  assert.match(texto(morador), /← Voltar à conversa Sobre esta conversa A mesma ficha para o morador e para o proprietário\. O imóvel Casa 3 quartos · Tibery, Uberlândia Anúncio de Paulo Os passos Pedido Enviado em 10\/12 Proposta Em negociação Contrato Ainda não O combinado até aqui/);
  assert.ok(texto(morador).includes(TEXTO_FICHA_SO_CARTOES));
  const dono = render(createElement(FichaSobreConversa, { ficha: montarFicha({ ...dados, lado: "dono" }, { nomeOutro: "Marina", contratoFechado: false }), onVoltar: () => {} }));
  const semImovel = (h: string) => texto(h).replace(/O imóvel .* Os passos/, "");
  assert.equal(semImovel(dono), semImovel(morador));
});

test("CR-6: a ficha sem nada combinado diz isso, sem inventar linhas", () => {
  const html = render(createElement(FichaSobreConversa, { ficha: montarFicha({ lado: "dono", imovel: { titulo: "Studio", cidade: null }, pedido: null, proposta: null }, { nomeOutro: "Marina", contratoFechado: false }), onVoltar: () => {} }));
  assert.match(texto(html), /O combinado até aqui Ainda não há nada combinado pelos cartões\./);
  assert.match(texto(html), /Pedido Sem pedido Proposta Ainda não Contrato Ainda não/);
});

test("CR-7: a ligação na tela de Mensagens: a leitura só entre dono e moradora (fora do demo); o pedido fixo no topo; o cartão na última mensagem da proposta, sem o link pequeno duplicado; a ficha no lugar do fio e sem o campo de escrever", () => {
  const src = readFileSync(new URL("../../app/(dashboard)/dashboard/mensagens/messages-client.tsx", import.meta.url), "utf8");
  // Asserção alterada (§28, desempenho do morador, 17/12): a MESMA condição (só entre dono e moradora, fora do demo)
  // ganhou nome, porque também decide se o lote da conversa traz os cartões; a 1ª leitura vem no lote.
  assert.match(src, /const comCartoesLote = !demo && !!active && \(active\.papel === "proprietario" \|\| active\.papel === "inquilino"\);/);
  assert.match(src, /const \[cartoes, recarregarCartoes\] = useCartoesDaConversa\(active\?\.propertyId, active\?\.otherId, comCartoesLote, parteDoLote\(lote, chaveLote, "cartoes"\)\)/);
  assert.match(src, /\{pedidoFixo && !ficha && <PedidoFixoCartao pedido=\{pedidoFixo\} \/>\}/);
  assert.match(src, /reverse\(\)\.find\(\(m\) => m\.propostaId === cartaoProposta\.id\)\?\.id/);
  assert.match(src, /\{m\.propostaId && !\(cartaoProposta && m\.id === ultimaDaProposta\) && \(/);
  assert.match(src, /\{cartaoProposta && m\.id === ultimaDaProposta && <CartaoPropostaConversa cartao=\{cartaoProposta\} onRetirar=\{retirarContra\} \/>\}/);
  // Retirar: a ação do servidor; depois os cartões são relidos e o cartão da contraproposta sai do fio, sem aviso.
  assert.match(src, /const r = await semQuedaDeRede\(retirarContraproposta\(id\)\);/);
  assert.match(src, /recarregarCartoes\(\);/);
  assert.match(src, /messages: c\.messages\.filter\(\(m\) => !r\.mensagensApagadas\.includes\(String\(m\.id\)\)\)/);
  assert.match(src, /\{ficha \? \(\s*<FichaSobreConversa ficha=\{ficha\} onVoltar=\{\(\) => setFichaDe\(null\)\} \/>/);
  assert.match(src, /<form onSubmit=\{submit\} className=\{cn\("flex items-center gap-2 border-t border-sage-200 p-3", ficha && "hidden"\)\}>/);
  assert.match(src, /fichaDe === active\.id \? montarFicha\(/);
  // O botão da ficha mora na faixa do contexto do imóvel (não no cabeçalho, onde esmagaria o nome a 390).
  const contexto = src.slice(src.indexOf('data-testid="conversa-contexto"'), src.indexOf("E664: no dia da entrada"));
  assert.match(contexto, /data-testid="conversa-sobre"/);
  const cabecalho = src.slice(src.indexOf("<header"), src.indexOf("</header>"));
  assert.doesNotMatch(cabecalho, /conversa-sobre/);
});

test("CR-9 (Pista 3, K1): o hook devolve os cartões só pela chave da conversa (a função pura provada em CC-13)", () => {
  const src = readFileSync(new URL("./cartoes-conversa.tsx", import.meta.url), "utf8");
  assert.match(src, /return \[dadosDaConversaAtual\(carregado, chave\), recarregar\] as const;/);
  assert.doesNotMatch(src, /carregado\?\.dados/);
});

test("CR-10 (Pista 3, T5): a recusa do servidor ao retirar aparece no cartão — nunca fica escondida", async () => {
  const { ErroDoRetirar } = await import("./cartoes-conversa.tsx");
  const recusa = "Só dá para retirar a sua contraproposta enquanto a outra parte não respondeu.";
  assert.match(render(createElement(ErroDoRetirar, { erro: recusa })), new RegExp(`<p role="alert"[^>]*data-testid="conversa-retirar-erro"[^>]*>${recusa}</p>`));
  assert.equal(render(createElement(ErroDoRetirar, { erro: null })), "");
  // No cartão: o que o onRetirar devolve (ou a falha de rede) vai para o erro, e o erro desenha-se dentro do cartão.
  const src = readFileSync(new URL("./cartoes-conversa.tsx", import.meta.url), "utf8");
  assert.match(src, /const e = await onRetirar\(cartao\.id\)\.catch\(\(\) => "[^"]+"\);\s*setRetirando\(false\);\s*setErro\(e\);/);
  assert.match(src, /<ErroDoRetirar erro=\{erro\} \/>/);
});
