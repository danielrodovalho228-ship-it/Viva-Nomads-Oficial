/*
  Coluna de reserva do imóvel (ordem 4f8023d1).
  Roda: node --test src/lib/reserva-imovel.test.ts
*/
import { test } from "node:test";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import { formatBRL } from "./utils.ts";
import { destinoContatoViva, linhasDeTaxas, resumoSolicitacao } from "./reserva-imovel.ts";

const base = { monthlyPrice: 3200 };

test("só valores informados pelo dono: sem taxa, só mensal + Caução + Viva R$ 0", () => {
  assert.deepEqual(linhasDeTaxas(base).map((x) => x.chave), ["mensal", "caucao", "viva"]);
});

test("itemiza limpeza de preparação, saída (só se ativa), condomínio, consumo fixo e pet", () => {
  const l = linhasDeTaxas({
    ...base, condoFee: 400, utilitiesMode: "fixed", utilitiesEstimate: 250, prepFee: 180,
    checkoutCleaningEnabled: true, checkoutCleaningFee: 120, petsAllowed: true,
    petsRegras: { valorPet: 300, valorPetTipo: "reembolsavel" },
  });
  assert.deepEqual(l.map((x) => x.chave), ["mensal", "condominio", "consumo", "preparacao", "saida", "pet", "caucao", "viva"]);
  assert.match(l.find((x) => x.chave === "pet")!.rotulo, /Caução pet/);
});

test("limpeza de saída desativada não aparece, mesmo com valor guardado", () => {
  const l = linhasDeTaxas({ ...base, checkoutCleaningEnabled: false, checkoutCleaningFee: 120 });
  assert.ok(!l.some((x) => x.chave === "saida"));
});

test("consumo medido e pet não aceito não viram linha (nada estimado)", () => {
  const l = linhasDeTaxas({ ...base, utilitiesMode: "metered", utilitiesEstimate: 250, petsAllowed: false, petsRegras: { valorPet: 300, valorPetTipo: "reembolsavel" } });
  assert.deepEqual(l.map((x) => x.chave), ["mensal", "caucao", "viva"]);
});

test("Caução é linha separada, com o valor do 1º bloco pela regra do contrato (E752); taxa da Viva é R$ 0", () => {
  const l = linhasDeTaxas(base);
  const caucao = l.find((x) => x.chave === "caucao")!;
  // base: bloco padrão de 2 meses → 50% de 2 aluguéis = 1 aluguel.
  assert.equal(caucao.valor, formatBRL(base.monthlyPrice));
  // Asserção alterada (decisão do Daniel de 11/12/2026, varredura pública de 12/12): antes /devolvida no fim/; agora a Viva guarda e devolve depois da conferência de saída.
  assert.match(caucao.nota!, /Paga dentro da Viva, que a guarda durante toda a estadia e a devolve no fim, depois da conferência de saída/);
  // ASSERÇÃO ALTERADA no E1076 (ORDEM-DUET-362; aprovada na ORDEM-DUET-366). Antes: /50% do valor de cada bloco, no máximo 3 vezes o valor mensal/.
  // Motivo: a frase dizia a regra antiga; a regra decidida no E1061 é metade do aluguel da estadia, com o mesmo teto.
  assert.match(caucao.nota!, /50% do aluguel da estadia, no máximo 3 vezes o valor mensal/);
  // Asserção alterada (decisão do Daniel de 11/12/2026, varredura pública de 12/12): antes /direto ao proprietário/ e /A Viva não recebe nem segura/ — invertidas.
  assert.doesNotMatch(caucao.nota!, /direto ao proprietário|não recebe nem segura/);
  assert.match(caucao.nota!, /com desconto só do que essa conferência provar\.$/);
  assert.equal(l.find((x) => x.chave === "viva")!.valor, formatBRL(0));
});

test("contato com a Viva: imóvel com uuid também leva o código ao atendimento", () => {
  const d = destinoContatoViva("3f9a2c10-aaaa-bbbb-cccc-111122223333");
  assert.ok(d.href.startsWith("/ajuda?imovel=VN-3F9A2C"));
});

test("contato com a Viva: sempre 'Falar com a Viva' no atendimento com o código; sem WhatsApp nem telefone de dono", () => {
  const d = destinoContatoViva("ube-001");
  assert.equal(d.rotulo, "Falar com a Viva");
  assert.equal(d.href, "/ajuda?imovel=VN-UBE001");
  assert.ok(!/wa\.me|whatsapp/i.test(d.href + d.rotulo));
});

test("o código não tem mais o caminho wa.me / NEXT_PUBLIC_WHATSAPP_VIVA da Viva", () => {
  for (const f of ["src/lib/reserva-imovel.ts", "src/app/(public)/imoveis/[id]/property-detail.tsx", "src/components/property/barra-fixa-celular.tsx"]) {
    const src = readFileSync(f, "utf8");
    assert.ok(!/WHATSAPP_VIVA|VIVA_WHATSAPP|wa\.me/.test(src), f);
  }
});

