/*
  Prompt 61-A — "Estadia confirmada", horários e local na página da estadia, "Como funcionam as avaliações".
  Roda: node --test src/lib/estadia/confirmacao.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { HREF_CONFIRMADA, TEXTO_CONFIRMADA, TITULO_CONFIRMADA, proximosPassos } from "./confirmacao.ts";
import { montarLinhaDoTempo } from "../estadia-linha-tempo.ts";
import { MINUTOS_ADITIVO_RECEM_ASSINADO, aditivoEmTela } from "./aditivo-em-tela.ts";
import { REGRAS_AVALIACOES, TITULO_COMO_FUNCIONAM, linhaAutorAvaliacao } from "../avaliacoes-exibicao.ts";
import { TEXTO_PROIBIDO } from "../estilo/estilo-padrao.test.ts";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";

const SRC = new URL("../../", import.meta.url).pathname;
const ler = (p: string) => readFileSync(SRC + p, "utf8");
const PERIODO = { inicio: "2026-11-13", fim: "2027-02-10", checkinAfter: "14:00" };

test("confirmação: textos exatos, sem exclamação nem festa", () => {
  assert.equal(TITULO_CONFIRMADA, "Estadia confirmada");
  assert.equal(TEXTO_CONFIRMADA, "Contrato assinado pelos dois lados.");
  assert.equal(HREF_CONFIRMADA("c1"), "/dashboard/estadia/c1/confirmada");
  const pagina = ler("app/(dashboard)/dashboard/estadia/[contratoId]/confirmada/page.tsx");
  assert.doesNotMatch(fonteSemComentarios(pagina), /!["<\s]|confete|parab[ée]ns|🎉/i);
  for (const t of [TITULO_CONFIRMADA, TEXTO_CONFIRMADA]) assert.doesNotMatch(t, TEXTO_PROIBIDO);
});

test("confirmação: o próximo passo é a Caução e a conferência de entrada, cada uma com o prazo", () => {
  // E1238 (ORDEM-DUET 1207, asserção alterada): o prazo vem pronto do servidor (prazoEntradaEm), não da hora do anúncio.
  assert.deepEqual(proximosPassos({ ...PERIODO, prazoEntradaEm: "2026-11-15T17:00:00.000Z" }, "pendente"), [
    { chave: "caucao", rotulo: "Caução", prazo: "até a entrada, em 13/11/2026" },
    // ASSERÇÃO ALTERADA (vistoria em tudo, decisão do Daniel de 13/12): o passo diz Vistoria de entrada.
    { chave: "conferencia", rotulo: "Vistoria de entrada", prazo: "até 15/11 às 14:00, horário de Brasília" },
  ]);
  assert.deepEqual(proximosPassos(PERIODO, "recebida").map((p) => p.chave), ["conferencia"], "Caução já recebida não é passo");
  assert.deepEqual(proximosPassos(PERIODO, "dispensada").map((p) => p.chave), ["conferencia"], "seguro-fiança: sem Caução");
  const sem = proximosPassos({ inicio: null, fim: null }, "pendente");
  assert.equal(sem[0].prazo, "até a entrada, data a definir");
  assert.equal(sem[1].prazo, "a definir, com a data de entrada");
});

test("confirmação: só depois das duas assinaturas e uma vez (a segunda assinatura leva à tela; o aviso de quem assinou antes também)", () => {
  const pagina = ler("app/(dashboard)/dashboard/estadia/[contratoId]/confirmada/page.tsx");
  assert.match(pagina, /if \(!e\.assinadoPorAmbos\) redirect\(HREF_ESTADIA\(e\.id\)\)/);
  assert.equal((pagina.match(/variant="primary"/g) ?? []).length, 1, "um primário só");
  assert.match(pagina, /Ver a página da estadia/);
  const form = ler("components/contrato/assinar-contrato.tsx");
  assert.match(form, /if \(r\.ambos\) \{\s*router\.push\(HREF_CONFIRMADA\(contratoId\)\);/);
  const acao = ler("lib/data/contrato-assinar-actions.ts");
  assert.match(acao, /return \{ ok: true, aviso, ambos: outraJaAssinou \};/);
  assert.match(acao, /pushUrl: outraJaAssinou \? HREF_CONFIRMADA\(c\.id\)/);
  assert.match(acao, /pushUrl: HREF_CONFIRMADA\(c\.id\),/);
  // Acessível pela página da estadia depois das duas assinaturas.
  const estadia = ler("app/(dashboard)/dashboard/estadia/[contratoId]/page.tsx");
  assert.match(estadia, /\{e\.assinadoPorAmbos && \(\s*<Link href=\{HREF_CONFIRMADA\(e\.id\)\}/);
});

// E1230 (ORDENS-DUET 1207 e 1300; asserção alterada): a hora de entrada vem das instruções do contrato (o leitor único,
// a mesma da âncora do E1238), com a porta das duas assinaturas; a saída não tem hora.
test("página da estadia: a hora de entrada das instruções do contrato na linha do tempo; a saída a combinar", () => {
  const [entrada, , saida] = montarLinhaDoTempo(PERIODO);
  assert.equal(entrada.titulo, "Entrada");
  assert.equal(entrada.horario, "a partir das 14:00, horário de Brasília");
  assert.equal(saida.titulo, "Saída");
  assert.equal(saida.horario, "horário a combinar com o proprietário");
  const estadia = ler("app/(dashboard)/dashboard/estadia/[contratoId]/page.tsx");
  assert.match(estadia, /checkinAfter: e\.periodo\.checkinAfter \?\? null,/);
  assert.doesNotMatch(estadia, /checkoutBefore/);
  // e.periodo vem do leitor único (periodoComPrazos: horaParaQuemVe sobre a hora da janela) — nunca das colunas do anúncio.
  assert.match(ler("lib/estadia/estadia.ts"), /return \{ \.\.\.p, checkinAfter: horaEntrada \};/);
  // ASSERÇÃO ALTERADA (Zeus, item 4): a linha do tempo recebe também as ligações das vistorias (hrefPorEtapa); as
  // etapas continuam as do leitor único, e nenhuma outra hora entra pela página.
  assert.match(estadia, /<LinhaDoTempoEstadia etapas=\{etapas\} semMensagens hrefPorEtapa=\{hrefsDaVistoriaNaEstadia\([^)]*\)\} \/>/);
});

test("página da estadia: endereço exato só com o contrato assinado pelas duas partes; antes, região aproximada", () => {
  const estadia = ler("app/(dashboard)/dashboard/estadia/[contratoId]/page.tsx");
  // §29, fatia 4: o local lê-se no lote do carregarEstadia, a pedido da página, com a mesma regra das duas assinaturas.
  assert.match(estadia, /await carregarEstadia\(contratoId, new Date\(\), \{ local: true \}\)/);
  assert.match(ler("lib/data/estadia.ts"), /localDoImovel\(c\.property_id, !!c\.assinado_proprietario_em && !!c\.assinado_inquilino_em\)/);
  assert.match(ler("lib/data/estadia-local.ts"), /endereco: contratada \? enderecoDaVisita\(\{ \.\.\.p, exact_address: exato \}\) : null/);
  assert.match(ler("lib/data/estadia-local.ts"), /const exato = contratada\s*\?/, "o endereço exato só é lido com as duas assinaturas");
  const bloco = ler("components/estadia/local-estadia.tsx");
  assert.match(bloco, /approximate=\{!exato\}/);
  assert.match(bloco, /proximidades/);
  assert.match(ler("lib/data/estadia-local.ts"), /proximidadesDoImovel\(/, "a mesma lista do bloco do Prompt 37");
});

test("aditivo recém-assinado fica no painel por alguns minutos (a confirmação não some com o refresh)", () => {
  const agora = new Date("2026-10-23T15:00:00Z");
  const assinado = (min: number) => ({ id: `a${min}`, status: "assinado", assinadoEm: new Date(agora.getTime() - min * 60_000).toISOString() });
  assert.equal(aditivoEmTela([assinado(2), { id: "p", status: "aceito", assinadoEm: null }], agora)?.id, "p", "o aberto vem primeiro");
  assert.equal(aditivoEmTela([assinado(2)], agora)?.id, "a2");
  assert.equal(aditivoEmTela([assinado(MINUTOS_ADITIVO_RECEM_ASSINADO + 1)], agora), undefined, "depois disso, só no histórico");
  assert.equal(aditivoEmTela([{ id: "r", status: "recusado", assinadoEm: null }], agora), undefined);
  assert.match(ler("app/(dashboard)/dashboard/estadia/[contratoId]/page.tsx"), /const aberto = aditivoEmTela\(e\.aditivos\);/);
});

test("avaliações: 'Como funcionam as avaliações' com as regras do servidor; quem avaliou com cidade e ano", () => {
  assert.equal(TITULO_COMO_FUNCIONAM, "Como funcionam as avaliações");
  assert.equal(REGRAS_AVALIACOES[0], "Só avalia quem morou no imóvel, com contrato assinado pela Viva.");
  assert.equal(REGRAS_AVALIACOES[2], "A avaliação é publicada depois que os dois avaliam, ou 14 dias depois do fim da estadia.");
  assert.equal(linhaAutorAvaliacao({ cidade: "Uberlândia", desde: "2025-03-14T10:00:00Z" }), "Uberlândia · na Viva desde 2025");
  assert.equal(linhaAutorAvaliacao({ cidade: "", desde: "2024-01-02T00:00:00Z" }), "na Viva desde 2024");
  assert.equal(linhaAutorAvaliacao({ cidade: null, desde: null }), null);
  const reviews = ler("components/property/reviews.tsx");
  assert.equal((reviews.match(/<ComoFuncionamAvaliacoes \/>/g) ?? []).length, 2, "com e sem avaliações");
  assert.match(reviews, /data-testid="avaliacao-autor"/);
  // Grupo 6 da página nova: no exemplo, o link leva a zona de regra da medida por bloco (vazia na página de hoje).
  assert.match(ler("components/property/avaliacoes-exemplo.tsx"), /<ComoFuncionamAvaliacoes zona=\{zonaRegra\} \/>/);
  const folha = ler("components/avaliacoes/como-funcionam-avaliacoes.tsx");
  assert.match(folha, /gatilho\.current\?\.focus\(\)/, "Esc fecha e o foco volta ao link");
  for (const r of REGRAS_AVALIACOES) assert.doesNotMatch(r, TEXTO_PROIBIDO);
});
