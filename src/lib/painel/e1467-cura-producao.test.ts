/*
  E1467 — cura da ronda de prova das 12h em produção (12/12/2026). Os painéis fundidos hoje tinham falhas nomeadas:
   1. Ganhos sem entrada fixa: nem atalho do Início do proprietário, nem cartão em "Todas as ferramentas", nem item do
      menu. Agora as três portas levam ao mesmo caminho, /dashboard/ganhos.
   3. O Início do proprietário sem a estadia a chegar (o cartão da fatia 3 era só do morador).
   4. Meus imóveis: a área da foto como bloco cinzento cru. Com foto guardada, a foto; sem foto (ou se ela não abre), o
      substituto desenhado — nunca o cinzento vazio.
   5. A faixa crítica "Assinar contrato" no modo morador por um contrato em que a pessoa é a proprietária. O aviso de
      contrato leva o papel da pessoa nele; a faixa só mostra o do modo em uso.
  (O item 2, o dinheiro do mês, é o PR #4578, ainda por fundir — relatado no PR desta cura.)
  Vermelho antes, verde depois. Roda: node --test src/lib/painel/e1467-cura-producao.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";
import { checklistAntesDaEntrada, type EstadoChecklist } from "../estadia/estadia.ts";
import { ATALHOS_INICIO_DONO } from "./inicio-dono.ts";
import { folhas, menuDoPainel } from "../../config/menu-painel.ts";
import * as sino from "../notifications/sino.ts";
import { cartaoAChegar } from "./estadia-a-chegar.ts";

const RAIZ = new URL("../../../", import.meta.url);
const fonte = (p: string) => fonteSemComentarios(readFileSync(new URL(p, RAIZ), "utf8"));
// ASSERÇÃO ALTERADA (E1472, ponto 1): os Ganhos das ferramentas abrem na URL própria, dentro de Ferramentas — o mesmo
// caminho no Início, no menu e em Todas as ferramentas (a cura segue: sempre alcançável, um caminho só).
const GANHOS = "/dashboard/ferramentas/ganhos";

/* ── 1. Ganhos: as três portas fixas, o mesmo caminho ── */

test("C1a o Início do proprietário tem o atalho fixo de Ganhos (/dashboard/ganhos), com o ícone dele", () => {
  const g = ATALHOS_INICIO_DONO.find((a) => a.id === "ganhos");
  assert.ok(g, "falta o atalho de Ganhos");
  assert.equal(g.rotulo, "Ganhos");
  assert.equal(g.href, GANHOS);
  const comp = fonte("src/components/painel/inicio-dono.tsx");
  assert.match(comp, /const ICONE[^=]*= \{[^}]*\bganhos: Wallet\b[^}]*\}/);
  // ASSERÇÃO ALTERADA (E1471 F1): os atalhos são o conjunto da fonte única (5), na grelha de 5 colunas no computador.
  assert.match(comp, /data-testid="inicio-dono-atalhos"/);
  // ASSERÇÃO ALTERADA (E1471 F2): com 7 atalhos, as colunas saem de classesDaGrade (nenhum cartão sozinho na última linha).
  // ASSERÇÃO ALTERADA (cura da Pista 3, #4662): a grade conta os atalhos do contexto (sem casa, só as de decidir).
  assert.match(comp, /classesDaGrade\(atalhosDoInicio\(\{ temImovel \}\)\.length\)/);
});

// ASSERÇÃO ALTERADA (E1471 F1): o item de Ganhos do menu mora no grupo Ferramentas (o conjunto da fonte única), não em
// "Contratos e garantias" — uma entrada só, o mesmo caminho.
test("C1b o menu tem Ganhos no grupo Ferramentas, no modo proprietário e no modo morador (o mesmo caminho)", () => {
  for (const modo of ["owner", "tenant"] as const) {
    const menu = menuDoPainel({ temImovel: true, admin: false, estadiaAtiva: false, modo });
    const grupo = menu.find((i) => i.id === "ferramentas");
    assert.ok(grupo?.filhos, `modo ${modo}: achei o grupo Ferramentas`);
    const item = grupo.filhos.find((f) => f.id === "ganhos");
    assert.ok(item, `modo ${modo}: falta Ganhos no menu`);
    assert.equal(item.href, GANHOS);
    assert.equal(item.rotulo, "Ganhos");
    assert.equal(folhas(menu).filter((f) => f.href === GANHOS).length, 1, `modo ${modo}: uma entrada só no menu`);
  }
  // Sem imóvel, não há Ganhos (não é dono).
  assert.ok(!folhas(menuDoPainel({ temImovel: false, admin: false, estadiaAtiva: false })).some((f) => f.href === GANHOS));
});

