/*
  E1473 (Pista 4, ronda 6 sobre a F0, tela 13 "Desempenho do anúncio"): um bloco por casa com Visitas · Interessados ·
  Nota de qualidade · Pedidos recebidos (os últimos 30 dias) e "Ver em Anúncios" em largura total. Números só de
  dados reais: o que não se leu diz "—", nunca 0.
   - Visitas = aberturas da página do anúncio (as visualizações do painel do Prompt 54);
   - Interessados = candidaturas enviadas (cada uma é um interessado na aba Interessados);
   - Nota de qualidade = a nota do ranking (0 a 100) em palavras, pelas faixas aprovadas pelo Gerente (13/12):
     Boa 70–100, Média 40–69, Baixa 0–39 (antes "N de 100"; asserções de D1 e D2 alteradas por essa decisão);
   - Pedidos recebidos = pedidos de visita recebidos na casa (visitas_video), nos mesmos 30 dias.
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  blocoDesempenho,
  contarPedidosDeVisita,
  CTX_DESEMPENHO,
  CTA_DESEMPENHO,
  HREF_MEUS_IMOVEIS,
} from "./desempenho-tela.ts";
import { FAIXAS_NOTA } from "./desempenho-tela.ts";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";

const ler = (p: string) => readFileSync(p, "utf8");

test("D1 os quatro números da tela 13, na ordem e com os rótulos do mockup", () => {
  const b = blocoDesempenho(
    { visualizacoes: 412, candidaturas: 18, nota: 81 },
    3,
  );
  assert.deepEqual(b, [
    { rotulo: "Visitas", valor: "412" },
    { rotulo: "Interessados", valor: "18" },
    { rotulo: "Nota de qualidade", valor: "Boa", tom: "boa" },
    { rotulo: "Pedidos recebidos", valor: "3" },
  ]);
  assert.equal(
    blocoDesempenho({ visualizacoes: 1234, candidaturas: 0, nota: 0 }, 0)[0]
      .valor,
    "1.234",
  );
  assert.equal(
    blocoDesempenho({ visualizacoes: 5, candidaturas: 0, nota: 0 }, 0)[2].valor,
    "Baixa",
  );
});

test("D1b as faixas aprovadas, nas fronteiras: Boa 70–100, Média 40–69, Baixa 0–39", () => {
  const faixa = (nota: number) => blocoDesempenho({ visualizacoes: 1, candidaturas: 1, nota }, 0)[2];
  assert.deepEqual([100, 70, 69, 40, 39, 0].map((n) => faixa(n).valor), ["Boa", "Boa", "Média", "Média", "Baixa", "Baixa"]);
  assert.deepEqual([70, 40, 39].map((n) => faixa(n).tom), ["boa", "media", "baixa"]);
  assert.deepEqual(FAIXAS_NOTA, { boa: 70, media: 40 });
});

test("D2 o que não se leu diz '—', nunca 0: o painel inteiro, a nota sem sinais, ou os pedidos", () => {
  assert.deepEqual(
    blocoDesempenho(null, 2).map((x) => x.valor),
    ["—", "—", "—", "2"],
  );
  assert.deepEqual(
    blocoDesempenho(
      { visualizacoes: 7, candidaturas: 1, nota: null },
      null,
    ).map((x) => x.valor),
    ["7", "1", "—", "—"],
  );
  assert.deepEqual(
    blocoDesempenho(
      { visualizacoes: null, candidaturas: null, nota: 50 },
      0,
    ).map((x) => x.valor),
    ["—", "—", "Média", "0"],
  );
});

test("D3 os pedidos de visita contados por casa, só os desde o início dos 30 dias", () => {
  const desde = "2026-11-13T00:00:00.000Z";
  const m = contarPedidosDeVisita(
    ["a", "b", "c"],
    [
      { property_id: "a", criado_em: "2026-11-20T10:00:00Z" },
      { property_id: "a", criado_em: "2026-12-01T10:00:00Z" },
      { property_id: "a", criado_em: "2026-11-01T10:00:00Z" },
      { property_id: "b", criado_em: "2026-11-13T00:00:00Z" },
      { property_id: "x", criado_em: "2026-12-01T10:00:00Z" },
    ],
    desde,
  );
  assert.deepEqual(
    [...m.entries()],
    [
      ["a", 2],
      ["b", 1],
      ["c", 0],
    ],
  );
});

test("D4 a frase e o botão da tela 13", () => {
  assert.equal(
    CTX_DESEMPENHO,
    "Visitas, interessados e a nota de qualidade de cada anúncio, nos últimos 30 dias.",
  );
  // ASSERÇÃO ALTERADA (ao trazer a main: E1488-4, Gerente 14/12 — o destino /dashboard/imoveis chama-se "Anúncios";
  // "Meus imóveis" só no grupo do menu).
  assert.equal(CTA_DESEMPENHO, "Ver em Anúncios");
  assert.equal(HREF_MEUS_IMOVEIS, "/dashboard/imoveis");
});

test("D5 a página: um bloco por casa com os quatro números, a nota do painel, e o botão em largura total", () => {
  const t = fonteSemComentarios(
    ler(
      "src/app/(dashboard)/dashboard/ferramentas/desempenho-do-anuncio/page.tsx",
    ),
  );
  assert.match(t, /subtitle=\{CTX_DESEMPENHO\}/);
  assert.match(t, /blocoDesempenho\(/);
  assert.match(t, /pedidosDeVisitaPorCasa\(/);
  assert.match(t, /data-testid="desempenho-casa"/);
  assert.match(t, /data-testid="desempenho-numero"/);
  assert.match(t, /n\.tom \? COR_TOM_NOTA\[n\.tom\] : "text-ink"/);
  assert.match(t, /href=\{HREF_MEUS_IMOVEIS\}[^>]*className="[^"]*w-full/);
  assert.match(t, /\{CTA_DESEMPENHO\}/);
  assert.doesNotMatch(t, /Não conseguimos ler os números deste anúncio agora/);
  // O painel do Prompt 54 passa a dar a nota de qualidade (a do ranking), sem outra conta.
  const p = fonteSemComentarios(ler("src/lib/data/desempenho-anuncio.ts"));
  assert.match(p, /nota: s \? notaQualidade\(s, agora\)\.nota : null/);
  // Os pedidos de visita: a mesma tabela das visitas, só as casas do dono; falha de leitura rejeita.
  const v = fonteSemComentarios(ler("src/lib/data/pedidos-de-visita.ts"));
  assert.match(v, /\.from\("visitas_video"\)/);
  assert.match(v, /\.in\("property_id", ids\)/);
  assert.match(v, /if \(error\) throw/);
});
