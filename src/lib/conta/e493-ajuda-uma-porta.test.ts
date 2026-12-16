/* Roda: node --test src/lib/conta/e493-ajuda-uma-porta.test.ts — E493: "Ajuda" com UMA porta no painel. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { SECOES_CONTA, SECOES_MENU_CONTA, secaoDaRota } from "./secoes.ts";
import { itensDaConta, HREF_AJUDA_CONTA } from "../../config/abas-painel.ts";

const ler = (p: string) => readFileSync(new URL(`../../${p}`, import.meta.url), "utf8");

test("E493: a porta da Ajuda é o 'Ajuda' do menu da Conta (avatar), em todo papel", () => {
  for (const papel of ["proprietario", "morador"] as const) {
    const ajuda = itensDaConta(papel, { temImovel: true }).filter((i) => i.rotulo === "Ajuda");
    assert.equal(ajuda.length, 1);
    assert.equal(ajuda[0].href, HREF_AJUDA_CONTA);
  }
});

test("E493: a lista de seções da Conta (lateral no computador, lista no celular) não repete a Ajuda", () => {
  assert.ok(!SECOES_MENU_CONTA.some((s) => s.id === "ajuda"));
  // Asserção alterada (cura da casca da Conta, SEQ-1): a lista do celular fica igual; as três secções do menu
  // único (telas 10, 12 e 13) também ficam fora dela, como a Ajuda (a porta delas é o grupo Conta do menu único).
  const DO_MENU_UNICO = ["taxas-e-pagamentos", "documentos-e-verificacao", "dados-fiscais"];
  assert.deepEqual(SECOES_MENU_CONTA.map((s) => s.id), SECOES_CONTA.filter((s) => s.id !== "ajuda" && !DO_MENU_UNICO.includes(s.id)).map((s) => s.id));
  assert.deepEqual(SECOES_MENU_CONTA.map((s) => s.id), ["perfil", "papeis", "avaliacoes", "dados", "privacidade", "seguranca", "notificacoes", "pagamentos"]);
  // A tela continua existindo, na casca da Conta (título e rota da mesma fonte).
  assert.equal(secaoDaRota("/dashboard/conta/ajuda"), "ajuda");
  // Asserção alterada (cura da casca da Conta, SEQ-1): a lista lateral saiu da casca e ficou estacionada;
  // a estacionada continua a ler só a lista sem a Ajuda, e a casca não lê lista nenhuma.
  assert.match(ler("components/account/nav-lateral-conta.tsx"), /\{SECOES_MENU_CONTA\.map\(/);
  assert.doesNotMatch(ler("components/account/nav-lateral-conta.tsx"), /\{SECOES_CONTA\.map\(/);
  assert.doesNotMatch(ler("components/account/casca-conta.tsx"), /\{SECOES_(MENU_)?CONTA\.map\(/);
  assert.match(ler("components/account/conta-menu.tsx"), /itens: SECOES_MENU_CONTA\.map\(/);
});
