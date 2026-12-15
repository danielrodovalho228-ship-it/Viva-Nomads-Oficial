/*
  E1458 · B. A identidade confirmada (mockup 56539943, aprovado pelo Daniel): a regra pura das 4 telas.
  Porquê → a foto do documento → a selfie → o selo. A captura é o passo hospedado da CAF; a Viva guarda só o resultado.
   • I1 a tela: com o laudo válido é sempre o selo; sem ele, o passo em que a pessoa está;
   • I2 "confirmada hoje" / "confirmada em dd/mm/aaaa", a partir da validade (12 meses depois da confirmação);
   • I3 a volta só para um caminho interno do site;
   • I4 os textos do mockup;
   • I5 as guardas: a chave, a pessoa logada, e o simulado da captura só no laboratório.
  Roda: node --test src/lib/identidade/e1458-identidade.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { TEXTOS_IDENTIDADE, confirmadaEm, quandoConfirmada, telaIdentidade, voltarSeguro } from "./confirmar.ts";

const AGORA = new Date("2026-12-10T17:00:00.000Z");

test("I1: com o laudo válido, o selo; sem ele, o passo em curso", () => {
  for (const passo of ["porque", "documento", "selfie"] as const) {
    assert.equal(telaIdentidade("confirmada", passo), "confirmada");
    for (const e of ["vencida", "simulavel", "em_breve", "indisponivel", "conferida_equipe"] as const) assert.equal(telaIdentidade(e, passo), passo);
  }
});

test("I2: confirmada hoje, ou em que dia (fuso de Brasília)", () => {
  // Validade de 12 meses: confirmada a 10/12/2026 vale até 10/12/2027.
  assert.equal(confirmadaEm("2027-12-10T16:00:00.000Z")?.toISOString(), "2026-12-10T16:00:00.000Z");
  assert.equal(confirmadaEm(null), null);
  assert.equal(confirmadaEm("lixo"), null);
  assert.equal(quandoConfirmada("2027-12-10T16:00:00.000Z", AGORA), "confirmada hoje");
  assert.equal(quandoConfirmada("2027-11-03T16:00:00.000Z", AGORA), "confirmada em 03/11/2026");
  // 02:00 UTC de 10/12 ainda é 09/12 em Brasília.
  assert.equal(quandoConfirmada("2027-12-10T02:00:00.000Z", AGORA), "confirmada em 09/12/2026");
  assert.equal(quandoConfirmada(null, AGORA), "confirmada");
});

test("I3: a volta só para um caminho do próprio site", () => {
  assert.equal(voltarSeguro("/imoveis/abc?x=1"), "/imoveis/abc?x=1");
  assert.equal(voltarSeguro("/dashboard/leads"), "/dashboard/leads");
  for (const v of [null, undefined, "", "https://mal.example", "//mal.example", "/\\mal.example", "javascript:alert(1)", "dashboard"]) assert.equal(voltarSeguro(v), "/dashboard", String(v));
});

test("I4: os textos do mockup", () => {
  const t = TEXTOS_IDENTIDADE;
  assert.equal(t.porque.titulo, "Confirmar a identidade");
  assert.equal(t.porque.sub("Marina Costa"), "Marina Costa · leva cerca de 2 minutos");
  assert.equal(t.porque.secao, "Para que serve");
  assert.equal(t.porque.cta, "Começar a confirmação");
  assert.equal(t.porque.nota, "Sem a confirmação, continua a ver as casas. Ela só é pedida quando vai falar ou pedir.");
  assert.match(t.porque.parceira, /^A confirmação é feita pela CAF, a nossa parceira de identidade\. A Viva recebe só o resultado: confirmada ou não\. Os seus documentos não ficam na Viva\.$/);
  assert.equal(t.documento.titulo, "A foto do documento");
  assert.equal(t.documento.sub, "Passo 1 de 2 · RG ou CNH");
  assert.deepEqual(t.documento.moldura, ["Enquadre o documento inteiro aqui", "com a foto virada para si"]);
  assert.equal(t.documento.dica, "Num lugar com luz, sem reflexo e sem cortar os cantos. Só a frente, se for a CNH aberta.");
  assert.equal(t.documento.cta, "Tirar a foto");
  assert.equal(t.documento.nota, "A foto vai directa para a CAF, a parceira que confere.");
  assert.equal(t.selfie.titulo, "A sua foto");
  assert.equal(t.selfie.sub, "Passo 2 de 2 · prova de que é você");
  assert.deepEqual(t.selfie.moldura, ["O seu rosto", "dentro do círculo"]);
  assert.equal(t.selfie.dica, "Sem óculos de sol e sem boné. A foto é comparada com a do documento.");
  assert.equal(t.selfie.quem, "Quem confere é a CAF. A Viva guarda só o resultado da conferência.");
  assert.equal(t.selfie.cta, "Tirar a foto");
  assert.equal(t.confirmada.titulo, "Identidade confirmada");
  assert.equal(t.confirmada.secao, "O seu selo");
  assert.equal(t.confirmada.selo, "Identidade confirmada");
  assert.equal(t.confirmada.onde, "Ele aparece no seu perfil, nos seus pedidos e nas suas perguntas, para o proprietário saber com quem está a falar.");
  assert.deepEqual(t.confirmada.linhas, [
    ["Vale por", "12 meses"],
    ["Checagens regulares", "Em dia"],
  ]);
  assert.equal(t.confirmada.aviso, "Perto do fim da validade, avisamos para confirmar outra vez. Leva 2 minutos.");
  assert.equal(t.confirmada.cta, "Voltar");
});

test("I5: as guardas do servidor: a chave, a pessoa logada e a captura simulada só no laboratório", async () => {
  const { readFileSync } = await import("node:fs");
  const { fonteSemComentarios } = await import("../fonte-sem-comentarios.ts");
  const ler = (p: string) => fonteSemComentarios(readFileSync(new URL(p, import.meta.url), "utf8"));
  const { identidadeCafAtiva } = await import("../flags.ts");
  assert.equal(identidadeCafAtiva(undefined), false);
  assert.equal(identidadeCafAtiva("1"), false);
  assert.equal(identidadeCafAtiva("on"), true);
  const pagina = ler("../../app/(dashboard)/dashboard/identidade/page.tsx");
  assert.match(pagina, /if \(!identidadeCafAtiva\(\)\) notFound\(\);/);
  assert.match(pagina, /if \(!user\) redirect\(/);
  assert.match(pagina, /capturaSimulada=\{integracoesSimuladas\(\)\}/);
  // A tela tem o seu "Voltar" (o do mockup): o painel não põe outro por cima.
  const { painelMostraVoltar } = await import("../navegacao/voltar-painel.ts");
  assert.equal(painelMostraVoltar("/dashboard/identidade"), false);
  // A Viva não recebe nem guarda a foto: nenhum upload, nenhum armazenamento, nenhuma câmara na tela.
  const telas = ler("../../components/identidade-caf/telas-identidade.tsx") + ler("../../components/identidade-caf/confirmar-identidade.tsx");
  assert.doesNotMatch(telas, /storage|upload|getUserMedia|type="file"|FormData/);
});
