/* Roda: node --test src/lib/varredura-texto.test.ts */
import assert from "node:assert/strict";
import { test } from "node:test";
import { DIFERENCIAIS_VIVA, LINHAS_COMPARE } from "../config/compare-precos.ts";
import { CAUCAO_FRASE } from "./faixas.ts";
import { achadoTamanhoDescription, achadosNasMetas, achadosNoTexto, recursoFicticioDoLab, rotaVarreLeis, rotaVarreTermos, rotaVarreVocabulario, semTabelaComparativa } from "./varredura-texto.ts";

test("tela limpa não tem achados", () => {
  // ASSERÇÃO ALTERADA (vistoria em tudo, decisão do Daniel de 13/12): a tela limpa diz Vistoria de saída.
  assert.deepEqual(achadosNoTexto("Valor mensal R$ 3.000. Entrada em 12/11/2026. Código 1a2b3c4d. Aguardando aceite. Vistoria de saída."), []);
});

test("pega termos proibidos, com e sem acento", () => {
  // ASSERÇÃO ALTERADA (vistoria em tudo, decisão do Daniel de 13/12): "vistoria" sai da lista; "conferência" no sentido da vistoria entra.
  for (const t of ["o aluguel", "Aluguéis", "taxa de comissão", "comissao", "conferência de saída", "Conferencia de entrada", "conferências da saída", "corretagem", "intermediação", "intermedeia", "temporada", "art. 48"]) {
    assert.equal(achadosNoTexto(t).length, 1, t);
  }
  assert.deepEqual(achadosNoTexto("Aluguel", { termos: false }), []);
});

test("pega as frases de marca proibidas (ordem 21708cca, parte D)", () => {
  for (const t of ["Apartamentos mobiliados em Uberlândia", "apartamento mobiliado", "Aceito onde o Airbnb não é", "aceito onde o airbnb nao e"]) {
    assert.equal(achadosNoTexto(t).length, 1, t);
  }
  assert.deepEqual(achadosNoTexto("Imóveis mobiliados para morar. Apartamentos mobiliados", { termos: false }), []);
});

test("pega o particípio de Portugal \"aceites\" (leitura do #4563); o substantivo do pt-BR fica", () => {
  for (const t of ["As propostas já aceites mantêm os valores combinados.", "propostas aceites", "Os termos foram aceites.", "ja aceites"]) {
    assert.ok(achadosNoTexto(t).some((a) => a.startsWith('termo proibido "aceites"')), t);
  }
  for (const t of ["As propostas já aceitas mantêm os valores combinados.", "dois aceites quase simultâneos", "vários pré-aceites para as mesmas datas", "Orçamentos, aceites e entregas."]) {
    assert.deepEqual(achadosNoTexto(t), [], t);
  }
});

test("pega status cru, data ISO, UUID e undefined/NaN", () => {
  assert.equal(achadosNoTexto("Situação: pendente_aceite").length, 1);
  assert.equal(achadosNoTexto("aguardando_assinatura e em_andamento").length, 2);
  assert.equal(achadosNoTexto("Início 2026-11-12").length, 1);
  assert.equal(achadosNoTexto("Criado 2026-11-12T10:30:00").length, 1);
  assert.equal(achadosNoTexto("Contrato 3f2504e0-4f89-11d3-9a0c-0305e82c3301").length, 1);
  assert.equal(achadosNoTexto("Valor: undefined").length, 1);
  assert.equal(achadosNoTexto("R$ NaN").length, 1);
});

test("não confunde palavras comuns", () => {
  assert.deepEqual(achadosNoTexto("Anunciar em andamento. Em breve. Nullable"), []);
  assert.equal(achadosNoTexto("Valor null aqui").length, 1);
});

test("/termos, /privacidade e contratos ficam fora da varredura de termos", () => {
  assert.equal(rotaVarreTermos("/termos"), false);
  assert.equal(rotaVarreTermos("/privacidade?x=1"), false);
  assert.equal(rotaVarreTermos("/como-funciona"), true);
});

test("vocabulário de hospedagem só é pego quando pedido (páginas públicas)", () => {
  for (const t of ["Hóspedes", "Check-in", "check out", "a reserva é fechada", "quem se hospeda"]) {
    assert.equal(achadosNoTexto(t, { vocabulario: true }).length, 1, t);
    assert.deepEqual(achadosNoTexto(t), [], t);
  }
  assert.deepEqual(achadosNoTexto("Moradores. Entrada a partir das 14:00. Saída até as 11:00. Reservado.", { vocabulario: true }), []);
});

