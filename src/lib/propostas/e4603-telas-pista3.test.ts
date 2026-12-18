/*
  Pista 3, mordida do #4603 (Proposta e contrato, fatia 1), as telas. Renderiza a proposta-detalhe e a montagem REAIS
  (e4603-harness/tela.mjs, dublês só nas bordas) e mata os mutantes que o P1–P8 deixavam vivos:
    T1  proposta fechada (aceita) com a vez de quem vê: sem pílula do prazo, sem "A oferta", sem "A sua proposta era";
    T2  na 3.ª versão, "a sua proposta era" é a ÚLTIMA de quem vê (a 2.ª), não a 1.ª;
    T3  o resumo do aceite: caução 0 ou negativa = sem caução;
    T4  a montagem: o pedido só com ocupantes aparece ("1 pessoa", no singular); o portão do documento e o dos termos
        falam ANTES de abrir a prévia; "Voltar e ajustar" fecha a prévia.
  Roda: node --test src/lib/propostas/e4603-telas-pista3.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { register } from "node:module";
import { pathToFileURL } from "node:url";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";

register(pathToFileURL("src/lib/propostas/e4603-harness/tela.mjs"));
const { renderToStaticMarkup } = await import("react-dom/server");
const { createElement } = await import("react");
const { calcularTotais } = await import("./regras.ts");
const T = await import("./telas-proposta.ts");
const { PropostaDetalhe } = await import("../../app/(dashboard)/dashboard/propostas/[id]/proposta-detalhe.tsx");
const { MontagemProposta } = await import("../../app/(dashboard)/dashboard/orcamentos/nova/montagem-proposta.tsx");

const BASE = {
  valorBase: 3000, descontoPct: 0, descontoValor: 0, motivoDesconto: null, descontoEstadiaPct: 0, meses: 6, dias: 180,
  dataEntrada: "2027-01-20", condominio: 450, consumo: 200, limpezasMes: 0, valorLimpeza: 0, taxaPet: 0, limpezaUnica: 0,
};
const texto = (html: string) => html.replace(/<[^>]+>/g, " ").replace(/&amp;/g, "&").replace(/&#x27;|&#39;/g, "'").replace(/\s+/g, " ").trim();
const v = (n: number, autor: "owner" | "tenant", valorBase: number) => {
  const termos = { ...BASE, valorBase };
  return { versao: n, autor, termos, totais: calcularTotais(termos as never), pessoas: 1, mensagem: null, criadaEm: "2026-12-01T12:00:00Z", mudou: [] };
};
const emHoras = (h: number) => new Date(Date.now() + h * 3_600_000).toISOString();
function view(o: { papel: "owner" | "tenant"; status: string; vez: "owner" | "tenant"; versoes: ReturnType<typeof v>[] }) {
  const atual = o.versoes[o.versoes.length - 1];
  const aberta = ["enviada", "vista", "contraproposta"].includes(o.status);
  return {
    preAceitacao: null, id: "00000000-0000-4000-8000-000000000001", numero: "ORC-T", status: o.status, papel: o.papel,
    leadId: "00000000-0000-4000-8000-000000000002", imovel: { id: "00000000-0000-4000-8000-000000000003", titulo: "Apto Centro" },
    outraParte: o.papel === "owner" ? "Morador Teste" : "Dono Teste", outraParteLinkedin: false, outraParteVinculo: null,
    partes: { proprietario: "Dono Teste", interessado: "Morador Teste" }, registro: null, versaoAtual: atual.versao, validaAte: emHoras(30),
    vistoEm: null, recusa: null, versoes: o.versoes, atual, vez: o.vez, podeResponder: aberta && o.vez === o.papel, bloqueioContraproposta: null,
    itensLiberados: [], descontos: [], limites: { mesesMin: 1, mesesMax: 6 }, taxa: null, fechamentoUrl: null, escolhaPagamento: null, conversaUrl: null,
  };
}
const detalhe = (p: ReturnType<typeof view>) => texto(renderToStaticMarkup(createElement(PropostaDetalhe, { p: p as never })));

test("T1 proposta fechada com a vez de quem vê: sem pílula, sem 'A oferta', sem a proposta anterior", () => {
  const t = detalhe(view({ papel: "owner", status: "aceita", vez: "owner", versoes: [v(1, "owner", 3000), v(2, "tenant", 2800)] }));
  // Asserção alterada (coordenador, 15/12: o verificador de português proíbe "à espera"; o texto diz "aguardando").
  assert.doesNotMatch(t, /Responde em até|Aguardando a resposta/, t.slice(0, 400));
  assert.doesNotMatch(t, /A oferta/);
  assert.ok(t.includes("O que foi proposto"));
  assert.doesNotMatch(t, /A sua proposta era/);
  // Controlo: a mesma proposta aberta mostra os três.
  const aberta = detalhe(view({ papel: "owner", status: "contraproposta", vez: "owner", versoes: [v(1, "owner", 3000), v(2, "tenant", 2800)] }));
  for (const s of ["Responde em até 30 horas", "A oferta", "A sua proposta era"]) assert.ok(aberta.includes(s), s);
});

test("T2 na 3.ª versão, a proposta anterior é a última de quem vê (a 2.ª), não a 1.ª", () => {
  const t = detalhe(view({ papel: "tenant", status: "contraproposta", vez: "tenant", versoes: [v(1, "owner", 3000), v(2, "tenant", 2500), v(3, "owner", 2900)] }));
  assert.match(t, /A sua proposta era R\$ 3\.150 por mês/, t);
});

test("T3 o resumo do aceite: caução 0 ou negativa = sem caução", () => {
  assert.deepEqual(T.resumoDoAceite({ totalPorMes: 100, primeiroPagamento: 150, caucao: 0 }), { totalPorMes: 100, naEntrada: 150, caucao: null });
  assert.deepEqual(T.resumoDoAceite({ totalPorMes: 100, primeiroPagamento: 150, caucao: -5 }), { totalPorMes: 100, naEntrada: 150, caucao: null });
  assert.deepEqual(T.resumoDoAceite({ totalPorMes: 100, primeiroPagamento: 150, caucao: 50 }), { totalPorMes: 100, naEntrada: 150, caucao: 50 });
});

const dados = (pedido: { inicio: string | null; fim: string | null; ocupantes: number | null }) => ({
  leadId: "00000000-0000-4000-8000-000000000002", interessado: "Marina", imovel: { id: "i", titulo: "Apto" }, termos: BASE,
  limites: { mesesMin: 1, mesesMax: 6, diasMin: 30, diasMax: 180, capacidade: 3 }, negociacao: { aceita: false, itens: [], descontos: [] },
  taxa: 0.12, documentoOk: true, pedido,
});
const montagem = (pedido: Parameters<typeof dados>[0]) => texto(renderToStaticMarkup(createElement(MontagemProposta, { dados: dados(pedido) as never })));

test("T4 a montagem: o pedido só com ocupantes aparece, no singular e no plural", () => {
  assert.match(montagem({ inicio: null, fim: null, ocupantes: 1 }), /O pedido de Marina 1 pessoa /);
  assert.match(montagem({ inicio: null, fim: null, ocupantes: 3 }), /O pedido de Marina 3 pessoas /);
  assert.doesNotMatch(montagem({ inicio: null, fim: null, ocupantes: null }), /O pedido de Marina/);
});

test("T5 a montagem: os portões falam antes da prévia, e 'Voltar e ajustar' fecha a prévia", () => {
  const m = fonteSemComentarios(readFileSync("src/app/(dashboard)/dashboard/orcamentos/nova/montagem-proposta.tsx", "utf8"));
  const i = m.indexOf("function abrirPrevia(");
  const corpo = m.slice(i, m.indexOf("setPrevia(true)", i));
  assert.match(corpo, /if \(!dados\.documentoOk\) return mostrarErro\(MSG_DOCUMENTO\.proposta\);/, "sem documento, a prévia não abre");
  assert.match(corpo, /if \(problema\) return mostrarErro\(problema\);/, "termos inválidos, a prévia não abre");
  assert.match(m, /<PreviaDaProposta [^>]*onVoltar=\{\(\) => setPrevia\(false\)\}/);
});
