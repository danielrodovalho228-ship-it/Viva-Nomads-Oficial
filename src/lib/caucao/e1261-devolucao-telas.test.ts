/*
  E1261 PR 4 — peças 8 a 11, a parte pura (ESPEC-E1261 v21, 10.1 e 10.11, os textos do lote 30, letra a letra; casos V1 a V8,
  D15, D16, D21). O formulário sem valor escrito, os estados com devolução, a lista das devoluções e a linha da devolução
  parcial; o que cada papel vê.
  Roda: node --test src/lib/caucao/e1261-devolucao-telas.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { brl } from "./devolucao-maquina.ts";

const T = (await import("./devolucao-itens.ts").catch(() => ({}))) as Record<string, unknown>;
const fn = <P>(n: string) => {
  assert.equal(typeof T[n], "function", `${n} existe`);
  return T[n] as (p: P) => string;
};
type V = Record<string, unknown>;
const view = (o: V = {}): V => ({ papel: "dono", caucao: 1000, devolvido: 0, descontos: 0, indiscutivel: 1000, valorDevido: 1000, conta: "liberacao", falta: 1000, devolverAte: "2026-12-31", lista: [], aguardando: null, ...o });

test("o formulário (lote 30, 1), letra a letra", () => {
  assert.equal(T.TITULO_DO_REGISTO, "Registrar a devolução");
  assert.equal(fn<{ falta: number }>("rotuloDoValorAgora")({ falta: 700 }), `Valor a devolver agora: ${brl(700)}`);
  assert.deepEqual([T.CAMPO_DA_DATA, T.CAMPO_DO_MEIO], ["Data da devolução", "Meio"]);
  assert.equal(fn<{ falta: number }>("botaoDoRegisto")({ falta: 700 }), `Registrar a devolução de ${brl(700)}`);
  assert.equal(fn<{ falta: number; data: string; meio: string }>("textoConfirmarRegisto")({ falta: 700, data: "2026-12-10", meio: "pix" }), `Registrar a devolução de ${brl(700)}, feita em 10/12/2026, por Pix? O morador vai confirmar se recebeu.`);
});

test("a conta do formulário, por estado; o 'menos já devolvidos' só aparece com devolvido nas duas primeiras (D15, D16)", () => {
  const c = (o: V) => (T.textoDaConta as (v: V) => string)(view(o));
  assert.equal(c({}), `A caução inteira, ${brl(1000)}.`);
  assert.equal(c({ devolvido: 300, falta: 700 }), `A caução inteira, ${brl(1000)}, menos ${brl(300)} já devolvidos.`);
  assert.equal(c({ conta: "descontos", descontos: 400, falta: 600 }), `Caução de ${brl(1000)}, menos ${brl(400)} de descontos.`);
  assert.equal(c({ conta: "descontos", descontos: 400, devolvido: 100, falta: 500 }), `Caução de ${brl(1000)}, menos ${brl(400)} de descontos, menos ${brl(100)} já devolvidos.`);
  assert.equal(c({ conta: "disputa", indiscutivel: 500, devolvido: 0, falta: 500, valorDevido: null }), `A parte que ninguém discute, ${brl(500)}, menos ${brl(0)} já devolvidos. O resto depende da disputa.`);
  assert.equal(c({ conta: "acordo", valorDevido: 900, devolvido: 500, falta: 400 }), `O total do acordo, ${brl(900)}, menos ${brl(500)} já devolvidos.`);
  assert.equal(c({ conta: "resultado", valorDevido: 800, devolvido: 0, falta: 800 }), `O total do resultado, ${brl(800)}, menos ${brl(0)} já devolvidos.`);
});

test("os estados com devolução (lote 30, 2; V5, V6): o já devolvido aos dois; a parte indiscutível devolvida; o 'falta devolver' só no dono, com o valor fixado", () => {
  const l = (o: V) => (T.linhasDoEstado as (v: V) => string[])(view(o));
  assert.deepEqual(l({}), [`Falta devolver: ${brl(1000)}, até 31/12/2026.`], "o dono, sem devolução ainda");
  assert.deepEqual(l({ papel: "morador" }), [], "o morador não lê o 'falta devolver'");
  assert.deepEqual(l({ conta: "descontos", descontos: 400, devolvido: 300, falta: 300 }), [`Já devolvido: ${brl(300)} de ${brl(1000)}.`, `Falta devolver: ${brl(300)}, até 31/12/2026.`], "V6");
  assert.deepEqual(l({ papel: "morador", conta: "descontos", descontos: 400, devolvido: 300, falta: 300 }), [`Já devolvido: ${brl(300)} de ${brl(1000)}.`]);
  assert.deepEqual(l({ conta: "disputa", indiscutivel: 500, devolvido: 500, falta: 0, valorDevido: null }), [`Já devolvido: ${brl(500)} de ${brl(1000)}.`, `A parte que ninguém discute já foi devolvida. O resto, ${brl(500)}, depende da disputa.`], "V5: e sem o 'falta devolver' (o valor não está fixado)");
  assert.deepEqual(l({ conta: "disputa", indiscutivel: 0, devolvido: 0, falta: 0, valorDevido: null }), [], "V2: a parte indiscutível a zero, a frase não aparece");
});

test("o formulário só aparece ao dono, com valor a devolver e nenhuma devolução à espera (V1, V8)", () => {
  const m = (o: V) => (T.mostraFormulario as (v: V) => boolean)(view(o));
  assert.equal(m({}), true);
  assert.equal(m({ falta: 0 }), false, "V1: nada a devolver, sem botão");
  assert.equal(m({ aguardando: { valor: 300 } }), false, "V8: uma devolução à espera do morador");
  assert.equal(m({ papel: "morador" }), false);
});

test("a lista das devoluções (lote 30, 4; D21): uma linha por devolução e o total; o estado é o rótulo do E1248 sem 'com descontos'", () => {
  assert.equal(fn<{ k: number; valor: number; data: string; meio: string; estado: string }>("linhaDaLista")({ k: 2, valor: 300, data: "2026-12-10", meio: "transferencia", estado: "devolução confirmada pelo morador" }), `Devolução 2: ${brl(300)}, em 10/12/2026, por transferência · devolução confirmada pelo morador`);
  assert.equal(fn<{ total: number; caucao: number }>("linhaDoTotalDevolvido")({ total: 600, caucao: 1000 }), `Total devolvido: ${brl(600)} de ${brl(1000)}.`);
  assert.equal(fn<string>("estadoDaLinha")("devolução com descontos confirmada pelo morador"), "devolução confirmada pelo morador");
});

test("a linha da devolução parcial, no cartão com uma devolução à espera (lote 30, 6; V8)", () => {
  assert.equal(fn<{ aberto: number }>("linhaDaDevolucaoParcial")({ aberto: 200 }), `Esta devolução é uma parte da caução: depois dela, ficam ${brl(200)} em aberto.`);
  const a = (o: V) => (T.abertoDepoisDaEspera as (v: V) => number | null)(view(o));
  assert.equal(a({ conta: "acordo", valorDevido: 900, devolvido: 500, aguardando: { valor: 200 } }), 200, "o acordo de 900: 500 + 200, ficam 200");
  assert.equal(a({ conta: "acordo", valorDevido: 900, devolvido: 500, aguardando: { valor: 400 } }), null, "a que completa não é parcial");
  assert.equal(a({ conta: "disputa", valorDevido: null, devolvido: 0, aguardando: { valor: 500 } }), 500, "com a disputa aberta: a caução menos o devolvido");
});

test("'Não recebi este valor' e a linha da fronteira (10.1; V7)", () => {
  assert.equal(T.BOTAO_NAO_RECEBI, "Não recebi este valor");
});

import { readFileSync, existsSync } from "node:fs";
const ler = (p: string) => (existsSync(p) ? readFileSync(p, "utf8") : "");

test("o componente: os textos do lote 30 pela fonte única; o regime antigo fica com o de hoje; a fronteira só no regime dos itens (V7)", () => {
  const c = ler("src/components/documentos/documentos-contrato.tsx");
  for (const n of ["TITULO_DO_REGISTO", "rotuloDoValorAgora", "textoDaConta", "CAMPO_DA_DATA", "CAMPO_DO_MEIO", "botaoDoRegisto", "textoConfirmarRegisto", "linhasDoEstado", "linhaDaLista", "linhaDoTotalDevolvido", "linhaDaDevolucaoParcial", "abertoDepoisDaEspera", "mostraFormulario", "BOTAO_NAO_RECEBI", "LINHA_DA_FRONTEIRA"]) assert.ok(c.includes(n), n);
  assert.match(c, /itens \? BOTAO_NAO_RECEBI : "Não recebi \/ discordo"/, "V7: o botão novo só no regime dos itens; o de hoje fica");
  assert.match(c, /\{itens && <p[^>]*data-testid="devolucao-fronteira">\{LINHA_DA_FRONTEIRA\}<\/p>\}/, "a linha da fronteira só no regime dos itens, acima dos botões");
  assert.ok(c.indexOf('data-testid="devolucao-fronteira"') < c.indexOf("{contestando ? \"Enviar a contestação\""), "a fronteira vem antes dos botões");
  for (const id of ["devolucao-itens-estado", "devolucao-itens-lista", "devolucao-itens-form", "devolucao-itens-valor", "devolucao-itens-conta", "devolucao-itens-registrar", "devolucao-itens-confirmar", "devolucao-itens-voltar", "devolucao-parcial"]) assert.ok(c.includes(`"${id}"`), id);
  assert.match(c, /registrarDevolucaoCaucao\(\{ contratoId, valorDevolvido: view\.falta,/, "manda o devido; o servidor recalcula (D14)");
  // ASSERÇÃO ALTERADA (vistoria em tudo, decisão do Daniel de 13/12): o texto diz fotos da vistoria.
  assert.ok(c.includes('Com desconto, explique os motivos ao morador (com fotos da vistoria) pela conversa antes de registrar.'), "o formulário de hoje fica, para o regime antigo");
});

test("a leitura no servidor, com a chave dentro, para as duas partes; as duas páginas passam-na aos componentes", () => {
  const d = ler("src/lib/data/devolucao-itens-dados.ts");
  assert.match(d, /import "server-only"/);
  assert.match(d, /CAUCAO_PRAZOS_ATIVA/);
  assert.match(d, /contaDaCaucaoNosItens/, "o regime antigo fica de fora (a conta devolve null)");
  assert.match(ler("src/app/(dashboard)/dashboard/contratos/page.tsx"), /devolucaoNosItensDosContratos\(ids, "dono"\)/);
  assert.match(ler("src/app/(dashboard)/dashboard/contratos/contratos-client.tsx"), /itens=\{devolucao \?\? null\}/);
  assert.match(ler("src/app/(dashboard)/dashboard/locacoes/page.tsx"), /devolucaoNosItensDosContratos\([^;]*"morador"\)/);
  assert.match(ler("src/app/(dashboard)/dashboard/locacoes/locacoes-client.tsx"), /<DevolucaoCaucaoInquilino acerto=[^>]*itens=/);
});

// ——— Peça 13 (lote 39; ORDEM-DUET 1449): o cartão encerrado sem devolução, para os dois papéis ———
test("lote 39: o cartão encerrado sem devolução, letra a letra — o título e o corpo por origem", () => {
  assert.equal(T.TITULO_ENCERRADA_SEM_DEVOLUCAO, "Caução encerrada sem devolução");
  const corpo = fn<"descontos" | "acordo" | "vistoriador" | "juizado">("textoEncerradaSemDevolucao");
  const fim = " O termo de encerramento está nos documentos do contrato.";
  assert.equal(corpo("descontos"), `Os descontos cobrem toda a caução: não há valor a devolver.${fim}`);
  assert.equal(corpo("acordo"), `Pelo acordo entre as partes, não há valor a devolver.${fim}`);
  assert.equal(corpo("vistoriador"), `Pelo resultado do vistoriador parceiro, não há valor a devolver.${fim}`);
  assert.equal(corpo("juizado"), `Pelo resultado do Juizado Especial, não há valor a devolver.${fim}`);
  for (const o of ["descontos", "acordo", "vistoriador", "juizado"] as const) assert.doesNotMatch(corpo(o), /R\$ 0,00/);
});

test("lote 39: a origem do zero — só com a caução fechada e o valor devido zero; com o fim da disputa, a saída dele", () => {
  const origem = T.origemDoZero as (p: { devolvida: boolean; valorDevido: number | null; fim: { saida: string; valor: number } | null }) => string | null;
  assert.equal(typeof origem, "function");
  assert.equal(origem({ devolvida: true, valorDevido: 0, fim: null }), "descontos");
  for (const s of ["acordo", "vistoriador", "juizado"]) assert.equal(origem({ devolvida: true, valorDevido: 0, fim: { saida: s, valor: 0 } }), s);
  assert.equal(origem({ devolvida: false, valorDevido: 0, fim: null }), null, "aberta: não é este cartão");
  assert.equal(origem({ devolvida: true, valorDevido: 700, fim: null }), null, "fechada com devolução: o cartão de hoje");
  assert.equal(origem({ devolvida: true, valorDevido: 0.001, fim: null }), "descontos", "pelos centavos");
  assert.equal(origem({ devolvida: true, valorDevido: null, fim: null }), null);
});

test("lote 39: o componente — o cartão sem devolução nos dois papéis, no lugar da frase '{valor} devolvidos em {data}', antes dela", () => {
  const c = ler("src/components/documentos/documentos-contrato.tsx");
  assert.ok(c.includes("TITULO_ENCERRADA_SEM_DEVOLUCAO") && c.includes("textoEncerradaSemDevolucao"));
  const dono = c.slice(c.indexOf("export function DevolucaoCaucaoDono"), c.indexOf("export function DevolucaoCaucaoInquilino"));
  const morador = c.slice(c.indexOf("export function DevolucaoCaucaoInquilino"), c.indexOf("export function ConfirmarPagamentos"));
  for (const [nome, s] of [["dono", dono], ["morador", morador]] as const) {
    const k = s.indexOf("<EncerradaSemDevolucao");
    assert.ok(k > 0, `${nome}: o cartão sem devolução`);
    assert.ok(k < s.indexOf("Caução: "), `${nome}: antes da frase dos devolvidos`);
  }
  assert.ok(c.includes('data-testid="devolucao-encerrada-sem-devolucao"'));
});
