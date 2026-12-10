/*
  E590 (relato do Daniel, celular, 05/11; ordem da vigia: correção de CÓDIGO): o painel "Nível" mostrava só um aviso
  quando a busca não tinha anúncio com nível (o caso de Uberlândia para quem não é conta de teste) — "as opções não
  aparecem". Agora o painel abre SEMPRE com Essencial / Conforto / Premium e o contador de cada um, em qualquer largura;
  a opção com imóvel aplica (URL ?nivel= e pílula), a com zero fica desabilitada (como Tipo e Preço). Sem nenhum nível
  na busca (E452, 05/11) a pílula nem aparece — a nota explicativa saiu.
  Roda: node --test src/lib/busca/e590-nivel-sempre-opcoes.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { grupoNivel } from "./filtro-nivel.ts";

const pilulas = () => readFileSync(new URL("../../components/busca/barra-pilulas.tsx", import.meta.url), "utf8");

test("o painel do Nível renderiza as 3 opções com contador (E452: a pílula só aparece quando há nível, ver e452-nivel-so-com-opcoes.test.ts)", () => {
  // Asserção alterada (E1390, 10/12): o Nível mora na seção "Só na Viva" da folha "Filtros" (saiu da barra); as 3 opções,
  // com a mesma contagem e o mesmo desabilitado.
  const s = readFileSync(new URL("../../components/busca/painel-filtros-celular.tsx", import.meta.url), "utf8");
  const bloco = s.slice(s.indexOf('<Grupo titulo="Nível"'), s.indexOf("</Grupo>", s.indexOf('<Grupo titulo="Nível"')));
  assert.doesNotMatch(bloco, /nivel\.visivel \?/, "as opções não ficam atrás do 'visivel'");
  assert.match(bloco, /NIVEIS\.map\(\(v\) => \(/);
  assert.match(bloco, /f=\{\{ n: porNivel\[v\], desabilitado: nivel\.desabilitado\[v\] \}\}/);
  assert.match(bloco, /ativo=\{rascunho\.nivelMin === v\}/);
  assert.ok(pilulas().length > 0);
});

test("contadores: com nível, aplicáveis; zero = desabilitado (a escolhida nunca trava)", () => {
  assert.deepEqual(grupoNivel({ essencial: 8, conforto: 0, premium: 0 }, "").desabilitado, { essencial: false, conforto: true, premium: true });
  assert.deepEqual(grupoNivel({ essencial: 0, conforto: 0, premium: 0 }, "").desabilitado, { essencial: true, conforto: true, premium: true });
  assert.equal(grupoNivel({ essencial: 0, conforto: 0, premium: 0 }, "conforto").desabilitado.conforto, false);
});
