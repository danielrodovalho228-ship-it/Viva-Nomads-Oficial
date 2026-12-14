/*
  Trava Pista 3 (#4767, E1486 peça 2): a fiação da porta do aviso que nenhum teste prendia na cabeça cbfed1b6c.
   F1 (A1, A2, A3)  o aviso grava a cidade DO CAMPO (a que a pessoa escreveu ou mudou), e é essa que a confirmação mostra;
                    cidade que o IBGE não reconhece não grava e diz porquê.
   F2 (A4)          a falha ao gravar aparece, num alerta.
   F3 (A5, A14)     Enter no campo avisa e não submete o formulário do pedido onde a porta mora.
   F4 (A8)          um segundo toque enquanto grava não grava de novo.
   F5 (A12, A15)    o campo nasce com "Cidade, UF" da busca; a porta só abre quando a cidade não é atendida.
   F6 (A13, A16)    "Mudar a cidade do aviso" volta à porta sem erro antigo; "Ver imóveis" leva à volta calculada.
   F7 (A6, A7)      na busca vazia (que já desenha a busca por cima) o aviso confirmado não repete o desenho; fora dela, desenha.
  Roda: node --test src/lib/cidades-liberadas/e4767-porta-aviso-fiacao-pista3.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";

const ler = (rel: string) => fonteSemComentarios(readFileSync(new URL(`../../../${rel}`, import.meta.url), "utf8"));
const C = ler("src/components/cidades/convite-cidade.tsx");
const avisar = C.slice(C.indexOf("function avisar()"), C.indexOf("return (", C.indexOf("function avisar()")));

test("F1: grava e confirma a cidade do campo; cidade não reconhecida não grava", () => {
  assert.match(avisar, /const escolhida = lerCidadeUf\(MUNICIPIOS, campo\);\s*if \(!escolhida\) \{\s*setErro\(ERRO_CIDADE\);\s*return;\s*\}/);
  assert.match(avisar, /registrarInteresseCidade\(\{ cidade: escolhida\.cidade, uf: escolhida\.uf, papel \}\)/);
  assert.match(avisar, /if \(r\.ok\) setConfirmado\(escolhida\);/);
  assert.match(C, /const ERRO_CIDADE = "Não reconhecemos esta cidade\. Escreva como no exemplo: Patrocínio, MG\.";/);
});

test("F2: a falha ao gravar aparece num alerta", () => {
  assert.match(avisar, /else setErro\(r\.erro \?\? "Não foi possível registrar\."\);/);
  assert.match(C, /\{erro && \(\s*<p role="alert"[^>]*data-testid="convite-cidade-erro">\s*\{erro\}\s*<\/p>\s*\)\}/);
});

test("F3: Enter no campo avisa sem submeter o formulário de fora", () => {
  assert.match(C, /onKeyDown=\{\(e\) => \{\s*if \(e\.key === "Enter"\) \{\s*e\.preventDefault\(\);\s*avisar\(\);\s*\}\s*\}\}/);
});

test("F4: o Avise-me trava enquanto grava", () => {
  assert.match(C, /<button type="button" onClick=\{avisar\} disabled=\{pendente\}/);
});

test("F5: o campo nasce com a cidade da busca; a porta só abre fora das atendidas", () => {
  assert.match(C, /setFechada\(!r\.liberada\);\s*setAtendidas\(r\.atendidas \?\? \[\]\);\s*setCampo\(rotuloCidadeAviso\(\{ cidade, uf \}\)\);/);
  assert.match(C, /if \(!alvo \|\| !fechada\) return null;/);
});

test("F6: mudar volta à porta limpa; Ver imóveis vai à volta calculada", () => {
  assert.match(C, /onClick=\{\(\) => \{\s*setConfirmado\(null\);\s*setErro\(null\);\s*\}\}/);
  assert.match(C, /const volta = voltaAteAtendida\(atendidas\);/);
  assert.match(C, /<Link href=\{volta\.href\}[^>]*data-testid="convite-cidade-ver">\s*\{volta\.acao\}\s*<\/Link>/);
});

test("F7: o desenho do aviso confirmado sai só na busca vazia", () => {
  assert.match(C, /\{!semDesenho && <IlustracaoViva nome="busca"/);
  assert.match(C, /semDesenho = false \}/);
  assert.match(ler("src/app/(public)/buscar/search-client.tsx"), /<ConviteCidade texto=\{locationQuery\} semDesenho \/>/);
  assert.match(ler("src/app/(public)/pedidos/novo/page.tsx"), /<ConviteCidade texto=\{textoCidade\} \/>/);
});