// ASSERÇÃO ALTERADA (E1471 F1): o cartão de Ganhos vem da fonte única (config/ferramentas-dono.ts), que a página desenha.
test("C1c 'Todas as ferramentas' tem o cartão de Ganhos (link fixo, não depende de carga nenhuma)", () => {
  const dono = fonte("src/config/ferramentas-dono.ts");
  const i = dono.indexOf(`href: "${GANHOS}"`);
  assert.ok(i > 0, "falta Ganhos na fonte das ferramentas");
  assert.match(dono.slice(dono.lastIndexOf("{", i), i), /rotulo: "Ganhos"/);
  assert.equal(dono.split(`href: "${GANHOS}"`).length - 1, 1, "um só Ganhos");
  const f = fonte("src/app/(dashboard)/dashboard/ferramentas/page.tsx");
  // ASSERÇÃO ALTERADA (cura da Pista 3, #4662): a página filtra a fonte pela regra do contexto (ferramentasVisiveis).
  assert.match(f, /ferramentasVisiveis\(\{ temImovel \}\)\.filter\(\(f\) => f\.grupo === g\.id\)/);
  assert.doesNotMatch(f, new RegExp(`href: "${GANHOS}"`), "nenhum cartão de Ganhos à parte na página");
});

/* ── 3. A estadia a chegar também no Início do proprietário ── */

const estado = (o: Partial<EstadoChecklist> = {}): EstadoChecklist => ({
  assinadoProprietario: true,
  assinadoInquilino: true,
  primeiroPagamento: true,
  primeiroPagamentoRegistrado: true,
  caucao: "recebida",
  conferencia: { estado: null, prazo: null },
  ocupantes: { preenchidos: 1, previstos: 1 },
  instrucoesPublicadas: false,
  ...o,
});

test("C3a o cartão do proprietário: a contagem dita do lado dele e as instruções de chegada como linha", () => {
  const c = cartaoAChegar({
    dias: 12,
    inicio: "2027-02-10",
    numeroContrato: "VN-CT-ABCD1234",
    assinadoPelasDuas: true,
    valorEntrada: 8450,
    valorCaucao: 4100,
    checklist: checklistAntesDaEntrada(estado(), "proprietario"),
    papel: "proprietario",
  });
  assert.ok(c);
  assert.equal(c.titulo, "A próxima estadia começa em 12 dias");
  assert.equal(c.quando, "Entrada em 10 de fevereiro");
  assert.deepEqual(c.linhas.map((l) => l.id), ["entrada", "caucao", "conferencia", "instrucoes"]);
  const instr = c.linhas.find((l) => l.id === "instrucoes")!;
  assert.equal(instr.rotulo, "Instruções de chegada");
  assert.equal(instr.feito, false);
  assert.equal(instr.detalhe, "Ainda não preenchidas.");
  const um = cartaoAChegar({ dias: 1, inicio: "2027-02-10", numeroContrato: "X", assinadoPelasDuas: false, valorEntrada: null, valorCaucao: 0, checklist: checklistAntesDaEntrada(estado(), "proprietario"), papel: "proprietario" });
  assert.equal(um?.titulo, "A próxima estadia começa amanhã");
  const hoje = cartaoAChegar({ dias: 0, inicio: "2027-02-10", numeroContrato: "X", assinadoPelasDuas: false, valorEntrada: null, valorCaucao: 0, checklist: checklistAntesDaEntrada(estado(), "proprietario"), papel: "proprietario" });
  assert.equal(hoje?.titulo, "A próxima estadia começa hoje");
});

