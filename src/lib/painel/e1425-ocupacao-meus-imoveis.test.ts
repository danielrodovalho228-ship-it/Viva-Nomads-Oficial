/*
  E1425, destinos do menu (mockup menu-destinos-celular, tela 7, aprovado pelo Daniel a 12/12): Meus imóveis diz, em cada
  casa no ar, se está ocupada e quando fica livre ("Ocupada até 08/02/2027. Livre a partir de 09/02/2027." / "Livre agora.").
  Sem conta nova: a ocupação é a do E1298 (lerOcupacao: contrato que ocupa, agenda importada, bloqueio do dono) e o
  "Livre…" é o rótulo do cartão da busca (rotuloLivreNoCartao, E1306). "Ocupada" só com estadia de verdade (contrato ou
  agenda importada); o bloqueio do dono não é "ocupada", só empurra o "Livre a partir de". Falhou a leitura → nenhuma
  linha (nunca "Livre agora" por palpite).
  Roda: node --test src/lib/painel/e1425-ocupacao-meus-imoveis.test.ts
*/
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";
import { linhaDaOcupacao } from "./ocupacao-meus-imoveis.ts";

// 12/12/2026, meio-dia em Brasília.
const HOJE = new Date("2026-12-12T15:00:00Z");
const casa = { availableFrom: "2026-01-01", minPeriodDays: 30 };

test("sem ocupação e já disponível: 'Livre agora.'", () => {
  assert.equal(linhaDaOcupacao(casa, [], HOJE), "Livre agora.");
});

test("disponível só no futuro: 'Livre a partir de dd/mm/aaaa.'", () => {
  assert.equal(linhaDaOcupacao({ ...casa, availableFrom: "2027-01-10" }, [], HOJE), "Livre a partir de 10/01/2027.");
});

test("contrato a correr hoje: 'Ocupada até <fim>. Livre a partir de <dia seguinte>.'", () => {
  const faixas = [{ inicio: "2026-11-09", fim: "2027-02-08", tipo: "ocupado" as const }];
  assert.equal(linhaDaOcupacao(casa, faixas, HOJE), "Ocupada até 08/02/2027. Livre a partir de 09/02/2027.");
});

test("estadias encostadas (contrato e agenda importada): ocupada até o fim da última", () => {
  const faixas = [
    { inicio: "2026-11-09", fim: "2027-01-08", tipo: "ocupado" as const },
    { inicio: "2027-01-09", fim: "2027-03-01", tipo: "ocupado" as const },
  ];
  assert.match(linhaDaOcupacao(casa, faixas, HOJE) ?? "", /^Ocupada até 01\/03\/2027\. /);
});

test("estadia que começa depois de hoje não faz 'Ocupada' hoje", () => {
  const faixas = [{ inicio: "2027-03-01", fim: "2027-05-31", tipo: "ocupado" as const }];
  assert.equal(linhaDaOcupacao(casa, faixas, HOJE), "Livre agora.");
});

test("bloqueio do dono a cobrir hoje: não é 'Ocupada'; o 'Livre a partir de' passa para depois do bloqueio", () => {
  const faixas = [{ inicio: "2026-12-01", fim: "2026-12-31", tipo: "bloqueado" as const }];
  assert.equal(linhaDaOcupacao(casa, faixas, HOJE), "Livre a partir de 01/01/2027.");
});

test("sem a data de disponibilidade: só a ocupação, ou nenhuma linha", () => {
  const faixas = [{ inicio: "2026-11-09", fim: "2027-02-08", tipo: "ocupado" as const }];
  assert.equal(linhaDaOcupacao({ availableFrom: null, minPeriodDays: 30 }, faixas, HOJE), "Ocupada até 08/02/2027.");
  assert.equal(linhaDaOcupacao({ availableFrom: null, minPeriodDays: 30 }, [], HOJE), null);
});

test("a página: lê a ocupação SÓ das casas no ar, pela leitura do E1298; falhou → nenhuma linha", () => {
  const fonte = fonteSemComentarios(readFileSync("src/app/(dashboard)/dashboard/imoveis/page.tsx", "utf8"));
  assert.match(fonte, /lerOcupacao\(/);
  assert.match(fonte, /status\s*===\s*"active"/);
  assert.match(fonte, /contratos:\s*createAdminClient\(\)/);
  assert.match(fonte, /\.catch\(\s*\(\)\s*=>\s*null\s*\)/);
  assert.match(fonte, /linhaDaOcupacao\(/);
  assert.match(fonte, /<MyPropertiesClient[^>]*\bocupacao=\{ocupacao\}/);
});

test("o cartão: a linha da ocupação no anúncio no ar, logo depois do nível", () => {
  const fonte = fonteSemComentarios(readFileSync("src/app/(dashboard)/dashboard/imoveis/imoveis-client.tsx", "utf8"));
  assert.match(fonte, /ocupacao\?:\s*Record<string,\s*string>/);
  assert.match(fonte, /p\.status\s*===\s*"active"\s*&&\s*ocupacao\[p\.id\]/);
  assert.match(fonte, /data-testid="meu-anuncio-ocupacao"/);
  assert.ok(fonte.indexOf('data-testid="meu-anuncio-nivel"') < fonte.indexOf('data-testid="meu-anuncio-ocupacao"'), "depois do nível");
});
