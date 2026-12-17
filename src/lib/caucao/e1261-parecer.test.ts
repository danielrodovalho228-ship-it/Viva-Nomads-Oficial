/*
  E1261 PR 1 — o parecer do dono, em regra PURA (ESPEC-E1261 v11, secções 3, 4.1 e 10; PRONTIDAO-E1261-PR1-v4).
   - quem pode dar o parecer (R7): a caução, recebida, a saída depois do corte e a conferência de entrada com a marca;
   - as recusas (R3, R4, R5, I2, I3, I4, I5, I13), com os textos do coordenador (lote 27);
   - os textos do coordenador, letra a letra (lote 20, lote 21 e lote 23).
  Roda: node --test src/lib/caucao/e1261-parecer.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";

const m = (await import("./parecer.ts").catch(() => ({}))) as Record<string, unknown>;
const f = <T>(nome: string): T => {
  assert.ok(nome in m, `${nome} existe`);
  return m[nome] as T;
};

type ItemPedido = { itemSaidaId: string; itemEntradaId: string | null; categoria: string; valor: number; comprovante: string | null };
type Fatos = {
  hoje: string;
  saida: string;
  parecerJaDado: boolean;
  conferenciaSaidaFechada: boolean;
  abreEm?: Date | null;
  caucao: number;
  semDesconto: boolean;
  itens: ItemPedido[];
  saidaDoDono: Record<string, { comodo: string; descricao: string; foto: string | null }>;
  entradaDoContrato: Record<string, { foto: string | null }>;
};
type Resultado = { ok: true; itens: { itemSaidaId: string; itemEntradaId: string; categoria: string; comodo: string; descricao: string; valor: number; fotoEntrada: string; fotoSaida: string; comprovante: string }[] } | { ok: false; motivo: string };
const validar = (x: Partial<Fatos> = {}) => f<(x: Fatos) => Resultado>("validarParecer")({ ...BASE, ...x });

const FOTO_E = "d0d0d0d0-0000-4000-8000-000000000001/1764000000000-sala.jpg";
const FOTO_S = "d0d0d0d0-0000-4000-8000-000000000001/1764999999999-sala.jpg";
const COMP = "d0d0d0d0-0000-4000-8000-000000000001/7c9e6679-7425-40de-944b-e07fc1f90ae7.pdf";
const BASE: Fatos = {
  hoje: "2026-11-04",
  saida: "2026-11-01",
  parecerJaDado: false,
  conferenciaSaidaFechada: true,
  caucao: 3200,
  semDesconto: false,
  itens: [{ itemSaidaId: "s1", itemEntradaId: "e1", categoria: "dano", valor: 300, comprovante: COMP }],
  saidaDoDono: { s1: { comodo: "Sala", descricao: "Sofá rasgado", foto: FOTO_S }, s2: { comodo: "Cozinha", descricao: "Panela queimada", foto: null } },
  entradaDoContrato: { e1: { foto: FOTO_E }, e2: { foto: null } },
};

test("R7. quem pode dar o parecer: caução recebida, saída depois do corte e a conferência de entrada com a marca", () => {
  const pode = f<(p: { garantia: string | null; caucaoRecebida: boolean; saida: string | null; corte: string | null; marcaEntrada: string | null | undefined }) => boolean>("podeDarParecer");
  const ok = { garantia: "caucao", caucaoRecebida: true, saida: "2026-11-01", corte: "2026-10-01", marcaEntrada: "2026-09-20T12:00:00.000Z" };
  assert.equal(pode(ok), true);
  assert.equal(pode({ ...ok, garantia: "seguro_fianca" }), false, "seguro-fiança");
  assert.equal(pode({ ...ok, caucaoRecebida: false }), false, "sem caução recebida");
  assert.equal(pode({ ...ok, saida: "2026-10-01" }), false, "saiu no dia do corte");
  assert.equal(pode({ ...ok, corte: null }), false, "sem o dia do corte");
  assert.equal(pode({ ...ok, marcaEntrada: null }), false, "a conferência de entrada sem a marca: o regime antigo");
  assert.equal(pode({ ...ok, saida: null }), false, "sem saída");
});

test("R1 e R2 (a regra). sem desconto: entra sem itens; com dois itens válidos: compõe cada item com o cômodo, a descrição e a foto de saída da conferência, e a foto de entrada escolhida", () => {
  const sem = validar({ semDesconto: true, itens: [] });
  assert.deepEqual(sem, { ok: true, itens: [] });
  const r = validar({ itens: [BASE.itens[0], { itemSaidaId: "s1", itemEntradaId: "e1", categoria: "sujeira_excessiva", valor: 150, comprovante: COMP }] });
  assert.equal(r.ok, true);
  if (!r.ok) return;
  assert.equal(r.itens.length, 2);
  assert.deepEqual(r.itens[0], { itemSaidaId: "s1", itemEntradaId: "e1", categoria: "dano", comodo: "Sala", descricao: "Sofá rasgado", valor: 300, fotoEntrada: FOTO_E, fotoSaida: FOTO_S, comprovante: COMP });
});

test("R5. segundo parecer: recusado", () => {
  const r = validar({ parecerJaDado: true });
  assert.deepEqual(r, { ok: false, motivo: f<string>("MSG_PARECER_JA_DADO") });
});

test("R4. no dia 8 (Brasília): recusado; no dia 7, ainda entra", () => {
  assert.equal(validar({ hoje: "2026-11-08" }).ok, true, "o dia 7 é 08/11");
  const r = validar({ hoje: "2026-11-09" });
  assert.equal(r.ok, false);
  if (!r.ok) assert.equal(r.motivo, f<(p: { parecerAte: string }) => string>("msgParecerForaDoPrazo")({ parecerAte: "2026-11-08" }));
});

test("R3. com a conferência de saída ainda aberta: recusado, com o máximo da hora em que abre (lote 27, recusa 3)", () => {
  const abreEm = new Date("2026-11-03T14:59:00.000Z");
  const r = validar({ conferenciaSaidaFechada: false, abreEm });
  // ASSERÇÃO ALTERADA (vistoria em tudo, decisão do Daniel de 13/12): o texto diz vistoria da saída.
  assert.deepEqual(r, { ok: false, motivo: "O parecer abre quando a vistoria da saída fechar, no máximo em 03/11 11:59." });
  assert.deepEqual(r, { ok: false, motivo: f<(p: { abreEm: Date | null }) => string>("msgConferenciaAberta")({ abreEm }) });
});

test("parecer sem desconto não leva itens; com desconto leva pelo menos um", () => {
  assert.equal(validar({ semDesconto: true }).ok, false, "sem desconto com itens: incoerente");
  assert.equal(validar({ itens: [] }).ok, false, "com desconto sem itens");
});

test("I4. o item que não parte de um item do DONO na conferência de saída: recusado", () => {
  const r = validar({ itens: [{ ...BASE.itens[0], itemSaidaId: "de-outro" }] });
  assert.deepEqual(r, { ok: false, motivo: f<string>("MSG_ITEM_FORA_DA_SAIDA") });
});

test("o item de saída sem foto: recusado, com a linha do coordenador", () => {
  const r = validar({ itens: [{ ...BASE.itens[0], itemSaidaId: "s2" }] });
  assert.deepEqual(r, { ok: false, motivo: f<string>("TEXTO_ITEM_SEM_FOTO") });
});

test("I5. a foto de entrada de outro contrato, ou nenhuma: recusado", () => {
  for (const itemEntradaId of ["de-outro-contrato", null, "e2"]) {
    const r = validar({ itens: [{ ...BASE.itens[0], itemEntradaId }] });
    assert.deepEqual(r, { ok: false, motivo: f<string>("MSG_SEM_FOTO_DE_ENTRADA") }, String(itemEntradaId));
  }
});

test("I2 e I3. as recusas do item são as de descontoValido (sem comprovante, sem valor, desgaste natural, categoria fora das três)", async () => {
  const { descontoValido } = await import("./prazos.ts");
  const casos: Partial<ItemPedido>[] = [{ comprovante: null }, { valor: 0 }, { categoria: "desgaste_natural" }, { categoria: "pintura" }];
  for (const c of casos) {
    const r = validar({ itens: [{ ...BASE.itens[0], ...c }] });
    const esperado = descontoValido({ valor: c.valor ?? 300, categoria: c.categoria ?? "dano", comodo: "Sala", fotoEntrada: FOTO_E, fotoSaida: FOTO_S, comprovante: c.comprovante === undefined ? COMP : c.comprovante });
    assert.equal(r.ok, false, JSON.stringify(c));
    if (!r.ok && !esperado.ok) assert.equal(r.motivo, esperado.motivo, JSON.stringify(c));
  }
});

test("I13. a soma dos itens passa da caução: recusada; igual à caução, entra", () => {
  const dois = (a: number, b: number) => [{ ...BASE.itens[0], valor: a }, { ...BASE.itens[0], valor: b }];
  assert.equal(validar({ itens: dois(1600, 1600) }).ok, true);
  const r = validar({ itens: dois(1600, 1600.01) });
  assert.equal(r.ok, false);
  if (!r.ok) assert.equal(r.motivo, "A soma dos descontos (R$ 3.200,01) passa da caução de R$ 3.200,00.");
});

test("os textos do coordenador, letra a letra (lotes 20, 21 e 23)", () => {
  const T = m as Record<string, unknown>;
  // ASSERÇÃO ALTERADA (vistoria em tudo, decisão do Daniel de 13/12): o texto diz nesta vistoria.
  assert.equal(T.TEXTO_FOTO_ENTRADA, "Fotografe cada cômodo agora: na saída, só é possível pedir desconto sobre o que estiver registrado nesta vistoria.");
  assert.equal(T.TEXTO_FOTO_SAIDA, "Fotografe aqui tudo o que você pode querer descontar da caução. O desconto só vale com a foto de saída desta vistoria, ao lado da de entrada, e ela não pode ser acrescentada depois que a vistoria fechar.");
  assert.equal(T.TEXTO_ITEM_SEM_FOTO, "Sem foto, este item não poderá virar desconto.");
  assert.equal(T.LINHA_DESGASTE, "Desgaste natural nunca desconta da caução.");
  assert.equal(T.PERGUNTA_PARECER, "O imóvel voltou como estava na entrada?");
  assert.deepEqual(T.RESPOSTAS_PARECER, ["Sim, sem desconto", "Há desconto"]);
  const fn = <A>(n: string) => f<(a: A) => string>(n);
  assert.equal(fn<{ caucao: number }>("textoConfirmarSemDesconto")({ caucao: 3200 }), "Confirmar o parecer sem desconto? A caução de R$ 3.200,00 fica liberada por inteiro, e isso não se desfaz.");
  assert.equal(fn<{ n: number; pleiteado: number }>("textoBotaoEnviarParecer")({ n: 2, pleiteado: 450 }), "Enviar o parecer (2 descontos, R$ 450,00)"); // ASSERÇÃO ALTERADA (auditoria pública 03, 16/12/2026): sem marcador "(s)", plural a sério.
  const ate = "2026-11-08";
  assert.equal(fn<{ parecerAte: string; caucao: number }>("textoAvisoSaida")({ parecerAte: ate, caucao: 3200 }), "A estadia terminou. Dê o parecer da saída até 08/11/2026: sem desconto, ou com cada desconto e a sua prova. Sem parecer até lá, a caução de R$ 3.200,00 fica liberada por inteiro.");
  assert.equal(fn<{ parecerAte: string; caucao: number }>("textoLembreteParecer")({ parecerAte: ate, caucao: 3200 }), "Falta menos de 24 horas para você dar o parecer da saída. Depois de 08/11/2026, a caução de R$ 3.200,00 fica liberada por inteiro.");
  assert.equal(fn<{ caucao: number; devolverAte: string }>("textoLiberacaoSemDesconto")({ caucao: 3200, devolverAte: "2026-12-01" }), "O parecer foi dado sem desconto: a caução de R$ 3.200,00 está liberada por inteiro e deve ser devolvida até 01/12/2026.");
  assert.equal(fn<{ parecerAte: string; caucao: number; devolverAte: string }>("textoLiberacaoSilencio")({ parecerAte: ate, caucao: 3200, devolverAte: "2026-12-01" }), "O parecer não foi dado até 08/11/2026: a caução de R$ 3.200,00 está liberada por inteiro e deve ser devolvida até 01/12/2026.");
  // {contestarAte} mostra o dia e a hora (o relógio do E1248: 5 × 24 h do aviso).
  assert.equal(fn<{ n: number; pleiteado: number; contestarAte: Date }>("textoDescontosPedidos")({ n: 2, pleiteado: 450, contestarAte: new Date("2026-11-09T18:30:00.000Z") }), "O proprietário pediu 2 descontos na caução, somando R$ 450,00. Responda a cada um até 09/11 15:30: o item sem resposta vale como aceito.");
  assert.equal(fn<{ abreEm: Date; parecerAte: string }>("linhaParecerAbreEm")({ abreEm: new Date("2026-11-03T14:59:00.000Z"), parecerAte: ate }), "O parecer abre quando a vistoria da saída fechar, no máximo em 03/11 11:59. O prazo para dá-lo vai até 08/11/2026.");
  assert.deepEqual(T.ASSUNTOS_DO_PARECER, { avisoSaida: "Dê o parecer da saída", lembreteParecer: "Falta menos de 24 horas para o parecer", liberacao: "Caução liberada por inteiro", descontosPedidos: "Descontos pedidos na Caução" });
  const estado = fn<{ parecerAte: string; caucao: number }>("textoAguardandoParecerDono")({ parecerAte: ate, caucao: 3200 }) as unknown as { titulo: string; corpo: string; botao: string };
  assert.deepEqual(estado, { titulo: "Dê o parecer da saída até 08/11/2026", corpo: "Compare o imóvel com as fotos de entrada. Sem desconto, a caução de R$ 3.200,00 fica liberada por inteiro. Se o parecer não for dado até 08/11/2026, ela é liberada por inteiro do mesmo jeito.", botao: "Dar o parecer" });
});

test("as recusas do parecer, letra a letra (lote 27: 1, 5 e 7 aprovadas; 2, 3, 4 e 6 ajustadas)", async () => {
  const fn = <A>(n: string) => f<(a: A) => string>(n);
  assert.equal(f<string>("MSG_PARECER_JA_DADO"), "O parecer desta saída já foi dado e não pode ser mudado.");
  assert.equal(fn<{ parecerAte: string }>("msgParecerForaDoPrazo")({ parecerAte: "2026-11-08" }), "O prazo do parecer terminou no dia 08/11/2026: a caução ficou liberada por inteiro.");
  // ASSERÇÃO ALTERADA (vistoria em tudo, decisão do Daniel de 13/12): o texto diz vistoria da saída.
  assert.equal(fn<{ abreEm: Date | null }>("msgConferenciaAberta")({ abreEm: new Date("2026-11-03T14:59:00.000Z") }), "O parecer abre quando a vistoria da saída fechar, no máximo em 03/11 11:59.");
  assert.equal(f<string>("MSG_ITEM_FORA_DA_SAIDA"), "Cada desconto precisa partir de um item que você registrou na vistoria de saída.");
  assert.equal(f<string>("MSG_SEM_FOTO_DE_ENTRADA"), "Escolha uma foto da vistoria de entrada deste contrato para comparar com a de saída.");
  assert.equal(fn<{ soma: number; caucao: number }>("msgSomaAcimaDaCaucao")({ soma: 3500, caucao: 3200 }), "A soma dos descontos (R$ 3.500,00) passa da caução de R$ 3.200,00.");
  assert.equal(f<string>("MSG_PARECER_INCOERENTE"), 'Escolha "Sim, sem desconto" ou inclua pelo menos um desconto.');
  assert.ok(!("MSG_CONFERENCIA_ABERTA" in m), "a recusa 3 passou a levar a hora: a constante sai");
  const { readFileSync } = await import("node:fs");
  const s = readFileSync(new URL("./parecer.ts", import.meta.url), "utf8");
  const bloco = s.slice(s.indexOf("// ——— as recusas"), s.indexOf("// ——— a validação"));
  assert.doesNotMatch(bloco, /PROPOSTA DE TEXTO/, "as recusas já têm o texto do coordenador");
  assert.match(bloco, /lote 27/);
});
