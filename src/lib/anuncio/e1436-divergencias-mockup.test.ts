/*
  #4699, divergências com o mockup e1436-cadastro-completo (Etapas 3 e 4), aprovadas pelo Gerente a 14/12:
   V1  "Como chegar ao …": o item da foto com artigos ("da mesa e da cadeira de trabalho") e, quando é o único item de
       foto que falta, "É o único item que falta.";
   V2  "Área a área": a área que trava diz porquê ("Sem a foto da mesa e da cadeira, esta área não sobe"), a internet
       sem medição diz "por medir" e o ruído diz de onde vem. "Cozinha e refeição" fica (o nome da área no site);
   V3  a foto suspeita mostra o motivo da análise ("A foto 5 mostra uma fachada diferente das outras."), como no mockup.
       Sem motivo válido, fica a frase genérica. O motivo não é gravado (0391: nenhum texto do modelo na tabela).
  Roda: node --test src/lib/anuncio/e1436-divergencias-mockup.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";
import { AREAS, ITENS_NIVEL, MATRIZ, type Area, type NivelOuAdequacao } from "../../config/niveis.ts";
import { nivelDaArea } from "../niveis/regras.ts";
import { resumoDoNivelPasso4 } from "../niveis/resumo-passo4.ts";
import { avisoCoerenciaPartes, validarCoerencia, COERENCIA_SYSTEM_PROMPT } from "../fotos/coerencia.ts";

const ler = (rel: string) => fonteSemComentarios(readFileSync(new URL(`../../../${rel}`, import.meta.url), "utf8"));

// O exemplo da Etapa 4 do mockup: Essencial por causa do trabalho; falta a foto da mesa e da cadeira e medir a internet.
const PORAREA: Record<Area, NivelOuAdequacao> = {
  sono: "premium", clima: "conforto", banho: "conforto", cozinha: "premium", sala: "conforto",
  // Asserção alterada (divergência 4, 14/12): ruído era "conforto", nível que a regra não dá (ver V4).
  trabalho: "essencial", internet: "essencial", lavanderia: "conforto", ruido: "premium",
};
const item = (chave: string) => {
  const i = ITENS_NIVEL.find((x) => x.chave === chave)!;
  return { chave: i.chave, rotulo: i.rotulo, prova: i.prova };
};
const EXEMPLO = {
  nivel: "essencial" as const,
  proximo: "conforto" as const,
  porArea: PORAREA,
  falta: [
    { area: "trabalho" as const, itens: [item("trabalho_mesa_cadeira")] },
    { area: "internet" as const, itens: [item("internet_medida_quarto"), item("internet_medida_trabalho")] },
  ],
  internetMedida: false,
};

test("V1: 'Como chegar' diz a foto com artigos e avisa quando é o único item que falta (mockup, Etapa 4)", () => {
  const r = resumoDoNivelPasso4(EXEMPLO);
  assert.deepEqual(r.comoChegar, [
    "Tire a foto da mesa e da cadeira de trabalho, no imóvel, pelo celular. É o único item que falta.",
    "Meça a internet no imóvel, pelo celular, para a área de internet entrar na conta.",
  ]);
  // Dois itens de foto: cada um com o seu artigo, e nenhum é "o único".
  const dois = resumoDoNivelPasso4({
    ...EXEMPLO,
    falta: [{ area: "cozinha", itens: [item("cozinha_microondas"), item("mesa_jantar_todos")] }],
  });
  assert.deepEqual(dois.comoChegar, [
    "Tire a foto do micro-ondas, no imóvel, pelo celular.",
    "Tire a foto da mesa de jantar para todos, no imóvel, pelo celular.",
  ]);
  for (const i of ITENS_NIVEL.filter((x) => x.prova === "foto")) {
    const fotoDe = (i as { fotoDe?: string }).fotoDe;
    assert.match(fotoDe ?? "", /^(o|a|os|as) \S/, `${i.chave}: o texto da foto, com artigo`);
  }
});

test("V2: 'Área a área' com o porquê da área que trava, a internet por medir e a origem do ruído (mockup, Etapa 4)", () => {
  const r = resumoDoNivelPasso4(EXEMPLO);
  assert.deepEqual(
    r.areas.map((a) => a.texto),
    [
      "Sono: Premium",
      "Clima: Conforto",
      "Banho: Conforto",
      "Cozinha e refeição: Premium",
      "Sala: Conforto",
      "Trabalho: Essencial. Sem a foto da mesa e da cadeira, esta área não sobe",
      "Internet: por medir. A medição é feita no imóvel, pelo celular",
      "Lavanderia: Conforto",
      // Asserção alterada (divergência 4, 14/12): era "Ruído: Conforto, …"; o mockup corrigido diz Premium.
      "Ruído: Premium, pelas perguntas do endereço",
    ],
  );
  // Com a internet medida, ela mostra o nível como as outras.
  const medida = resumoDoNivelPasso4({ ...EXEMPLO, internetMedida: true });
  assert.equal(medida.areas.find((a) => a.area === "internet")?.texto, "Internet: Essencial");
  // O bloco do nível passa ao resumo se há medição da internet.
  assert.match(ler("src/components/niveis/nivel-cadastro.tsx"), /internetMedida: base\.medidas\.length > 0/);
});

test("V3: a foto suspeita mostra o motivo da análise (mockup, Etapa 3); sem motivo válido, a frase genérica", () => {
  const MOCKUP = 'A foto 5 mostra uma fachada diferente das outras. Confira: se for de outro imóvel, retire. Se for deste, toque em "É deste imóvel".';
  const v = validarCoerencia({ mesmo_imovel: false, suspeitas: [5], motivo: "  A foto 5 mostra uma fachada diferente das outras  " }, 8);
  assert.equal(v?.motivo, "A foto 5 mostra uma fachada diferente das outras.");
  assert.equal(avisoCoerenciaPartes(v)?.texto, MOCKUP);
  // Motivo que não fala da foto, com endereço de site ou longo demais: não aparece.
  for (const motivo of ["Parece outro lugar.", "A foto 5 é de www.exemplo.com", `A foto 5 ${"x".repeat(200)}`, 42]) {
    const g = validarCoerencia({ mesmo_imovel: false, suspeitas: [5], motivo }, 8);
    assert.equal(g?.motivo, undefined, String(motivo));
    assert.equal(avisoCoerenciaPartes(g)?.texto.startsWith("A foto 5 não parece do mesmo imóvel das outras."), true);
  }
  // O modelo é pedido a escrever o motivo nesta forma.
  assert.match(COERENCIA_SYSTEM_PROMPT, /comece por "A foto N" \(ou "As fotos N e M"\)/);
  // O motivo não é gravado: a tabela (0391) não guarda texto do modelo.
  const acoes = ler("src/lib/data/coerencia-actions.ts");
  assert.doesNotMatch(acoes, /motivo/);
});

// Divergência 4 (Gerente, 14/12): o exemplo da Etapa 4 tem de sair da regra aprovada do Premium. O ruído tem um só item
// (ruido_controlado) para Conforto e Premium; controlado, a área é Premium. Mockup antes: "Ruído: Conforto, pelas
// perguntas do endereço". Mockup corrigido: "Ruído: Premium, pelas perguntas do endereço". O código não muda.
test("V4: o exemplo da Etapa 4 sai da regra; o ruído controlado é Premium e nunca Conforto (divergência 4)", () => {
  const FATOS_DO_EXEMPLO = new Set<string>([
    ...MATRIZ.sono.essencial, ...MATRIZ.sono.conforto, ...MATRIZ.sono.premium,
    ...MATRIZ.clima.essencial, ...MATRIZ.clima.conforto,
    ...MATRIZ.banho.essencial, ...MATRIZ.banho.conforto,
    ...MATRIZ.cozinha.essencial, ...MATRIZ.cozinha.conforto, ...MATRIZ.cozinha.premium,
    ...MATRIZ.sala.conforto,
    ...MATRIZ.internet.essencial,
    ...MATRIZ.lavanderia.essencial, ...MATRIZ.lavanderia.conforto,
    "ruido_controlado",
  ]);
  const daRegra = Object.fromEntries(AREAS.map((a) => [a, nivelDaArea(a, FATOS_DO_EXEMPLO)]));
  assert.deepEqual(daRegra, PORAREA, "o exemplo do mockup é o que a regra calcula");
  // O ruído só tem dois estados possíveis: Essencial (sem controle) ou Premium (controlado).
  assert.equal(nivelDaArea("ruido", new Set()), "essencial");
  assert.equal(nivelDaArea("ruido", new Set(["ruido_controlado"])), "premium");
  const r = resumoDoNivelPasso4(EXEMPLO);
  assert.equal(r.areas.find((a) => a.area === "ruido")?.texto, "Ruído: Premium, pelas perguntas do endereço");
  assert.equal(
    r.premium,
    "Para o Premium, todas as áreas têm de estar em Premium. Hoje faltam clima, banho, sala, trabalho, internet e lavanderia subirem.",
  );
});
