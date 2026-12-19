/*
  Frente (c) do fecho do menu, PR 2 (§45/§46, 18/12): os TEXTOS das páginas partilhadas falam com o modo aberto.
  As páginas partilhadas (Ferramentas, Simulador, Mensagens) abrem no modo em uso (§44, troca silenciosa) e não trocam o
  modo. O texto delas acompanha esse modo: no Morador não se fala só a quem anuncia; no Proprietário não se manda buscar
  imóvel. Os cartões e os destinos não mudam (só os textos).
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { TEXTOS_FERRAMENTAS, SUBTITULO_SIMULADOR, ACOES_MENSAGENS_VAZIO, MODOS_DO_TEXTO, modoDoTexto, textoDoModo } from "./textos-por-modo.ts";
import { DESTINOS_DO_MAPA } from "../menu-unico/menu-unico.ts";
import { REGRA_CONTATO_MENSAGENS_VAZIO, TEXTO_MENSAGENS_VAZIO } from "../mensagens-vazio.ts";

const ler = (p: string) => readFileSync(new URL(`../../../${p}`, import.meta.url), "utf8");
// O que só faz sentido para quem anuncia, dito como se fosse da pessoa.
const SO_DO_DONO = /seus imóveis|seu anúncio|os seus números|para os interessados|antes de anunciar/i;

test("textoDoModo: cada modo lê o seu texto", () => {
  const t = { tenant: "do morador", owner: "do dono", avaliador: "do avaliador" };
  assert.equal(textoDoModo(t, "tenant"), "do morador");
  assert.equal(textoDoModo(t, "owner"), "do dono");
  assert.equal(textoDoModo(t, "avaliador"), "do avaliador");
});

// §60, ponto B (coordenador, 18/12): o menu tem três modos; nenhum fica sem texto.
test("§60 B: os três modos do menu têm texto em todas as páginas partilhadas (um modo sem texto falha aqui)", () => {
  assert.deepEqual([...MODOS_DO_TEXTO], ["tenant", "owner", "avaliador"]);
  const todos = { ...TEXTOS_FERRAMENTAS, simulador: SUBTITULO_SIMULADOR };
  for (const [chave, t] of Object.entries(todos)) {
    for (const m of MODOS_DO_TEXTO) {
      const v = (t as Record<string, unknown>)[m];
      assert.equal(typeof v, "string", `${chave}/${m} sem texto`);
      assert.ok((v as string).trim().length > 10, `${chave}/${m} vazio`);
    }
  }
  for (const m of MODOS_DO_TEXTO) assert.ok(m in ACOES_MENSAGENS_VAZIO, `Mensagens vazias sem o modo ${m}`);
});

test("§60 B: no Avaliador, Ferramentas e Simulador usam o texto do Proprietário (sem falar de estadia)", () => {
  for (const [chave, t] of Object.entries(TEXTOS_FERRAMENTAS)) {
    assert.equal(t.avaliador, t.owner, chave);
    assert.doesNotMatch(t.avaliador, /sua estadia/, chave);
  }
  assert.equal(SUBTITULO_SIMULADOR.avaliador, SUBTITULO_SIMULADOR.owner);
});

test("§60 B: Mensagens vazias do Avaliador — sem botão enquanto a lista de pedidos de avaliação não estiver no mapa", () => {
  const doAvaliador = Object.keys(DESTINOS_DO_MAPA).filter((k) => /avalia|parceir/i.test(k));
  // Se a lista entrar em DESTINOS_DO_MAPA, este teste falha para o botão ser ligado a ela.
  assert.deepEqual(doAvaliador, [], "a lista do avaliador entrou no mapa: ligar o botão das Mensagens vazias a ela");
  assert.equal(ACOES_MENSAGENS_VAZIO.avaliador.botao, null);
  assert.equal(ACOES_MENSAGENS_VAZIO.avaliador.comoFunciona, null);
});

test("§60 B: o modo do texto vem do papel ativo (o mesmo da faixa); sem papel, o modo por baixo", () => {
  assert.equal(modoDoTexto("parceiro", "tenant"), "avaliador");
  assert.equal(modoDoTexto("parceiro", "owner"), "avaliador");
  assert.equal(modoDoTexto("proprietario", "tenant"), "owner");
  assert.equal(modoDoTexto("morador", "owner"), "tenant");
  assert.equal(modoDoTexto(null, "owner"), "owner");
  assert.equal(modoDoTexto(null, "tenant"), "tenant");
});

test("Ferramentas: o subtítulo e as introduções dos grupos têm uma versão por modo, e a do morador não fala só ao dono", () => {
  for (const chave of ["subtitulo", "analise", "fechamento", "protecao", "operar"] as const) {
    const t = TEXTOS_FERRAMENTAS[chave];
    assert.notEqual(t.tenant, t.owner, `${chave}: o morador lê o mesmo texto do dono`);
    assert.doesNotMatch(t.tenant, SO_DO_DONO, `${chave}: o texto do morador fala só a quem anuncia`);
  }
  // O texto do dono é o que já estava na página (nada muda para quem está no modo Proprietário).
  assert.equal(TEXTOS_FERRAMENTAS.subtitulo.owner, "Tudo o que ajuda você a analisar, fechar e proteger a locação — em um só lugar.");
  assert.equal(TEXTOS_FERRAMENTAS.analise.owner, "Entenda o retorno antes de anunciar ou de investir em móveis.");
});

test("§60: os textos do morador decididos pelo coordenador (três fechados, três corrigidos)", () => {
  // Fechados como estavam.
  assert.equal(TEXTOS_FERRAMENTAS.analise.tenant, "Para quem pensa em anunciar um imóvel: o retorno e a comparação com o contrato tradicional.");
  assert.equal(TEXTOS_FERRAMENTAS.operar.tenant, "Respostas salvas e mensagens programadas, para as conversas do dia a dia.");
  assert.equal(SUBTITULO_SIMULADOR.tenant, "Para quem pensa em anunciar um imóvel: rentabilidade, comparação com o contrato tradicional e retorno da mobília numa conta só.");
  // Corrigidos.
  assert.equal(TEXTOS_FERRAMENTAS.subtitulo.tenant, "As ferramentas da Viva em um só lugar: as que acompanham sua estadia e as de quem pensa em anunciar um imóvel.");
  // Proteção: nada de verificação de identidade (não existe antes do CNPJ); só o que os cartões do grupo mostram.
  assert.equal(TEXTOS_FERRAMENTAS.protecao.tenant, "O que fica registrado e combinado na sua estadia: caução e manutenção.");
  assert.doesNotMatch(TEXTOS_FERRAMENTAS.protecao.tenant, /verifica/i);
  // Fechamento: a Agenda do grupo não mostra a agenda do morador, por isso fica só a primeira frase.
  assert.equal(TEXTOS_FERRAMENTAS.fechamento.tenant, "O lado de quem anuncia: orçamento, fechamento e contrato.");
});

test("Simulador: o subtítulo do morador diz para quem é a conta; o do dono fica o de antes", () => {
  assert.equal(SUBTITULO_SIMULADOR.owner, "Rentabilidade, comparação com o contrato tradicional e retorno da mobília numa conta só, com os seus números.");
  assert.match(SUBTITULO_SIMULADOR.tenant, /quem pensa em anunciar/);
  assert.doesNotMatch(SUBTITULO_SIMULADOR.tenant, SO_DO_DONO);
});

test("Mensagens sem conversa: o morador busca imóvel; o dono vê os pedidos de moradia e o como funciona do dono", () => {
  // Asserção alterada (nota C do §60 no #4895, 19/12): o "Como funciona" do morador leva à âncora nova #para-moradores;
  // a antiga #para-inquilinos continua a chegar ao mesmo sítio (trava em como-funciona/ancoras.test.ts).
  // Asserção alterada (Mensagens fatia 1, tela 2 do mockup de 17/12): o botão do morador diz "Buscar um imóvel". Mesma
  // força: o objeto inteiro, com o destino /buscar e o corpo com a regra do contato (§66), por igualdade profunda.
  assert.deepEqual(ACOES_MENSAGENS_VAZIO.tenant, { corpo: TEXTO_MENSAGENS_VAZIO, botao: { rotulo: "Buscar um imóvel", href: "/buscar" }, comoFunciona: "/como-funciona#para-moradores" });
  assert.equal(ACOES_MENSAGENS_VAZIO.owner.comoFunciona, "/como-funciona#para-proprietarios");
  assert.notEqual(ACOES_MENSAGENS_VAZIO.owner.botao?.href, "/buscar");
  assert.match(ACOES_MENSAGENS_VAZIO.owner.botao?.rotulo ?? "", /pedidos de moradia/i);
});

test("as páginas usam os textos por modo (nenhum texto de um modo só escrito à mão)", () => {
  const ferr = ler("src/app/(dashboard)/dashboard/ferramentas/page.tsx");
  assert.doesNotMatch(ferr, /subtitle="Tudo o que ajuda você/);
  assert.match(ferr, /<TextoDoModo textos=\{TEXTOS_FERRAMENTAS\.subtitulo\} \/>/);
  for (const g of ["analise", "fechamento", "protecao"]) assert.doesNotMatch(ferr, new RegExp(`id: "${g}",\\s*titulo: "[^"]+",\\s*texto: "`), `grupo ${g} com texto fixo`);
  assert.match(ferr, /<TextoDoModo textos=\{TEXTOS_FERRAMENTAS\[g\.id\]\} \/>/);
  assert.match(ferr, /<TextoDoModo textos=\{TEXTOS_FERRAMENTAS\.operar\} \/>/);
  const sim = ler("src/app/(dashboard)/dashboard/simulador/page.tsx");
  assert.match(sim, /subtitle=\{textoDoModo\(SUBTITULO_SIMULADOR, mode\)\}/);
  assert.match(sim, /const mode = useModoDoTexto\(\);/);
  // O componente do texto lê o modo do papel ativo (o mesmo da faixa: papelDaBarra), nunca um modo fixo.
  const comp = ler("src/components/painel/texto-do-modo.tsx");
  assert.match(comp, /papelDaBarra\(\{ admin: [^}]*parceiroAprovado, preferenciaParceiro, pathname \}\)/);
  assert.match(comp, /return modoDoTexto\(papel, mode\);/);
  assert.match(comp, /const modo = useModoDoTexto\(\);\s*return <>\{textoDoModo\(textos, modo\)\}<\/>;/);
  const msg = ler("src/app/(dashboard)/dashboard/mensagens/messages-client.tsx");
  assert.match(msg, /const acoesVazio = ACOES_MENSAGENS_VAZIO\[modoDoTextoVazio\];/);
  assert.match(msg, /const modoDoTextoVazio = useModoDoTexto\(\);/);
  // Sem botão (Avaliador), nada de botão sem destino.
  assert.match(msg, /\{acoesVazio\.botao && \(/);
  assert.match(msg, /\{acoesVazio\.comoFunciona && \(/);
  assert.doesNotMatch(msg, /<ButtonLink href="\/buscar" variant="secondary" size="sm">/);
  assert.doesNotMatch(msg, /href="\/como-funciona#para-inquilinos"/);
});

test("§62: o corpo das Mensagens vazias nos três modos — Morador e Proprietário com o texto de sempre, Avaliador com o próprio", () => {
  // O Morador e o Proprietário ficam como estão (o texto único do E764, com a regra do contato).
  assert.equal(ACOES_MENSAGENS_VAZIO.tenant.corpo, TEXTO_MENSAGENS_VAZIO);
  assert.equal(ACOES_MENSAGENS_VAZIO.owner.corpo, TEXTO_MENSAGENS_VAZIO);
  // O Avaliador: a conversa do pedido abre quando o pedido é criado (criarPedido / enviarAoParceiro gravam as boas-vindas
  // e a descrição na hora), não no aceite. Por isso o fim da frase é o do envio, como o coordenador mandou nesse caso.
  // §64: a frase cobre o proprietário e o morador (os dois podem pedir: imovelDaPessoa), e a regra do contato entra
  // também no Avaliador, da mesma constante e no mesmo lugar (no fim) dos outros dois modos.
  assert.equal(
    ACOES_MENSAGENS_VAZIO.avaliador.corpo,
    "Suas conversas aparecem aqui quando o proprietário ou o morador de um imóvel lhe envia um pedido de avaliação. " + REGRA_CONTATO_MENSAGENS_VAZIO,
  );
  for (const m of MODOS_DO_TEXTO) assert.ok(ACOES_MENSAGENS_VAZIO[m].corpo.endsWith(` ${REGRA_CONTATO_MENSAGENS_VAZIO}`), `regra do contato fora do fim no modo ${m}`);
  // A regra é a do E764, igual nos três modos (e o texto do Morador e do Proprietário não mudou uma letra).
  assert.equal(
    REGRA_CONTATO_MENSAGENS_VAZIO,
    "Telefone e e-mail nunca são trocados na conversa: aparecem como “contato protegido”, em qualquer fase, inclusive depois do aceite. Em caso de emergência, fale com o telefone da Viva.",
  );
  assert.equal(
    TEXTO_MENSAGENS_VAZIO,
    "A conversa começa quando você pede um imóvel ou quando alguém pede o seu. Tudo fica aqui, com o imóvel e as datas no topo. Telefone e e-mail nunca são trocados na conversa: aparecem como “contato protegido”, em qualquer fase, inclusive depois do aceite. Em caso de emergência, fale com o telefone da Viva.",
  );
  // Não escrita à mão: as duas fontes usam a constante (nenhuma cópia da frase do contato).
  for (const f of ["src/lib/mensagens-vazio.ts", "src/lib/painel/textos-por-modo.ts"]) {
    const fonte = ler(f);
    assert.equal((fonte.match(/nunca são trocados na conversa/g) ?? []).length, f.endsWith("mensagens-vazio.ts") ? 1 : 0, f);
  }
  assert.match(ler("src/lib/painel/textos-por-modo.ts"), /\$\{REGRA_CONTATO_MENSAGENS_VAZIO\}/);
  assert.doesNotMatch(ACOES_MENSAGENS_VAZIO.avaliador.corpo, /pede um imóvel|pede o seu|aceita o pedido/);
  for (const m of MODOS_DO_TEXTO) assert.ok(ACOES_MENSAGENS_VAZIO[m].corpo.trim().length > 0, `corpo vazio no modo ${m}`);
  // A tela lê o corpo do modo (nunca o texto único fixo para todos).
  const msg = ler("src/app/(dashboard)/dashboard/mensagens/messages-client.tsx");
  assert.match(msg, /data-testid="mensagens-vazio-texto">\s*\{acoesVazio\.corpo\}\s*<\/p>/);
});

test("§62, condição de uma linha: a conversa do pedido abre no envio do pedido (a fonte confirma o fim da frase)", () => {
  const acoes = ler("src/lib/parceiros/pedido-actions.ts");
  const criar = acoes.slice(acoes.indexOf('await evento(admin, criado.id, userId, "solicitado"'), acoes.indexOf('avisar(admin, parceiro.user_id, "parceiro_pedido_novo", criado.id)'));
  assert.match(criar, /await mensagem\(admin, p, userId, MENSAGENS_AUTOMATICAS\.boas_vindas\);/);
  const auto = ler("src/lib/automacao/servidor.ts");
  assert.match(auto, /export async function enviarAoParceiro[\s\S]{0,200}await mensagem\(admin, p, p\.cliente_id, MENSAGENS_AUTOMATICAS\.boas_vindas\);/);
});

test("§66: as duas constantes do contato apontam uma para a outra (cada uma para o seu lugar)", () => {
  const geral = ler("src/config/textos-regulados.ts");
  const antes = geral.slice(0, geral.indexOf("export const CONTATO_NUNCA_TROCADO"));
  assert.match(antes.slice(antes.lastIndexOf("/**")), /REGRA_CONTATO_MENSAGENS_VAZIO \(src\/lib\/mensagens-vazio\.ts\)/);
  const msg = ler("src/lib/mensagens-vazio.ts");
  const antesMsg = msg.slice(0, msg.indexOf("export const REGRA_CONTATO_MENSAGENS_VAZIO"));
  assert.match(antesMsg.slice(antesMsg.lastIndexOf("/**")), /CONTATO_NUNCA_TROCADO \(src\/config\/textos-regulados\.ts\)/);
});
