/*
  Z-070 (prova do Zeus, 13/12, 09:35 CST): a 390 px, escolher "Tratamento médico" faz aparecer a autorização, que empurra
  o "Salvar o motivo" para baixo das barras fixas do celular (aviso do exemplo, total da estadia, barra do imóvel, abas).
  O toque caía na barra: nenhuma mensagem, nada salvo, e ao recarregar "Prefiro não dizer". A cura é contra o silêncio:
   • Z1 a conta do deslocamento: o botão sobe para acima do topo da barra fixa (ou do fim da janela, sem barra), com folga;
   • Z2 enquanto a escolha mostrada for diferente da salva, a tela diz "Escolha ainda não salva.";
   • Z3 o componente usa as duas regras (efeito ao mudar o painel e a linha com data-testid="motivo-nao-salvo").
  Roda: node --test src/lib/anuncio/z070-salvar-a-vista.test.ts
*/
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { deslocamentoAcimaDaBarra, escolhaNaoSalva } from "./motivo-aparelho.ts";

test("Z1: o botão tapado pela barra sobe até ficar acima dela; à vista, não mexe", () => {
  // Zeus a 390×844: barra do imóvel no topo 669,5; o botão empurrado para 700–740.
  assert.equal(deslocamentoAcimaDaBarra({ topo: 700, fundo: 740 }, 844, 669.5), 740 - (669.5 - 12));
  // Já à vista acima da barra: 0.
  assert.equal(deslocamentoAcimaDaBarra({ topo: 500, fundo: 540 }, 844, 669.5), 0);
  // Sem barra: o limite é o fim da janela.
  assert.equal(deslocamentoAcimaDaBarra({ topo: 820, fundo: 860 }, 844, null), 860 - (844 - 12));
  // Fora da janela (o leitor está noutra parte da página): não puxa a página.
  assert.equal(deslocamentoAcimaDaBarra({ topo: 900, fundo: 940 }, 844, 669.5), 0);
  assert.equal(deslocamentoAcimaDaBarra({ topo: -80, fundo: -40 }, 844, 669.5), 0);
});

test("Z2: escolha mostrada diferente da salva = ainda não salva", () => {
  assert.equal(escolhaNaoSalva(["tratamento_medico", "", ""], null), true);
  assert.equal(escolhaNaoSalva(["tratamento_medico", "", ""], ["tratamento_medico"]), false);
  assert.equal(escolhaNaoSalva(["", "", ""], null), false);
  assert.equal(escolhaNaoSalva(["", "", ""], []), false);
  assert.equal(escolhaNaoSalva(["intercambio", "tratamento_medico", ""], ["tratamento_medico", "intercambio"]), true);
});

test("Z3: o componente sobe o botão ao mudar o painel e mostra 'Escolha ainda não salva.'", () => {
  const src = readFileSync(new URL("../../components/property/motivo-do-perto.tsx", import.meta.url), "utf8");
  assert.match(src, /deslocamentoAcimaDaBarra\(/);
  assert.match(src, /\[data-testid="barra-fixa-imovel"\]/);
  assert.match(src, /if \(subir > 0\) window\.scrollBy\(\{ top: subir/);
  assert.match(src, /naoSalva = escolhaNaoSalva\(escolhas, motivos\)/);
  assert.match(src, /\{naoSalva && !erro && \(\s*<p role="status"[^>]*data-testid="motivo-nao-salvo">\s*Escolha ainda não salva\.\s*<\/p>/);
});