test("solicitação: resumo com entrada, motivo e valores", () => {
  const r = resumoSolicitacao({ monthlyPrice: 2500, inicioDesejado: "2026-11-01", motivoEstadia: "trabalho_remoto", hoje: "2026-10-16" });
  assert.equal(r.erro, null);
  const v = (k: string) => r.linhas.find((l) => l.rotulo === k)!.valor;
  assert.equal(v("Entrada"), "01/11/2026");
  assert.equal(v("Motivo da estadia"), "Trabalho remoto");
  assert.equal(v("Mensal"), formatBRL(2500));
  assert.match(v("Caução"), /devolvida no fim/);
  assert.match(v("Caução"), /1º bloco/);
});

test("solicitação: com pacote de limpeza, o total do mês soma 2.400 + 350 + 200 + 180 = 3.130 (ordem 87aabd61)", () => {
  const total = 2400 + 350 + 200 + 180;
  const r = resumoSolicitacao({ monthlyPrice: 2400, hoje: "2026-10-16", limpezaEstadia: { porMes: 2, inclui: "", valorMes: 180 }, totalMensal: total });
  assert.equal(total, 3130);
  assert.equal(r.linhas.find((l) => l.rotulo === "Total por mês (com contas)")!.valor, formatBRL(3130));
  // Asserção alterada (E1378, 10/12): o rótulo curto "Limpeza"; a linha começa "Limpeza durante a estadia, feita pelo proprietário — ".
  assert.ok(r.linhas.some((l) => l.rotulo === "Limpeza" && l.valor.startsWith("Limpeza durante a estadia, feita pelo proprietário — ")));
  assert.equal(resumoSolicitacao({ monthlyPrice: 2400, hoje: "2026-10-16" }).linhas.some((l) => l.rotulo === "Total por mês (com contas)"), false);
});

test("solicitação: campos opcionais vazios seguem; data no passado, data torta e motivo fora da lista são recusados", () => {
  const ok = resumoSolicitacao({ monthlyPrice: 1000, hoje: "2026-10-16" });
  assert.equal(ok.erro, null);
  assert.equal(ok.linhas[0].valor, "A combinar com o proprietário");
  assert.equal(resumoSolicitacao({ monthlyPrice: 1000, inicioDesejado: "2026-10-15", hoje: "2026-10-16" }).erro?.includes("hoje ou depois"), true);
  assert.equal(resumoSolicitacao({ monthlyPrice: 1000, inicioDesejado: "amanhã", hoje: "2026-10-16" }).erro?.includes("hoje ou depois"), true);
  assert.ok(resumoSolicitacao({ monthlyPrice: 1000, motivoEstadia: "hackeado", hoje: "2026-10-16" }).erro);
  assert.equal(resumoSolicitacao({ monthlyPrice: 1000, inicioDesejado: "2026-10-16", hoje: "2026-10-16" }).erro, null);
});

test("pacote de limpeza (ordem 4c74ac38): linha própria na proposta e no cartão, com a quantidade", () => {
  const pacote = { porMes: 2, inclui: "Pisos e banheiro", valorMes: 180 };
  const l = linhasDeTaxas({ ...base, limpezaEstadia: pacote });
  assert.deepEqual(l.map((x) => x.chave), ["mensal", "limpeza", "caucao", "viva"]);
  assert.match(l.find((x) => x.chave === "limpeza")!.rotulo, /2 limpezas por mês/);
  assert.ok(!linhasDeTaxas(base).some((x) => x.chave === "limpeza"));

  const r = resumoSolicitacao({ monthlyPrice: 2500, hoje: "2026-10-16", limpezaEstadia: pacote });
  // Asserção alterada (E1378, 10/12): o rótulo curto "Limpeza"; o valor começa "Limpeza durante a estadia, feita pelo proprietário — ".
  const linha = r.linhas.find((x) => x.rotulo === "Limpeza");
  assert.match(linha!.valor, /^Limpeza durante a estadia, feita pelo proprietário — 2 limpezas por mês/);
  assert.ok(!resumoSolicitacao({ monthlyPrice: 2500, hoje: "2026-10-16" }).linhas.some((x) => x.rotulo === "Limpeza"));
});

test("pacote pago: linha da proposta traz o valor e o resumo mostra o total por mês (ordem 87aabd61)", () => {
  const pago = linhasDeTaxas({ ...base, limpezaEstadia: { porMes: 2, inclui: "", valorMes: 180 } }).find((x) => x.chave === "limpeza")!;
  assert.equal(pago.valor, formatBRL(180));
  const incl = linhasDeTaxas({ ...base, limpezaEstadia: { porMes: 1, inclui: "", valorMes: 0 } }).find((x) => x.chave === "limpeza")!;
  assert.equal(incl.valor, undefined);
  const r = resumoSolicitacao({ monthlyPrice: 2400, hoje: "2026-10-16", totalMensal: 3130 });
  assert.equal(r.linhas.find((x) => x.rotulo === "Total por mês (com contas)")!.valor, formatBRL(3130));
  assert.ok(!resumoSolicitacao({ monthlyPrice: 2400, hoje: "2026-10-16" }).linhas.some((x) => x.rotulo === "Total por mês (com contas)"));
});
