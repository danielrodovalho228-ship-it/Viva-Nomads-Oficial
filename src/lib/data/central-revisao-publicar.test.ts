/*
  Central da equipe, fatia 1b: o Publicar do anúncio NOVO passa a ser "enviar para revisão". O anúncio fica rascunho (fora
  da busca) até a Central aprovar; aprovar põe no ar pela função do banco, que escreve no registo de acções.
  O que já foi publicado (pausado → reativar, editar o que está no ar) segue direto, como antes.
  Aqui, no código:
    1. updateProperty: no ramo de publicar, o rascunho vai para a revisão (enviarParaRevisao) e NÃO grava status "active";
       os avisos de anúncio novo no ar (pedidos, buscas, cartão, ativação) já não correm aqui para o rascunho;
    2. createProperty: publicar envia para a revisão; nada grava "active";
    3. as acções da Central: só admin com o segundo fator, o observador da QA não decide, a porta de publicar confere de
       novo antes de aprovar, e a decisão vai pela função decidir_revisao_anuncio; aprovar corre os avisos do anúncio novo;
    4. o editor diz "Enviado para revisão" em vez de "Anúncio publicado".
  Roda: node --test src/lib/data/central-revisao-publicar.test.ts
*/
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";

const ler = (p: string) => fonteSemComentarios(readFileSync(new URL(p, import.meta.url), "utf8"));
const ACOES = ler("./actions.ts");
const CENTRAL = ler("./revisao-anuncio-actions.ts");
const SERVIDOR = ler("../central/revisao-servidor.ts");
const EDITOR = ler("../../app/(dashboard)/dashboard/imoveis/[id]/editar/editar-client.tsx");

function corpoDe(fonte: string, cabeca: string): string {
  const i = fonte.indexOf(cabeca);
  assert.ok(i >= 0, `achei ${cabeca}`);
  const fim = fonte.slice(i + cabeca.length).search(/\n(?:export )?(?:async )?function /);
  return fonte.slice(i, fim < 0 ? undefined : i + cabeca.length + fim);
}