test("C3b o morador continua igual (sem a linha das instruções, a contagem dele)", () => {
  const c = cartaoAChegar({ dias: 12, inicio: "2027-02-10", numeroContrato: "X", assinadoPelasDuas: true, valorEntrada: null, valorCaucao: 0, checklist: checklistAntesDaEntrada(estado(), "inquilino") });
  assert.equal(c?.titulo, "A sua estadia começa em 12 dias");
  assert.ok(!c?.linhas.some((l) => l.id === "instrucoes"));
});

test("C3c o servidor monta o cartão para as duas partes; o do dono com as instruções que ele já publicou", () => {
  const s = fonte("src/lib/data/estadia.ts");
  assert.match(s, /if \(topo\.fase === "antes" && topo\.dias != null && periodo\.inicio && !lConfs\.error\) \{/);
  assert.doesNotMatch(s, /papel === "inquilino" && topo\.fase === "antes" && topo\.dias != null/);
  assert.ok(s.includes("instrucoesPublicadas: papel === \"proprietario\" ? instrucoesPreenchidas(instrucoes) : false,"));
  assert.match(s, /instrucoesPreenchidas\(instrucoes\) : false,\s*\}\),\s*papel,\s*\}\);/, "o papel vai para o cartão");
});

test("C3d o Início do proprietário mostra o cartão (só as estadias em que a pessoa é a dona), logo depois do bloco do dono", () => {
  const v = fonte("src/app/(dashboard)/dashboard/visao-geral-client.tsx");
  const ramo = v.slice(v.indexOf('if (mode === "owner" && !demo && inicioDono) {'), v.indexOf('if (mode !== "owner" && !demo) {'));
  assert.ok(ramo.length > 0, "achei o ramo do Início do dono");
  const i = ramo.indexOf('<CartaoEstadiaAChegar estadias={estadiasDoModo(estadias, "owner")} className="mt-6" />');
  assert.ok(i > 0, "falta o cartão da estadia a chegar no Início do dono");
  assert.ok(i > ramo.indexOf("<InicioDono "), "o cartão vem depois do bloco do dono");
  assert.ok(i < ramo.indexOf("<ConviteFotoPerfil"), "e antes do convite da foto");
});

/* ── 4. A foto do cartão de Meus imóveis: nunca o cinzento cru ── */

const MEUS = fonte("src/app/(dashboard)/dashboard/imoveis/imoveis-client.tsx");
const CARTAO = MEUS.slice(MEUS.indexOf('data-testid="meu-anuncio"'), MEUS.indexOf('data-testid="anuncio-rodape"'));

test("C4a sem foto guardada, a área da foto mostra o substituto desenhado (a casa da Viva), com o convite no corpo", () => {
  assert.match(MEUS, /import \{ IlustracaoViva \} from "@\/components\/ilustracoes\/ilustracao-viva";/);
  const i = CARTAO.indexOf("{!temFoto && (");
  assert.ok(i > 0 && i < CARTAO.indexOf('<div className="flex flex-1 flex-col">'), "o substituto mora no lugar da foto");
  const bloco = CARTAO.slice(i, CARTAO.indexOf(")}", i));
  assert.match(bloco, /data-testid="meu-anuncio-sem-foto"/);
  assert.match(bloco, /<IlustracaoViva nome="anunciar"/);
  assert.doesNotMatch(bloco, /bg-surface-2/, "o substituto não é o cinzento");
  // O convite segue no corpo do cartão.
  assert.match(CARTAO, /data-testid="cartao-sem-fotos"[^>]*>\s*\{SEM_FOTOS_AINDA\}/);
});

