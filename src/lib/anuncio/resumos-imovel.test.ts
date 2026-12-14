import test from "node:test";
import assert from "node:assert/strict";
import {
  destaquesDoImovel,
  descricaoPrecisaMostrarMais,
  linhasBomSaber,
  LIMITE_DESCRICAO_CURTA,
  PROTECOES_VIVA,
  RESUMO_SEGURANCA,
  RESUMO_SEGURANCA_SEM_DECLARACAO,
  VER_BLOCO_PRIVACIDADE,
  SEGURANCA_SEM_DECLARACAO,
} from "./resumos-imovel.ts";
import { SAMPLE_PROPERTIES } from "../properties.ts";
import { regrasDaEstadia } from "./regras-estadia.ts";
import { achadosNoTexto } from "../varredura-texto.ts";
import { fraseInternetAnuncio } from "../internet.ts";
import type { Property } from "../types.ts";

const base = {
  proximities: undefined,
  readyToLiveBadge: false,
  tagHomeOffice: false,
  workFeatures: [],
  parkingSpots: 0,
  description: "",
} as unknown as Property;
const com = (p: Partial<Property>): Property => ({ ...base, ...p }) as Property;

test("sem dado real não há destaque (nada inventado)", () => {
  assert.deepEqual(destaquesDoImovel(base), []);
});

test("proximidade de saúde/educação cadastrada vira destaque, com o nome real", () => {
  const d = destaquesDoImovel(
    com({ proximities: [{ category: "saude", name: "HC-UFU", distanciaM: 820 }] }),
  );
  assert.equal(d.length, 1);
  assert.match(d[0].titulo, /HC-UFU/);
  assert.equal(d[0].detalhe, "a 800 m");
  // PERTO-B: só texto livre antigo (sem distância calculada) não vira destaque.
  assert.deepEqual(destaquesDoImovel(com({ proximities: [{ category: "saude", name: "HC-UFU", note: "10 min a pé" }] })), []);
});

test("máximo de 3 destaques, na ordem de prioridade", () => {
  const d = destaquesDoImovel(
    com({
      proximities: [
        { category: "saude", name: "Hospital A", distanciaM: 1200 },
        { category: "educacao", name: "Universidade B", distanciaM: 900 },
      ],
      readyToLiveBadge: true,
      tagHomeOffice: true,
      parkingSpots: 2,
    }),
  );
  assert.equal(d.length, 3);
  assert.match(d[0].titulo, /Hospital A/);
  assert.match(d[1].titulo, /Universidade B/);
  // E259 (9): a comodidade principal (trabalho) vem antes de "Pronto para morar".
  assert.equal(d[2].titulo, "Espaço para trabalhar");
});

test("E259 (9): as comodidades principais viram destaque (antes só '1 vaga de garagem'); crianças vira regra", () => {
  const amenities = ["Home office / escritório dedicado", "Internet fibra de alta velocidade", "Mesa de trabalho", "Ar-condicionado"];
  const d = destaquesDoImovel(com({ amenities, internetMbps: 500, parkingSpots: 1 }));
  assert.deepEqual(d.map((x) => x.chave), ["trabalho", "internet", "ar"]);
  assert.equal(d[0].detalhe, "Com mesa de trabalho");
  assert.equal(d[1].titulo, "Internet fibra");
  assert.equal(d[1].detalhe, "500 Mbps informados");
  // Só a velocidade (sem a comodidade marcada) também conta como internet.
  assert.deepEqual(destaquesDoImovel(com({ internetMbps: 300 })).map((x) => x.titulo), ["Internet"]);
  // Asserção alterada (E1454 fatia 1, 12/12): as regras já não estão no Bom saber; "Crianças" é linha do bloco único "Regras da estadia".
  assert.ok(regrasDaEstadia(com({ childrenAllowed: true })).some((r) => r.chave === "criancas" && r.valor === "Aceita"));
  assert.ok(regrasDaEstadia(com({ childrenAllowed: false })).some((r) => r.chave === "criancas" && r.valor === "Não aceita"));
});

test("espaço de trabalho e vaga só aparecem com dado", () => {
  const d = destaquesDoImovel(com({ tagHomeOffice: true, parkingSpots: 1 }));
  assert.deepEqual(d.map((x) => x.chave), ["trabalho", "vaga"]);
  assert.equal(d[1].titulo, "1 vaga de garagem");
  assert.equal(destaquesDoImovel(com({ parkingSpots: 3 }))[0].titulo, "3 vagas de garagem");
});

