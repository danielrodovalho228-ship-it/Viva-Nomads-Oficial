/*
  E436 (D-V11, lab 02/11): o aviso do E419 ("Não foi possível carregar o mapa agora.") passava por cima do cabeçalho a
  1280 px. Causa: o aviso usa z-[500] (acima dos painéis do Leaflet, z 400) e o quadro do mapa não isolava as camadas —
  o z valia na página inteira, acima do cabeçalho fixo (z-40). Agora o quadro é `isolate`; o mesmo no mapa do bairro do
  cadastro (selo do bairro em z-[400]).
  Roda: npm test
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const ler = (p: string) => readFileSync(new URL(`../../${p}`, import.meta.url), "utf8");

test("o quadro do mapa isola as camadas (o aviso z-[500] não sobe acima do cabeçalho)", () => {
  const m = ler("src/components/property-map.tsx");
  assert.match(m, /<div className=\{cn\("relative isolate", className\)\} data-testid="mapa-quadro">/);
  assert.match(m, /<div className="absolute inset-0 z-\[500\]">\n\s*<MapaIndisponivel/);
});

test("o mapa do endereço no cadastro também isolado", () => {
  // MUDANÇA DECLARADA (E1328, etapa D — Passo 3): o "Mapa do bairro" do resumo saiu; o mapa do endereço (o pino
  // arrastável) mora na caixa do desenho aprovado (EnderecoVista), que isola as camadas.
  assert.match(ler("src/components/cadastro-v2/etapa-endereco.tsx"), /<div className="relative isolate mt-6 flex aspect-\[16\/9\][^"]*" data-mascara="mapa" data-testid="v2-mapa">/);
});
