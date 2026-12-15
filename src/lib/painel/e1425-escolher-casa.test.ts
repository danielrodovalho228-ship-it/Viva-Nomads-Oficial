/*
  E1425, destinos do menu (mockup menu-destinos-celular, tela 6): o cabeçalho curto da escolha da casa.
  Junção com a main pós-#4618 (decisão do Gerente, opção B, 13/12/2026): a página e o módulo da escolha são os da main
  (lib/menu-unico/escolher-casa, travas em lib/menu-unico/e1427-escolher-casa.test.ts). Do #4687 fica só o título da barra
  do aplicativo, que a main não tinha: sem ele, /dashboard/imoveis/editar caía em "Anúncios".
  Roda: node --test src/lib/painel/e1425-escolher-casa.test.ts
*/
import assert from "node:assert/strict";
import { test } from "node:test";
import { tituloDaTelaApp } from "../nav-mobile.ts";

test("o cabeçalho curto da escolha diz 'Editar anúncio' (não 'Anúncios'); o editor de uma casa segue igual", () => {
  assert.equal(tituloDaTelaApp("/dashboard/imoveis/editar"), "Editar anúncio");
  assert.equal(tituloDaTelaApp("/dashboard/imoveis/abc/editar"), "Editar anúncio");
  // Asserção alterada (E1425, telas 6 e 7, decisão do Gerente de 13/12/2026): a tela 7 chama-se "Meus imóveis", como no mockup.
  // ASSERÇÃO ALTERADA (E1488, decisão do coordenador de 14/12: a 2.ª aba do dono chama-se "Anúncios"; "Meus imóveis" só no grupo do menu)
  assert.equal(tituloDaTelaApp("/dashboard/imoveis"), "Anúncios");
});
