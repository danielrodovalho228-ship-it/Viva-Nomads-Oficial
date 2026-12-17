/*
  Prova ao vivo das 06:00 (Gerente, 16/12, sobre o #4815 fundido): o espelho logado do proprietário ("Como os outros veem
  você") mostrava o estado zero honesto mas omitia a resposta e os imóveis que a página pública da mesma pessoa mostra.
  A cura: uma fonte só dos fatos do proprietário (fatosDoDono), desenhada pela página pública. Decisão do coordenador
  (17/12, DP-1 opção A): o espelho mostra UMA lista, a do modo ativo (NumerosDoModo); a lista dos fatos fica na página.
  Roda: node --test src/lib/perfil/fatos-do-dono.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fatosDoDono } from "./fatos-do-dono.ts";

const ler = (p: string) => readFileSync(p, "utf8");

test("arranque a frio: cidade, desde, imóveis, 'Novo na Viva' e idiomas; nenhum número de estadias (nem zero)", () => {
  assert.deepEqual(
    fatosDoDono({ cidade: "uberlandia", desde: "2025-03-10T12:00:00Z", imoveis: 1, numeros: { estadias: 0, dias: 0 }, resposta: null, idiomas: ["Português", "Inglês"] }),
    [
      { chave: "cidade", texto: "Uberlândia" },
      { chave: "desde", texto: "Na Viva desde março de 2025" },
      { chave: "imoveis", texto: "1 imóvel na Viva" },
      { chave: "resposta", texto: "Novo na Viva" },
      { chave: "idiomas", texto: "Fala Português, Inglês" },
    ],
  );
});

test("com estadias e resposta: as estadias com o toque '{d} dias em {e} estadias' e a taxa de resposta", () => {
  assert.deepEqual(
    fatosDoDono({ cidade: "Goiânia", desde: "2025-03-10T12:00:00Z", imoveis: 3, numeros: { estadias: 2, dias: 215 }, resposta: { taxa: 90, tempo: "em até 1 hora" }, idiomas: [] }),
    [
      { chave: "cidade", texto: "Goiânia" },
      { chave: "desde", texto: "Na Viva desde março de 2025" },
      { chave: "imoveis", texto: "3 imóveis na Viva" },
      { chave: "estadias", texto: "2 estadias concluídas", detalhe: "215 dias em 2 estadias" },
      { chave: "resposta", texto: "Responde 90% das conversas, em até 1 hora" },
    ],
  );
});

test("leituras que falharam: sem cidade, sem data, contagem de imóveis null e números null — o fato some, nunca um zero inventado", () => {
  assert.deepEqual(fatosDoDono({ cidade: "  ", desde: "lixo", imoveis: null, numeros: null, resposta: null, idiomas: [] }), [{ chave: "resposta", texto: "Novo na Viva" }]);
  assert.deepEqual(
    fatosDoDono({ cidade: null, desde: null, imoveis: 0, numeros: null, resposta: null, idiomas: [] }).map((f) => f.chave),
    ["imoveis", "resposta"],
  );
});

test("a página pública desenha a fonte, com data-fato e o toque do detalhe; o espelho segue o modo ativo (opção A)", () => {
  const pagina = ler("src/app/(public)/proprietario/[id]/page.tsx");
  const espelho = ler("src/components/account/seu-perfil-publico.tsx");
  assert.match(pagina, /fatosDoDono\(/, "página pública: os fatos vêm de fatosDoDono");
  assert.match(pagina, /data-fato=\{f\.chave\}/, "página pública: cada fato leva data-fato");
  assert.match(pagina, /<ComExplicacao frase=\{f\.detalhe\}/, "página pública: o detalhe do fato abre ao toque");
  // Asserção alterada (decisão do coordenador, 17/12 — DP-1, opção A): o espelho não desenha a lista dos fatos; tem
  // UMA lista, a do modo ativo.
  assert.doesNotMatch(espelho, /fatosDoDono\(|data-fato/, "espelho: nenhuma segunda lista");
  assert.match(espelho, /<NumerosDoModo \/>/, "espelho: a lista do modo ativo");
  // A página pública não monta mais os seus fatos à mão (a lista antiga com "imóveis na Viva" e "Responde").
  assert.doesNotMatch(pagina, /imóveis na Viva|Responde \$\{/);
  assert.doesNotMatch(espelho, /imóveis na Viva|Responde \$\{/);
});