test("vocabulário público não vale no painel, admin, /seguranca, /termos nem contratos", () => {
  assert.equal(rotaVarreVocabulario("/precos"), true);
  assert.equal(rotaVarreVocabulario("/imoveis/abc"), true);
  for (const r of ["/dashboard/locacoes", "/admin", "/seguranca", "/termos", "/privacidade", "/contratos/x"]) {
    assert.equal(rotaVarreVocabulario(r), false, r);
  }
});

test("a frase única da caução não cita 'aluguel': nenhuma exceção é necessária", () => {
  assert.deepEqual(achadosNoTexto(`Garantia. ${CAUCAO_FRASE} Depositada antes da entrada.`), []);
  assert.equal(achadosNoTexto(`${CAUCAO_FRASE} Seu aluguel sobe.`).length, 1);
});

test("foto fictícia do laboratório não é achado do t48; imagem real quebrada continua sendo", () => {
  const img = (u: string) => `http://localhost:3123/_next/image?url=${encodeURIComponent(u)}&w=640&q=75`;
  assert.equal(recursoFicticioDoLab(img("https://lab.vivanomads.test/storage/v1/object/public/property-photos/a/b-0.png")), true);
  assert.equal(recursoFicticioDoLab(img("https://abc.supabase.co/storage/v1/object/public/property-photos/a.png")), false);
  assert.equal(recursoFicticioDoLab("http://localhost:3123/api/qualquer?url=https://lab.vivanomads.test/x"), false);
  assert.equal(recursoFicticioDoLab(undefined), false);
  assert.equal(recursoFicticioDoLab("não é url"), false);
});

test("metas (description/og/twitter) entram na varredura de termos; vazias e repetidas são ignoradas", () => {
  assert.deepEqual(achadosNasMetas(["Imóveis mobiliados em Uberlândia", "", null, undefined]), []);
  const a = achadosNasMetas(["Alugue com comissão zero", "Alugue com comissão zero"]);
  assert.equal(a.length, 1);
  assert.match(a[0], /^meta: termo proibido "comissão"/);
  assert.deepEqual(achadosNasMetas(["comissão"], { termos: false }), []);
});

test("tela de publicar imóvel: citação de lei é achado; nas outras telas não é varrida", () => {
  assert.equal(rotaVarreLeis("/dashboard/imoveis/novo"), true);
  assert.equal(rotaVarreLeis("/dashboard/imoveis/novo?x=1"), true);
  assert.equal(rotaVarreLeis("/dashboard/imoveis"), false);
  const texto = "Conforme a Lei 8.245/91, art. 38 e art. 13";
  assert.equal(achadosNoTexto(texto, { leis: true }).length, 3);
  assert.deepEqual(achadosNoTexto(texto), []);
  assert.deepEqual(achadosNoTexto("Publique seu imóvel mobiliado em 5 passos.", { leis: true }), []);
});

test("tabela comparativa (compare-precos.ts), uma das duas exceções nomeadas (a outra é a frase da caução, E1119): o termo dela não reprova, o mesmo termo fora dela sim", () => {
  const daTabela = ["Diferenciais", ...DIFERENCIAIS_VIVA, ...LINHAS_COMPARE.map((l) => l.regra)].join("\n");
  assert.deepEqual(achadosNoTexto(semTabelaComparativa(daTabela), { vocabulario: true }), []);
  // a frase da tabela acompanhada de um termo barrado: o termo some só dentro do texto da tabela
  const frase = DIFERENCIAIS_VIVA.find((t) => t.length >= 12)!;
  assert.equal(achadosNoTexto(semTabelaComparativa(`${frase}\nFaça o check-in pelo app`), { vocabulario: true }).length, 1);
  const fora = "Faça o check-in pelo app";
  assert.equal(achadosNoTexto(semTabelaComparativa(fora), { vocabulario: true }).length, 1);
});

test("achadoTamanhoDescription: acusa description com mais de 155 caracteres (ordem 49c2dbef)", () => {
  assert.deepEqual(achadoTamanhoDescription("a".repeat(155)), []);
  assert.deepEqual(achadoTamanhoDescription(""), []);
  assert.deepEqual(achadoTamanhoDescription(null), []);
  assert.deepEqual(achadoTamanhoDescription("a".repeat(156)), ["meta: description com 156 caracteres (limite 155)"]);
});
