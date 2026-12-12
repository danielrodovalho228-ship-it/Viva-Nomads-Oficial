/*
  E1454 fatia 4 (12/12) — a barreira para quem não entrou ("Deslogado: a isca" no mockup do celular), com as cercas da
  adenda. Regras puras:
   • I1 perto: aberto até à 2.ª categoria; a partir da 3.ª, atrás do login (o corte é na ordem em que o bloco mostra);
   • I2 avaliações: a mais recente aberta; da 2.ª em diante, atrás do login;
   • I3 junto a cada fecho, um resumo curto e verdadeiro do que está atrás do login (contagem e categorias reais);
   • I4 o regresso depois do login é só para endereços internos do site (o próprio anúncio, na secção de onde saiu);
   • I5 o cartão suave aparece ao 3.º anúncio diferente aberto, sai com "Agora não" e não volta durante 30 dias;
   • I6 sem padrões enganosos: nada de contagem decrescente, urgência ou "últimas vagas" nos textos da barreira; o preço
     total não entra na barreira.
  Roda: node --test src/lib/anuncio/e1454-fatia4.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { safeInternalPath } from "../safe-redirect.ts";
import {
  CATEGORIAS_ABERTAS,
  AVALIACOES_ABERTAS,
  TEXTOS_ISCA,
  dividirIsca,
  resumoPertoAtrasDoLogin,
  resumoAvaliacoesFechadas,
  urlEntrarVoltandoAqui,
  registrarAnuncioVisto,
  mostrarCartaoSuave,
  DIAS_SEM_CARTAO,
} from "./isca.ts";

const cat = (c: string) => ({ c });
const pela = (i: { c: string }) => i.c;

test("I1: perto aberto até à 2.ª categoria; a partir da 3.ª, atrás do login", () => {
  assert.equal(CATEGORIAS_ABERTAS, 2);
  const l = [cat("transporte"), cat("mercado"), cat("farmacia"), cat("academia")];
  assert.deepEqual(dividirIsca(l, pela), { abertos: [cat("transporte"), cat("mercado")], fechados: [cat("farmacia"), cat("academia")] });
  // Duas linhas da mesma categoria contam como uma.
  const g = [cat("saude"), cat("saude"), cat("educacao"), cat("mercado"), cat("saude")];
  assert.deepEqual(dividirIsca(g, pela), { abertos: [cat("saude"), cat("saude"), cat("educacao")], fechados: [cat("mercado"), cat("saude")] });
  // Até duas categorias: nada fica atrás do login.
  assert.deepEqual(dividirIsca([cat("a"), cat("b"), cat("a")], pela), { abertos: [cat("a"), cat("b"), cat("a")], fechados: [] });
  assert.deepEqual(dividirIsca([], pela), { abertos: [], fechados: [] });
});

test("I2: a avaliação mais recente aberta; da 2.ª em diante, atrás do login", () => {
  assert.equal(AVALIACOES_ABERTAS, 1);
  assert.deepEqual(dividirIsca(["r1", "r2", "r3"], (_, n) => String(n), AVALIACOES_ABERTAS), { abertos: ["r1"], fechados: ["r2", "r3"] });
});

test("I3: o resumo de cada fecho diz o que está atrás do login, com números e categorias reais", () => {
  assert.equal(resumoPertoAtrasDoLogin(["Farmácia", "Academia e esporte", "Saúde"]), "Atrás do login: mais 3 lugares (Farmácia, Academia e esporte e Saúde).");
  assert.equal(resumoPertoAtrasDoLogin(["Saúde", "Saúde"]), "Atrás do login: mais 2 lugares (Saúde).");
  assert.equal(resumoPertoAtrasDoLogin(["Mercado"]), "Atrás do login: mais 1 lugar (Mercado).");
  assert.equal(resumoAvaliacoesFechadas(1), "Atrás do login: mais 1 avaliação, com o texto completo.");
  assert.equal(resumoAvaliacoesFechadas(4), "Atrás do login: mais 4 avaliações, com o texto completo.");
  assert.match(TEXTOS_ISCA.calendario, /^Atrás do login: os dias livres e ocupados/);
  assert.match(TEXTOS_ISCA.calendario, /preço total fica sempre à vista/);
  assert.equal(TEXTOS_ISCA.volta, "É grátis. Depois de entrar, você volta exatamente aqui.");
});

test("I4: a volta depois do login é só para o próprio anúncio, na secção de onde saiu (endereço interno)", () => {
  const u = urlEntrarVoltandoAqui("ube-003", "localizacao");
  assert.equal(u, "/auth?redirect=%2Fimoveis%2Fube-003#localizacao");
  const destino = new URLSearchParams(u.slice(u.indexOf("?"), u.indexOf("#"))).get("redirect")!;
  assert.equal(safeInternalPath(destino), "/imoveis/ube-003", "o /auth aceita o destino tal como vai");
  // Um id estranho nunca sai do site: vira parte do caminho, codificado.
  const mau = urlEntrarVoltandoAqui("//evil.com", "avaliacoes");
  const d2 = new URLSearchParams(mau.slice(mau.indexOf("?"), mau.indexOf("#"))).get("redirect")!;
  assert.equal(d2, "/imoveis/%2F%2Fevil.com");
  assert.equal(safeInternalPath(d2), d2);
  // Secção desconhecida: volta ao topo do anúncio, sem âncora.
  assert.equal(urlEntrarVoltandoAqui("ube-003", "javascript:alert(1)" as never), "/auth?redirect=%2Fimoveis%2Fube-003");
});

test("I5: cartão suave ao 3.º anúncio diferente; 'Agora não' cala-o por 30 dias", () => {
  let v: string[] = [];
  v = registrarAnuncioVisto(v, "a");
  v = registrarAnuncioVisto(v, "a");
  v = registrarAnuncioVisto(v, "b");
  assert.equal(mostrarCartaoSuave(v, null, 0), false, "2 anúncios diferentes");
  v = registrarAnuncioVisto(v, "c");
  assert.deepEqual(v, ["a", "b", "c"]);
  assert.equal(mostrarCartaoSuave(v, null, 0), true, "3.º anúncio");
  const dia = 86_400_000;
  assert.equal(DIAS_SEM_CARTAO, 30);
  assert.equal(mostrarCartaoSuave(v, 1_000, 1_000 + 29 * dia), false, "fechado há 29 dias");
  assert.equal(mostrarCartaoSuave(v, 1_000, 1_000 + 31 * dia), true, "fechado há 31 dias");
  // A lista não cresce sem fim (só os últimos 20).
  for (let n = 0; n < 40; n++) v = registrarAnuncioVisto(v, `x${n}`);
  assert.equal(v.length, 20);
  assert.equal(v[19], "x39");
  // Lixo guardado no aparelho não quebra.
  assert.deepEqual(registrarAnuncioVisto("lixo" as never, "a"), ["a"]);
});

test("I6: sem padrões enganosos nos textos da barreira (nada de urgência, contagem ou culpa)", () => {
  const todos = [...Object.values(TEXTOS_ISCA), resumoPertoAtrasDoLogin(["Saúde"]), resumoAvaliacoesFechadas(2)].join(" ");
  assert.doesNotMatch(todos, /últim[ao]s?|só hoje|agora mesmo|corra|rápido|expira|restam|perder|não perca|\d+ pessoas/i);
  assert.match(TEXTOS_ISCA.agoraNao, /^Agora não$/);
});