test("1 updateProperty: o rascunho vai para a revisão; só o já publicado volta ao ar direto", () => {
  const corpo = corpoDe(ACOES, "export async function updateProperty(");
  const ramo = corpo.slice(corpo.lastIndexOf("if (input.asDraft === false) {", corpo.indexOf("await faltaParaPublicar(")));
  assert.match(ramo, /const anuncioNovo = antes\?\.status === "draft";/);
  // A gravação do estado: "active" só para o que já foi publicado.
  assert.match(ramo, /\.\.\.\(anuncioNovo \? \{\} : \{ status: "active", draft_data: null \}\),/);
  assert.equal((corpo.match(/status: "active"/g) ?? []).length, 1, "um só sítio grava active, e só para o já publicado");
  // O rascunho vai para a revisão depois de gravar as respostas, e a acção devolve emRevisao.
  const envio = ramo.indexOf("await enviarParaRevisao(createAdminClient(), id, user.id)");
  assert.ok(envio > ramo.indexOf("if (pubErr)"), "envia depois de gravar as respostas");
  assert.match(ramo, /if \(anuncioNovo\) \{\s*const envio = await enviarParaRevisao\(createAdminClient\(\), id, user\.id\);\s*if \(!envio\.ok\) return \{ ok: false, id, error: `\$\{envio\.erro\} Suas alterações foram salvas\.` \};/);
  assert.match(corpo, /return \{ ok: true, id, emRevisao: true \};/);
  // O rascunho sai da acção ao ir para a revisão: a ativação do proprietário (1º anúncio no ar) fica para a aprovação.
  assert.ok(ramo.indexOf("return { ok: true, id, emRevisao: true };") < ramo.indexOf('await registrarAtivacao(user.id, "proprietario");'));
  // Os avisos de anúncio novo no ar correm só quando ele foi mesmo ao ar (pausado → ativo).
  // ASSERÇÃO ALTERADA (E1450): pelo avisarPublicacao, o caminho único dos avisos (a falha de um canal não cala o outro).
  assert.match(corpo, /if \(input\.asDraft === false && antes\?\.status === "paused"\) \{\s*await avisarPublicacao\(id\);/);
});

test("2 createProperty: publicar envia para a revisão; nada grava active", () => {
  const corpo = corpoDe(ACOES, "export async function createProperty(");
  assert.doesNotMatch(corpo, /"active"/);
  // A falha do envio volta ao dono como erro, com o anúncio salvo como rascunho (Pista 3, #4617, P3: sem isto, o dono lia
  // "Enviado para revisão" sem revisão nenhuma).
  assert.match(corpo, /if \(!input\.asDraft\) \{\s*const envio = await enviarParaRevisao\(createAdminClient\(\), data\.id as string, user\.id\);\s*if \(!envio\.ok\) return \{ ok: false, id: data\.id, error: `\$\{envio\.erro\} O anúncio ficou salvo como rascunho\.` \};/);
  assert.match(corpo, /return \{ ok: true, id: data\.id, emRevisao: true \};/);
  assert.doesNotMatch(corpo, /avisarPedidosDoImovel|avisarBuscasDoImovel|avisarPublicacao/, "os avisos de anúncio no ar vão para a aprovação");
});

test("3 as acções da Central: admin com segundo fator, sem observador, porta conferida, decisão pelo banco", () => {
  assert.match(CENTRAL, /^"use server";/);
  for (const nome of ["aprovarAnuncioNaCentral", "devolverAnuncioNaCentral"]) {
    const corpo = corpoDe(CENTRAL, `export async function ${nome}(`);
    assert.match(corpo, /const quem = await quemDecide\(\);/, `${nome}: confere quem decide`);
    assert.match(corpo, /decidirRevisao\(/, `${nome}: decide pela função do banco`);
  }
  const quem = corpoDe(CENTRAL, "async function quemDecide(");
  assert.match(quem, /if \(!user \|\| !\(await ehAdmin\(supabase, user\.id\)\)\) return \{ ok: false, erro: "Sem permissão\." \};/);
  assert.match(quem, /const recusaQa = await recusaObservador\(user\.id\);/);
  assert.match(quem, /const recusaQa = await recusaObservador\(user\.id\);\s*if \(recusaQa\) return \{ ok: false, erro: recusaQa \};/, "o observador da QA recebe a recusa e não decide");
  const aprovar = corpoDe(CENTRAL, "export async function aprovarAnuncioNaCentral(");
  // Sem revisão à espera, a frase (Pista 3, #4617, A8: sem a guarda, um TypeError).
  // Asserção alterada (Gerente, 16/12, #4824: o verificador de português proíbe "à espera"; o texto diz "aguardando").
  assert.match(aprovar, /const revisao = await revisaoAEspera\(servico, propertyId\);\s*if \(!revisao\) return \{ ok: false, erro: "Este anúncio já não está aguardando revisão \(outra pessoa pode tê-lo decidido\)\." \};/);
  assert.match(aprovar, /const pr = await prontidaoDoImovel\(servico, revisao\.owner_id, propertyId\);/);
  assert.match(aprovar, /if \(!pr\?\.podePublicar\)/);
  assert.ok(aprovar.indexOf("prontidaoDoImovel(") < aprovar.indexOf("decidirRevisao("), "a porta confere antes de decidir");
  // ASSERÇÃO ALTERADA (E1450): a aprovação avisa pelo MESMO avisarPublicacao das outras portas, não pelos dois avisos
  // num try só (que calava as buscas quando os pedidos falhavam).
  assert.doesNotMatch(aprovar, /avisarPedidosDoImovel|avisarBuscasDoImovel/);
  for (const aviso of ["avisarPublicacao(propertyId)", 'registrarAtivacao(revisao.owner_id, "proprietario")', "garantirCartao("]) {
    assert.ok(aprovar.indexOf(aviso) > aprovar.indexOf("decidirRevisao("), `aprovar: ${aviso} depois de ir ao ar`);
  }
  const devolver = corpoDe(CENTRAL, "export async function devolverAnuncioNaCentral(");
  assert.match(devolver, /const v = validarDevolucao\(motivo\);\s*if \(!v\.ok\) return \{ ok: false, erro: v\.erro \};/);
  assert.ok(devolver.indexOf("validarDevolucao(") < devolver.indexOf("quemDecide()"), "sem motivo, nem chega a perguntar quem decide");
  // O servidor chama as duas funções da 0397 pelos nomes e argumentos.
  assert.match(SERVIDOR, /\.rpc\("enviar_anuncio_para_revisao", \{ p_property: propertyId, p_owner: ownerId \}\)/);
  assert.match(SERVIDOR, /\.rpc\("decidir_revisao_anuncio", \{\s*p_autor: e\.autorId,\s*p_property: e\.propertyId,\s*p_decisao: e\.decisao,\s*p_motivo: e\.motivo \?\? null,?\s*\}\)/);
});

test("4 o editor: Publicar no rascunho diz 'Enviado para revisão'", () => {
  const pub = corpoDe(EDITOR, "async function publish(");
  assert.match(pub, /const r = await saveSection\("publicar", false\);/);
  assert.match(pub, /if \(r === "revisao"\) setEnviadoAgora\(true\);\s*else if \(r\) setPublicadoAgora\(true\);/);
  assert.match(EDITOR, /data-testid="revisao-estado"/);
});
