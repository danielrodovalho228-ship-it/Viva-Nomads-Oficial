/*
  Trava Pista 3 (#4756, divergências 1–4 do #4699): as bordas que a e1436-divergencias-mockup não fixava.
  Cada caso mata um mutante que sobrevivia na cabeça 5549de5edf:
   W1 (V2)  item de foto sem "fotoDe" (chave fora de ITENS_NIVEL): o texto leva o "de" ("Tire a foto de varal").
   W2 (V4)  internetMedida omitido mostra o nível da internet (o contrato de EntradaResumoPasso4: "Omitido: mostra o nível").
   W3 (V8)  sem alvo (próximo = Essencial, ou nenhum), a área não diz "Sem a foto …, esta área não sobe".
   W4 (V9, V11)  o motivo da análise curto demais, com e-mail ou com domínio não aparece (sem dados pessoais).
   W5 (V13) coerente: o veredito não carrega motivo nenhum.
   W6 (V14) várias fotos suspeitas: o aviso mostra o motivo da análise, como numa só.
  Roda: node --test src/lib/anuncio/e4756-divergencias-bordas-pista3.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import type { Area, NivelOuAdequacao } from "../../config/niveis.ts";
import { resumoDoNivelPasso4 } from "../niveis/resumo-passo4.ts";
import { avisoCoerenciaPartes, validarCoerencia } from "../fotos/coerencia.ts";

const PORAREA: Record<Area, NivelOuAdequacao> = {
  sono: "premium", clima: "conforto", banho: "conforto", cozinha: "premium", sala: "conforto",
  trabalho: "essencial", internet: "essencial", lavanderia: "conforto", ruido: "premium",
};
const MESA = { chave: "trabalho_mesa_cadeira", rotulo: "Mesa e cadeira de trabalho", prova: "foto" as const };

test("W1: item de foto sem fotoDe leva o 'de' no passo e na área", () => {
  const r = resumoDoNivelPasso4({
    nivel: "essencial",
    proximo: "conforto",
    porArea: PORAREA,
    falta: [{ area: "lavanderia", itens: [{ chave: "x_varal_pista3", rotulo: "Varal", prova: "foto" }] }],
    internetMedida: true,
  });
  assert.deepEqual(r.comoChegar, ["Tire a foto de varal, no imóvel, pelo celular. É o único item que falta."]);
  assert.equal(r.areas.find((a) => a.area === "lavanderia")?.texto, "Lavanderia: Conforto. Sem a foto de varal, esta área não sobe");
});

test("W2: internetMedida omitido mostra o nível da internet, não 'por medir'", () => {
  const r = resumoDoNivelPasso4({ nivel: "essencial", proximo: "conforto", porArea: PORAREA, falta: [] });
  assert.equal(r.areas.find((a) => a.area === "internet")?.texto, "Internet: Essencial");
});

test("W3: sem alvo de Conforto/Premium, nenhuma área diz que não sobe por falta de foto", () => {
  for (const proximo of ["essencial", null] as const) {
    const r = resumoDoNivelPasso4({
      nivel: proximo === null ? "premium" : "em_adequacao",
      proximo,
      porArea: PORAREA,
      falta: [{ area: "trabalho", itens: [MESA] }],
      internetMedida: true,
    });
    assert.equal(r.areas.find((a) => a.area === "trabalho")?.texto, "Trabalho: Essencial", String(proximo));
    assert.equal(r.areas.some((a) => a.texto.includes("esta área não sobe")), false, String(proximo));
  }
});

test("W4: motivo curto demais, com e-mail ou com domínio não aparece", () => {
  for (const motivo of ["A foto 5 x.", "A foto 5 é do joao@exemplo", "A foto 5 é do site exemplo.com.br", "A foto 5 vem de exemplo.net"]) {
    const v = validarCoerencia({ mesmo_imovel: false, suspeitas: [5], motivo }, 8);
    assert.equal(v?.motivo, undefined, motivo);
    assert.equal(avisoCoerenciaPartes(v)?.texto.startsWith("A foto 5 não parece do mesmo imóvel das outras."), true, motivo);
  }
  // Controlo: com 12 caracteres, a falar da foto, passa.
  assert.equal(validarCoerencia({ mesmo_imovel: false, suspeitas: [5], motivo: "A foto 5 xyz" }, 8)?.motivo, "A foto 5 xyz.");
});

test("W5: coerente, o veredito não leva motivo", () => {
  const v = validarCoerencia({ mesmo_imovel: true, suspeitas: [], motivo: "A foto 1 mostra a mesma sala das outras." }, 8);
  assert.deepEqual(v, { misturado: false, suspeitas: [] });
});

test("W6: várias fotos suspeitas mostram o motivo da análise", () => {
  const v = validarCoerencia({ mesmo_imovel: false, suspeitas: [5, 2], motivo: "As fotos 2 e 5 mostram outro piso." }, 8);
  assert.deepEqual(v, { misturado: true, suspeitas: [2, 5], motivo: "As fotos 2 e 5 mostram outro piso." });
  assert.equal(
    avisoCoerenciaPartes(v)?.texto,
    'As fotos 2 e 5 mostram outro piso. Confira: se forem de outro imóvel, retire. Se forem deste, toque em "São deste imóvel".',
  );
});