test("C4b com foto guardada que não abre, o cartão troca o cinzento 'Foto indisponível' pelo substituto desenhado", () => {
  const b = fonte("src/components/brand-image.tsx");
  assert.match(b, /substituto\?: React\.ReactNode;/);
  const falha = b.slice(b.indexOf('tentativa === "falhou" ? ('), b.indexOf("<Image\n", b.indexOf('tentativa === "falhou" ? (')));
  assert.match(falha, /\{substituto \?\? <ImageOff className="h-6 w-6" aria-hidden \/>\}/, "o substituto entra no estado de falha (sem ele, o ícone de sempre)");
  assert.match(falha, /data-testid="foto-indisponivel"/);
  const foto = CARTAO.slice(CARTAO.indexOf('data-testid="meu-anuncio-foto"'), CARTAO.indexOf("<SelosFoto"));
  assert.match(foto, /<BrandImage[\s\S]*substituto=\{<IlustracaoViva nome="anunciar"/);
});

/* ── 5. A faixa crítica só mostra o aviso do modo em uso ── */

type Aviso = sino.AvisoTela;
const aviso = (o: Partial<Aviso>): Aviso => ({
  id: "a1",
  evento: "contract_status",
  prioridade: "critico",
  titulo: "Assinar contrato",
  url: "/dashboard/contratos/11111111-1111-4111-8111-111111111111",
  criado_em: "2026-12-12T10:00:00Z",
  lido_em: null,
  resolvido_em: null,
  ref_id: "11111111-1111-4111-8111-111111111111",
  ...o,
});

test("C5a o aviso de contrato leva o papel da pessoa nele (lido do banco com a situação real)", () => {
  const comPapel = (sino as Record<string, unknown>).comPapelDoContrato as typeof sino.comPapelDoContrato;
  assert.equal(typeof comPapel, "function", "falta comPapelDoContrato");
  const situacao: sino.SituacaoDosContratos = {
    assinarPendente: new Set(["11111111-1111-4111-8111-111111111111"]),
    aditivoAberto: new Set(),
    papelNoContrato: new Map([["11111111-1111-4111-8111-111111111111", "proprietario"]]),
  };
  const [a, outro] = comPapel([aviso({}), aviso({ id: "a2", evento: "mensagem_nova", ref_id: null, url: null })], situacao);
  assert.equal(a.papel, "proprietario");
  assert.equal(outro.papel, undefined, "aviso que não é de contrato fica sem papel");
  // Sem situação (leitura falhou): nada muda.
  assert.deepEqual(comPapel([aviso({})], null), [aviso({})]);
});

test("C5b criticosDoModo: no modo morador, o 'Assinar contrato' do dono não aparece; no modo dono, sim", () => {
  const doModo = (sino as Record<string, unknown>).criticosDoModo as typeof sino.criticosDoModo;
  assert.equal(typeof doModo, "function", "falta criticosDoModo");
  const dono = aviso({ id: "d", papel: "proprietario" });
  const morador = aviso({ id: "m", papel: "inquilino" });
  const semPapel = aviso({ id: "s", evento: "visita_pedida", ref_id: null });
  assert.deepEqual(doModo([dono, morador, semPapel], "tenant").map((a) => a.id), ["m", "s"]);
  assert.deepEqual(doModo([dono, morador, semPapel], "owner").map((a) => a.id), ["d", "s"]);
});

test("C5c a situação lê o papel da pessoa em cada contrato; a rota anota os avisos; a faixa filtra pelo modo do topo", () => {
  const sit = fonte("src/lib/notifications/situacao-contratos.ts");
  assert.match(sit, /papelNoContrato\.set\(c\.id, c\.tenant_id === userId \? "inquilino" : "proprietario"\)/);
  const telas = fonte("src/lib/data/avisos-telas.ts");
  assert.match(telas, /conferidos = comPapelDoContrato\(resolvidosNaPratica\(avisos, situacao, new Date\(\)\.toISOString\(\)\), situacao\);/);
  const faixa = fonte("src/components/painel/sino-avisos.tsx");
  const f = faixa.slice(faixa.indexOf("export function FaixaCritico("));
  assert.match(f, /^export function FaixaCritico\(\{ pathname, modo \}: \{ pathname: string; modo: "owner" \| "tenant" \}\)/);
  assert.match(f, /const criticos = criticosDoModo\(s\.criticos, modo\);\s*const c = criticos\[0\];/);
  assert.match(f, /const mais = criticos\.length - 1;/);
  const shell = fonte("src/components/layout/dashboard-shell.tsx");
  assert.match(shell, /<FaixaCritico pathname=\{pathname\} modo=\{mode === "owner" \? "owner" : "tenant"\} \/>/);
});