test("proximidade de mercado/transporte não vira destaque", () => {
  assert.deepEqual(
    destaquesDoImovel(com({ proximities: [{ category: "mercado", name: "Mercado X" }] })),
    [],
  );
});

test("descrição curta não pede 'Mostrar mais'; longa pede", () => {
  assert.equal(descricaoPrecisaMostrarMais("curta"), false);
  assert.equal(descricaoPrecisaMostrarMais("a".repeat(LIMITE_DESCRICAO_CURTA)), false);
  assert.equal(descricaoPrecisaMostrarMais("a".repeat(LIMITE_DESCRICAO_CURTA + 1)), true);
  assert.equal(descricaoPrecisaMostrarMais(undefined), false);
});

test("Bom saber: 4 linhas fixas (a manutenção entra no bloco), sem inventar regra", () => {
  const l = linhasBomSaber(com({ maxGuests: 2, petsAllowed: false, checkinAfter: "14:00", checkoutBefore: "11:00" }));
  // Asserção alterada (E1454 fatia 1, 12/12): o 1º tema é "Caução e pagamento"; as regras da casa saíram (vivem só em "Regras da estadia").
  assert.deepEqual(l.map((x) => x.chave), ["caucao", "cancelamento", "seguranca", "manutencao"]);
  // E98-A: o compromisso de manutenção vem da mesma fonte do texto antigo, um prazo por linha.
  assert.equal(l[3].titulo, "Manutenção");
  // E817: a régua única — resposta e solução por prioridade, quem resolve, como acionar e o que acontece no atraso.
  assert.equal(l[3].resumo, "Urgente (sem água, sem luz, vazamento): resposta em até 4 h, solução provisória em até 24 h e definitiva em até 72 h");
  assert.equal(l[3].detalhe.length, 5);
  assert.match(l[3].detalhe[2], /^Baixa \(.*\): resposta em até 72 h e solução em até 7 dias$/);
  assert.match(l[3].detalhe[3], /^Quem resolve é o proprietário/);
  assert.match(l[3].detalhe[4], /^Se o prazo de solução vencer/);
  // Asserção alterada (E1454 fatia 1, 12/12): pets, entrada e saída passaram para "Regras da estadia" (rótulo curto e valor).
  const r = Object.fromEntries(regrasDaEstadia(com({ maxGuests: 2, petsAllowed: false, checkinAfter: "14:00", checkoutBefore: "11:00" })).map((x) => [x.chave, x.valor]));
  assert.equal(r.pets, "Não aceita");
  assert.equal(r.entrada, "A partir das 14:00");
  assert.equal(r.saida, "Até as 11:00");
});

test("Segurança: proteções da Viva sempre; sem declaração, convida a perguntar pelo chat", () => {
  const vazio = linhasBomSaber(base)[2];
  // Asserção alterada (E1454 fatia 2, 12/12): a frase-resumo do Segurança é a do mockup aprovado, com ou sem declaração
  // (o resumo voltou a aparecer, no botão fechado, e o declarado mora só no bloco Privacidade, E532).
  assert.equal(vazio.resumo, RESUMO_SEGURANCA);
  assert.doesNotMatch(vazio.resumo + vazio.detalhe.join(" "), /não informad/i);
  assert.deepEqual(vazio.detalhe, [...PROTECOES_VIVA, SEGURANCA_SEM_DECLARACAO]);
  const decl = linhasBomSaber(
    com({
      privacidade: {
        semCamerasInterior: true,
        camerasExternas: "portaria",
        tipoAcesso: "chave",
        senhaTrocadaEstadia: false,
      },
    }),
  )[2];
  // Asserção alterada (E1454 fatia 2, 12/12): o declarado já não vai para o resumo (mora no bloco Privacidade, E532).
  assert.equal(decl.resumo, RESUMO_SEGURANCA);
  assert.doesNotMatch(decl.resumo, /Sem câmeras no interior|portaria|Acesso: Chave/);
  // Proteções da Viva primeiro, depois o que o anunciante declarou.
  assert.deepEqual(decl.detalhe.slice(0, PROTECOES_VIVA.length), [...PROTECOES_VIVA]);
  assert.ok(!decl.detalhe.includes("Acesso: Chave"), "E532: o declarado mora no bloco Privacidade");
  assert.ok(!decl.detalhe.includes(SEGURANCA_SEM_DECLARACAO));
});

