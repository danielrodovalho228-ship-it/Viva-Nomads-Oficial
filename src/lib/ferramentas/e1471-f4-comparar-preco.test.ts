/*
  E1471, fatia 4 (ordem do Gerente de 12/12/2026, mockups aprovados pelo Daniel): comparar casas, o Preço justo de cada
  casa (selo, validade, aviso quando a consulta envelhece) e o estado sem casas.
   - O Preço justo lê o MESMO motor do selo (comparador-airbnb/comparacao.ts: decidirSelo, 14 dias de validade); a tela
     só o diz por casa. Nenhuma regra nova.
   - Sem casa: a ferramenta diz o que vai aparecer e convida a anunciar; Todas as ferramentas avisa que as do dia a dia
     nascem com a primeira casa, sem esconder nenhuma (a cura E1467: Ganhos sempre dentro).
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { precoJustoDaCasa, casasParaComparar, SEM_CASAS, UMA_CASA, FERRAMENTAS_SEM_CASA } from "./comparar.ts";
import { DIAS_DADO_VALIDO } from "../comparador-airbnb/comparacao.ts";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";

const ler = (p: string) => readFileSync(p, "utf8");
const AGORA = new Date("2026-12-12T15:00:00Z");
const haDias = (d: number) => new Date(AGORA.getTime() - d * 86_400_000).toISOString();

test("P1 com o selo: diz que tem, e até quando vale (a consulta + 14 dias)", () => {
  const r = precoJustoDaCasa({ totalViva: 4000, total30: 5200, consultadoEm: haDias(3), conferencia: "confere" }, AGORA);
  assert.equal(r.estado, "justo");
  assert.equal(r.selo, true);
  assert.equal(DIAS_DADO_VALIDO, 14);
  assert.equal(r.validoAte, "2026-12-23");
  assert.equal(r.diasDesdeConsulta, 3);
  assert.equal(r.texto, "Selo válido até 23/12/2026. A consulta ao Airbnb se repete toda semana.");
});

test("P2 a consulta envelheceu (23 dias): o selo fica suspenso e a tela diz há quantos dias foi a consulta", () => {
  const r = precoJustoDaCasa({ totalViva: 4000, total30: 5200, consultadoEm: haDias(23), conferencia: "confere" }, AGORA);
  assert.equal(r.estado, "suspenso");
  assert.equal(r.selo, false);
  assert.equal(r.validoAte, null);
  assert.equal(r.diasDesdeConsulta, 23);
  assert.equal(r.texto, "A última consulta ao Airbnb foi há 23 dias. O selo fica suspenso até a próxima consulta: o dado vale 14 dias.");
});

test("P3 os outros estados do motor, cada um dito: acima (com o valor de lá e o 'até'), sem link, não confere, sem dado", () => {
  const acima = precoJustoDaCasa({ totalViva: 5300, total30: 5200, consultadoEm: haDias(2), conferencia: "confere" }, AGORA);
  assert.equal(acima.estado, "acima");
  assert.equal(acima.texto, "Sem o selo: 30 noites no Airbnb saem por R$ 5.200,00. Para ganhar o selo, o total por mês precisa ficar até R$ 5.199,00.");
  assert.equal(precoJustoDaCasa(null, AGORA).estado, "sem_link");
  assert.match(precoJustoDaCasa(null, AGORA).texto, /link do anúncio no Airbnb/);
  assert.equal(precoJustoDaCasa({ totalViva: 4000, total30: 5200, consultadoEm: haDias(2), conferencia: "diverge" }, AGORA).estado, "bloqueado");
  assert.equal(precoJustoDaCasa({ totalViva: 4000, total30: null, consultadoEm: null, conferencia: "confere" }, AGORA).estado, "sem_dado");
  for (const e of [acima, precoJustoDaCasa(null, AGORA)]) assert.equal(e.selo, false);
});

test("P4 só as casas publicadas entram na comparação (o rascunho fica fora), na ordem que vieram", () => {
  const c = casasParaComparar([
    { id: "a", status: "active" },
    { id: "b", status: "draft" },
    { id: "c", status: "paused" },
  ]);
  assert.deepEqual(c.map((x) => x.id), ["a", "c"]);
});

test("P5 a tela Comparar casas: as casas do dono lado a lado, o Preço justo de cada uma, e o estado sem casas", () => {
  const t = fonteSemComentarios(ler("src/app/(dashboard)/dashboard/comparar-casas/page.tsx"));
  assert.match(t, /listMyProperties\(\{ exigir: true \}\)/);
  assert.match(t, /casasParaComparar\(/);
  // ASSERÇÃO ALTERADA (cura da mordida do #4676): precoJustoDaCasa é chamada por telaComparar (testada em T5).
  assert.match(t, /telaComparar\(/);
  assert.match(t, /entradasPrecoJusto\(/);
  assert.match(t, /PRECO_JUSTO_COMPARADOR/);
  assert.match(t, /data-testid="comparar-casas-vazio"/);
  assert.match(t, /title=\{SEM_CASAS\.titulo\}/);
  assert.match(t, /data-testid="comparar-casas-tabela"/);
  assert.match(t, /data-testid="comparar-casa"/);
  // ASSERÇÃO ALTERADA (cura da mordida do #4676): a linha vem de telaComparar; sem a coluna, pj é null.
  assert.match(t, /data-preco-justo=\{pj\?\.estado\}/);
  assert.match(t, /<PrecoJustoBadge \/>/);
  assert.match(t, /data-testid="comparar-casas-pj-indisponivel"/);
  assert.match(t, /\{UMA_CASA\}/);
  assert.match(t, /precoDoImovel\(/);
  assert.match(SEM_CASAS.texto, /Preço justo/);
  assert.match(UMA_CASA, /segunda casa/);
  // O motor: a mesma leitura do selo (preco_justo_airbnb + decidirSelo), só para os imóveis deste dono.
  const s = fonteSemComentarios(ler("src/lib/comparador-airbnb/painel-dono.ts"));
  // ASSERÇÃO ALTERADA (cura da mordida do #4676): a leitura mudou para entradas-preco-justo.ts (cliente falso no
  // e1471-f4-cura-mordida.test.ts); painel-dono só lhe dá a conta do selo.
  const l = fonteSemComentarios(ler("src/lib/comparador-airbnb/entradas-preco-justo.ts"));
  assert.match(l, /\.from\("preco_justo_airbnb"\)/);
  assert.match(l, /\.in\("property_id", ids\)/);
  assert.match(s, /totalViva: totalVivaDoImovel/);
});

test("P6 Comparar casas entra no dia a dia da fonte única (o mesmo conjunto nos três caminhos), com a rota do dono", () => {
  const f = ler("src/config/ferramentas-dono.ts");
  assert.match(f, /id: "comparar",\s*rotulo: "Comparar casas",[\s\S]*?href: "\/dashboard\/comparar-casas",\s*grupo: "dia",\s*soComCasa: true/);
  for (const arq of ["src/components/layout/dashboard-shell.tsx", "src/config/areas-por-papel.ts"]) assert.match(ler(arq), /"\/dashboard\/comparar-casas"/, arq);
  assert.match(ler("src/config/rotas-app.ts"), /ramo\("\/dashboard\/comparar-casas"\)/);
});

test("P7 Todas as ferramentas sem casa: o aviso no dia a dia e o convite a anunciar — só as de decidir em cartão", () => {
  const t = fonteSemComentarios(ler("src/app/(dashboard)/dashboard/ferramentas/page.tsx"));
  assert.match(t, /data-testid="ferramentas-sem-casa"/);
  // ASSERÇÃO ALTERADA (Pista 4, ronda 7 do #4662, propagada): sem casa, a página é a tela 11 do mockup — as de decidir
  // e o bloco "Para o dia a dia" com a frase do mockup (SEM_CASA_DIA) e "Anunciar a minha casa".
  assert.match(t, /if \(!temImovel\) \{/);
  assert.match(t, /\{SEM_CASA_DIA\}/);
  assert.match(t, /Anunciar a minha casa/);
  assert.match(t, /ferramentasVisiveis\(\{ temImovel \}\)\.filter\(\(f\) => f\.grupo === g\.id\)/);
  assert.match(FERRAMENTAS_SEM_CASA, /primeira casa/);
});
