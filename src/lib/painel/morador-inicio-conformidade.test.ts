import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const src = readFileSync(new URL("../../app/(dashboard)/dashboard/visao-geral-client.tsx", import.meta.url), "utf8");
const inicio = src.slice(src.indexOf("function TenantDashboard"), src.indexOf("function DraftPendingCard"));

test("morador-inicio: 'Peça na Viva' com os textos aprovados, sem botão cheio a mais", () => {
  // Asserção alterada (E1391, 10/12): a Peça na Viva do morador saiu do TenantDashboard para a porta do topo
  // (PecaNaVivaMorador, montada por InicioPorta) — os mesmos textos e o mesmo contorno; no TenantDashboard já não há.
  const peca = src.slice(src.indexOf("export function PecaNaVivaMorador"), src.indexOf("export function InicioFixo"));
  // Asserção alterada (E1391 D6, 11/12): o morador tem a sua própria Peça na Viva (PECA_NA_VIVA_MORADOR), separada da
  // do dono, que passou a levar ao mural — os mesmos textos do morador e o mesmo contorno.
  assert.match(peca, /PECA_NA_VIVA_MORADOR\.titulo/);
  assert.match(peca, /PECA_NA_VIVA_MORADOR\.principal\.href\} variant="outline"/);
  assert.match(peca, /PECA_NA_VIVA_MORADOR\.secundario\.href\} variant="outline"/);
  assert.doesNotMatch(inicio, /PECA_NA_VIVA/);
});

test("morador-inicio: recomendados com o cartão da busca, em grade par (2/4), 4 imóveis", () => {
  assert.match(inicio, /\.slice\(0, 4\)/);
  // Asserção alterada (desempenho parte 3, §28, 17/12): o mesmo cartão, agora com a largura de duas colunas no celular
  // (CARTAO_NO_CELULAR.duasColunas) para o `sizes` das fotos. Mesma força: a linha exata.
  assert.match(inicio, /<PropertyCard key=\{p\.id\} property=\{p\} cartaoNoCelular=\{CARTAO_NO_CELULAR\.duasColunas\} \/>/);
  assert.match(inicio, /grid-cols-2[^"]*lg:grid-cols-4/);
  assert.doesNotMatch(inicio, /PropertyRow/);
});

test("morador-inicio: 'Salve seus favoritos' só sem favoritos salvos", () => {
  assert.match(inicio, /\(demo \? false : favoritosProntos && favoritos\.length === 0\) && \(/ /* E535: só depois de "pronto" */);
});
