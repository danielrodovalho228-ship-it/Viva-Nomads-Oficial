/*
  E1471, fatia 4 — cura da mordida da Pista 3 continuação no #4676 (veredito DEFEITO leve, cabeça c5eb74dd):
   1. a leitura do Preço justo (lerEntradasPrecoJusto) testada com um cliente falso: a falha rejeita, as linhas viram o
      mapa (sem total → null), sem ids não se lê nada;
   2. as decisões da tela Comparar casas numa função pura (telaComparar), cada caso testado: sem casas, uma casa, chave
      desligada, leitura que falhou (aviso e "—", nunca "sem link"), selo só com o selo do motor;
   3. os menores: dias inteiros, consulta no futuro, o texto do suspenso, os textos de bloqueado e sem dado.
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { precoJustoDaCasa, telaComparar, deveLerPrecoJusto, lerPrecoJustoParaTela, TRACO_SEM_LEITURA } from "./comparar.ts";
import { lerEntradasPrecoJusto } from "../comparador-airbnb/entradas-preco-justo.ts";
import type { EntradaSelo } from "../comparador-airbnb/comparacao.ts";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";

const ler = (p: string) => readFileSync(p, "utf8");
const AGORA = new Date("2026-12-12T15:00:00Z");
const haDias = (d: number) => new Date(AGORA.getTime() - d * 86_400_000).toISOString();

function clienteFalso(resposta: { data: unknown; error: unknown }) {
  const chamadas: { from: string[]; select: string[]; in: [string, string[]][] } = { from: [], select: [], in: [] };
  const admin = {
    from(t: string) {
      chamadas.from.push(t);
      return {
        select(c: string) {
          chamadas.select.push(c);
          return {
            in(col: string, ids: string[]) {
              chamadas.in.push([col, ids]);
              return Promise.resolve(resposta);
            },
          };
        },
      };
    },
  };
  return { admin, chamadas };
}
const deps = { colunas: "id, monthly_price", totalViva: (p: { v: number }) => p.v };

test("L1 a leitura do Preço justo que falha REJEITA (a tela diz que não leu; nunca vira 'sem selo')", async () => {
  const { admin } = clienteFalso({ data: null, error: { message: "boom" } });
  await assert.rejects(() => lerEntradasPrecoJusto(admin as never, ["a"], deps as never), /Preço justo/);
});

test("L2 as linhas viram o mapa por casa: total por mês da Viva, total das 30 noites (sem total → null), consulta e conferência", async () => {
  const { admin, chamadas } = clienteFalso({
    data: [
      { property_id: "a", conferencia: "confere", total_30_noites: "5200", consultado_em: "2026-12-10T00:00:00Z", properties: { v: 4000 } },
      { property_id: "b", conferencia: "diverge", total_30_noites: null, consultado_em: null, properties: { v: 3000 } },
    ],
    error: null,
  });
  const m = await lerEntradasPrecoJusto(admin as never, ["a", "b", "c"], deps as never);
  assert.deepEqual(chamadas.from, ["preco_justo_airbnb"]);
  assert.match(chamadas.select[0], /properties!inner\(id, monthly_price\)/);
  assert.deepEqual(chamadas.in, [["property_id", ["a", "b", "c"]]]);
  assert.deepEqual(m.get("a"), { totalViva: 4000, total30: 5200, consultadoEm: "2026-12-10T00:00:00Z", conferencia: "confere" });
  assert.deepEqual(m.get("b"), { totalViva: 3000, total30: null, consultadoEm: null, conferencia: "diverge" });
  assert.equal(m.has("c"), false, "casa sem linha = sem link (fora do mapa)");
});

test("L3 sem ids, nada é lido: o cliente nem é chamado", async () => {
  const { admin, chamadas } = clienteFalso({ data: [], error: null });
  const m = await lerEntradasPrecoJusto(admin as never, [], deps as never);
  assert.equal(m.size, 0);
  assert.deepEqual(chamadas.from, []);
});

test("L4 entradasPrecoJusto é a leitura testada, com as colunas e a conta do selo (a mesma de selosDoMotor)", () => {
  const s = fonteSemComentarios(ler("src/lib/comparador-airbnb/painel-dono.ts"));
  assert.match(s, /return lerEntradasPrecoJusto\(admin, ids, \{ colunas: COLUNAS_IMOVEL_PRECO, totalViva: totalVivaDoImovel \}\)/);
});

const casa = (id: string) => ({ id });
const justo: EntradaSelo = { totalViva: 4000, total30: 5200, consultadoEm: haDias(3), conferencia: "confere" };
const acima: EntradaSelo = { totalViva: 5300, total30: 5200, consultadoEm: haDias(3), conferencia: "confere" };

test("T1 sem casas: o estado vazio, sem tabela, sem aviso", () => {
  const t = telaComparar([], new Map(), AGORA);
  assert.equal(t.vazio, true);
  assert.equal(t.umaCasa, false);
  assert.equal(t.aviso, false);
  assert.deepEqual(t.linhas, []);
});

test("T2 'com a segunda casa…' só com UMA casa (nunca com duas ou mais)", () => {
  assert.equal(telaComparar([casa("a")], new Map(), AGORA).umaCasa, true);
  assert.equal(telaComparar([casa("a"), casa("b")], new Map(), AGORA).umaCasa, false);
  assert.equal(telaComparar([casa("a"), casa("b"), casa("c")], new Map(), AGORA).umaCasa, false);
  assert.equal(telaComparar([casa("a")], new Map(), AGORA).vazio, false);
});

test("T3 chave desligada: nada é lido e a coluna Preço justo não aparece", () => {
  assert.equal(deveLerPrecoJusto(false, 3), false);
  assert.equal(deveLerPrecoJusto(true, 0), false);
  assert.equal(deveLerPrecoJusto(true, 2), true);
  const t = telaComparar([casa("a"), casa("b")], "desligada", AGORA);
  assert.equal(t.colunaPJ, false);
  assert.equal(t.aviso, false);
  for (const l of t.linhas) assert.equal(l.pj, null);
  assert.equal(telaComparar([casa("a")], new Map(), AGORA).colunaPJ, true);
});

test("T4 a leitura falhou: o aviso e '—' em cada casa, sem selo e NUNCA 'sem link'", () => {
  const t = telaComparar([casa("a"), casa("b")], "falhou", AGORA);
  assert.equal(t.aviso, true);
  assert.equal(t.colunaPJ, true);
  for (const l of t.linhas) {
    assert.equal(l.pj!.estado, "indisponivel");
    assert.notEqual(l.pj!.estado, "sem_link");
    assert.equal(l.pj!.selo, false);
    assert.equal(l.pj!.texto, TRACO_SEM_LEITURA);
  }
  assert.equal(TRACO_SEM_LEITURA, "—");
});

test("T5 o selo só na casa em que o motor deu o selo; as outras dizem o seu estado", () => {
  const t = telaComparar([casa("a"), casa("b"), casa("c")], new Map([["a", justo], ["b", acima]]), AGORA);
  assert.equal(t.aviso, false);
  assert.deepEqual(t.linhas.map((l) => [l.casa.id, l.pj!.estado, l.pj!.selo]), [["a", "justo", true], ["b", "acima", false], ["c", "sem_link", false]]);
});

test("T6 a página usa as decisões da função pura (nenhuma decisão própria na tela)", () => {
  const t = fonteSemComentarios(ler("src/app/(dashboard)/dashboard/comparar-casas/page.tsx"));
  // ASSERÇÃO ALTERADA (remordida do #4676, G2/G3): a página não monta a leitura; quem a monta é lerPrecoJustoParaTela
  // (G1–G3 abaixo correm a rotina real), com a chave da página e os ids das casas.
  assert.match(t, /const leitura = await lerPrecoJustoParaTela\(PRECO_JUSTO_COMPARADOR, casas\.map\(\(c\) => c\.id\), lerDoServidor\)/);
  assert.doesNotMatch(t, /let leitura/);
  assert.match(t, /const tela = telaComparar\(casas, leitura, agora\)/);
  assert.match(t, /\{tela\.vazio \? \(/);
  assert.match(t, /\{tela\.aviso && \(/);
  // ASSERÇÃO ALTERADA (veredito DEFEITO da Pista 4 à F6, 7717579466: a tela 9 na forma do mockup, lista com barras, não tabela): sem cabeçalho de coluna; o Preço justo vai por casa, só com a chave.
  assert.doesNotMatch(t, /<th/);
  assert.match(t, /\{tela\.colunaPJ && pj && \(/);
  assert.match(t, /\{pj\.selo && <PrecoJustoBadge \/>\}/);
  assert.match(t, /data-preco-justo=\{pj\?\.estado\}/);
  assert.match(t, /\{tela\.umaCasa && \(/);
  assert.doesNotMatch(t, /casas\.length === [01]/);
  assert.doesNotMatch(t, /pjFalhou/);
});

test("C1/C2 os dias da consulta são inteiros (23,5 → 23) e uma consulta no futuro conta 0", () => {
  assert.equal(precoJustoDaCasa({ ...justo, consultadoEm: haDias(23.5) }, AGORA).diasDesdeConsulta, 23);
  assert.equal(precoJustoDaCasa({ ...justo, consultadoEm: haDias(-2) }, AGORA).diasDesdeConsulta, 0);
});

test("C7 suspenso entre 14 e 15 dias não se contradiz ('há mais de 14 dias'), e sem data válida não diz 'null'", () => {
  const quase = precoJustoDaCasa({ ...justo, consultadoEm: haDias(14.5) }, AGORA);
  assert.equal(quase.estado, "suspenso");
  assert.equal(quase.texto, "A última consulta ao Airbnb foi há mais de 14 dias. O selo fica suspenso até a próxima consulta: o dado vale 14 dias.");
  const semData = precoJustoDaCasa({ ...justo, consultadoEm: "não é data" }, AGORA);
  assert.equal(semData.estado, "suspenso");
  assert.equal(semData.diasDesdeConsulta, null);
  assert.equal(semData.texto, "A data da última consulta ao Airbnb não é válida. O selo fica suspenso até a próxima consulta: o dado vale 14 dias.");
  assert.equal(precoJustoDaCasa({ ...justo, consultadoEm: haDias(15) }, AGORA).texto, "A última consulta ao Airbnb foi há 15 dias. O selo fica suspenso até a próxima consulta: o dado vale 14 dias.");
});

test("C9/C12 os textos de 'não confere' e 'sem dado', travados", () => {
  assert.equal(precoJustoDaCasa({ ...justo, conferencia: "diverge" }, AGORA).texto, "O anúncio do Airbnb não confere com esta casa (cidade ou quartos). Confira o link na edição do anúncio.");
  assert.equal(precoJustoDaCasa({ ...justo, total30: null, consultadoEm: null }, AGORA).texto, "Ainda sem a comparação: a consulta ao Airbnb está pendente ou o calendário de lá não tem 30 noites livres.");
  assert.equal(precoJustoDaCasa(null, AGORA).texto, "Sem o link do anúncio no Airbnb: cole-o na edição do anúncio para comparar.");
});

// Remordida do #4676 (veredito 7671478979): G2 e G3 eram a ligação da página à função pura. Agora a leitura da tela é
// uma rotina testada com um leitor falso: a falha vira "falhou" (o aviso, nunca "sem link") e a chave desligada vira
// "desligada" (sem coluna), sem ler nada.
function leitorFalso(r: Map<string, EntradaSelo> | Error) {
  const chamadas: string[][] = [];
  const ler = async (ids: string[]) => {
    chamadas.push(ids);
    if (r instanceof Error) throw r;
    return r;
  };
  return { ler, chamadas };
}

test("G2 a leitura que lança vira 'falhou': a tela dá o aviso e '—' em cada casa, nunca 'Sem o link…'", async () => {
  const { ler, chamadas } = leitorFalso(new Error("rede"));
  const leitura = await lerPrecoJustoParaTela(true, ["a", "b"], ler);
  assert.equal(leitura, "falhou");
  assert.deepEqual(chamadas, [["a", "b"]]);
  const t = telaComparar([casa("a"), casa("b")], leitura, AGORA);
  assert.equal(t.aviso, true);
  for (const l of t.linhas) {
    assert.equal(l.pj!.estado, "indisponivel");
    assert.doesNotMatch(l.pj!.texto, /Sem o link/);
  }
});

test("G3 com a chave desligada: 'desligada', nada lido, e a tela sem a coluna (nenhum 'Sem o link…')", async () => {
  const { ler, chamadas } = leitorFalso(new Map([["a", justo]]));
  const leitura = await lerPrecoJustoParaTela(false, ["a", "b"], ler);
  assert.equal(leitura, "desligada");
  assert.deepEqual(chamadas, []);
  const t = telaComparar([casa("a"), casa("b")], leitura, AGORA);
  assert.equal(t.colunaPJ, false);
  for (const l of t.linhas) assert.equal(l.pj, null);
});

test("G1 com a chave ligada: lê só os ids das casas e devolve o mapa; sem casas, não lê", async () => {
  const m = new Map([["a", justo]]);
  const { ler, chamadas } = leitorFalso(m);
  assert.equal(await lerPrecoJustoParaTela(true, ["a"], ler), m);
  assert.deepEqual(chamadas, [["a"]]);
  const vazio = leitorFalso(m);
  const r = await lerPrecoJustoParaTela(true, [], vazio.ler);
  assert.ok(r instanceof Map && r.size === 0);
  assert.deepEqual(vazio.chamadas, []);
});