test("Cancelamento: nada é cobrado antes do contrato; Caução e saída antecipada sem regra nova", () => {
  // Asserção alterada (E1454 fatia 1, 12/12): o cancelamento passou a 2º tema (o 1º é "Caução e pagamento"); procura-se pela chave.
  const c = linhasBomSaber(base).find((x) => x.chave === "cancelamento")!;
  // Asserção alterada (E1454 fatia 2, 12/12): a frase-resumo do botão fechado é a do mockup aprovado.
  assert.equal(c.resumo, "Nada é cobrado antes da assinatura");
  const t = c.detalhe.join(" ");
  assert.match(t, /contrato assinado pelas duas partes/);
  assert.match(t, /Antes da assinatura, nada é cobrado/);
  assert.match(t, /Caução fica registrada.*conferência de saída/);
  assert.match(t, /saída antecipada estão no contrato/);
  assert.match(t, /nunca retém o valor mensal/);
});

test("gavetas do Bom saber sem palavra proibida — base e os 15 anúncios de exemplo (t118 não abre gavetas)", () => {
  for (const p of [base, ...SAMPLE_PROPERTIES]) {
    for (const l of linhasBomSaber(p)) {
      // Asserção alterada (Gerente, 14/12/2026: "Conferência de entrada" passa a "Vistoria de entrada" no texto público, pela decisão do Daniel, CK-22); "vistoria de entrada" é a única "vistoria" aceite aqui.
      const texto = [l.titulo, l.resumo, ...l.detalhe].join("\n").replace(/[Vv]istoria de entrada/g, "");
      assert.deepEqual(achadosNoTexto(texto, { termos: true, vocabulario: true }), [], `${p.id ?? "base"} · ${l.chave}`);
    }
  }
});

test("os 15 anúncios de exemplo declaram câmeras e acesso (Segurança nunca cai no 'a confirmar')", () => {
  assert.equal(SAMPLE_PROPERTIES.length, 15);
  for (const p of SAMPLE_PROPERTIES) {
    const seg = linhasBomSaber(p)[2];
    // Asserção alterada (E1454 fatia 2, 12/12): o resumo é a frase do mockup; o "nunca cai no 'a confirmar'" prova-se no
    // detalhe, que aponta para o bloco Privacidade (onde moram as câmeras e o acesso declarados).
    assert.notEqual(seg.resumo, RESUMO_SEGURANCA_SEM_DECLARACAO, p.id);
    assert.equal(seg.resumo, RESUMO_SEGURANCA, p.id);
    assert.ok(seg.detalhe.includes(VER_BLOCO_PRIVACIDADE), p.id);
  }
});

test("ube-005: a internet aparece só como 'Internet fibra' (sem 'Internet boa')", () => {
  const p = SAMPLE_PROPERTIES.find((x) => x.id === "ube-005")!;
  const frase = fraseInternetAnuncio(p.internetTier!, [...(p.workFeatures ?? []), ...(p.amenities ?? [])]);
  assert.match(frase, /^Internet fibra/);
  assert.doesNotMatch(frase, /Internet boa/);
  // Sem fibra declarada, a frase da categoria não muda (nada inventado).
  assert.match(fraseInternetAnuncio("trabalho_remoto", ["Wi-Fi"]), /^Internet para trabalho remoto, informada pelo proprietário \(não medida\)/);
});

test("texto não promete cancelamento nem chama de temporada/art. 48", () => {
  const todos = linhasBomSaber(base).map((x) => x.resumo + x.detalhe.join(" ")).join(" ");
  // Asserção alterada (Gerente, 14/12/2026: "Conferência de entrada" passa a "Vistoria de entrada" no texto público, pela decisão do Daniel, CK-22); "vistoria de entrada" é a única "vistoria" aceite aqui.
  assert.doesNotMatch(todos.replace(/[Vv]istoria de entrada/g, ""), /temporada|art\. ?48|8\.245|apartamento|vistoria/i);
});
