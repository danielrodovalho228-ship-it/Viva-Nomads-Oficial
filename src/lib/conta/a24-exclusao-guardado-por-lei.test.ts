/*
  A24 (auditoria pública 03 do Astra; texto fechado pelo coordenador, 16/12; revisão da Dra. Beatriz depois): a seção 8 da
  Privacidade dizia "excluir sua conta e todos os dados", e não é assim — a lei obriga a guardar uma parte. A frase nova
  diz o que fica, e a lista sai de UMA constante (GUARDADO_POR_LEI), a mesma que a Ajuda e a página de exclusão usam.
  A política ganha a data da versão nova.
  Roda: node --test --experimental-strip-types src/lib/conta/a24-exclusao-guardado-por-lei.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";
import { GUARDADO_POR_LEI, TEXTO_EXCLUSAO_CONTA, listaGuardadoPorLei } from "./apagar-conta.ts";
import { FAQ } from "../atendimento/faq.ts";

const RAIZ = join(import.meta.dirname, "../../..");
const ler = (p: string) => fonteSemComentarios(readFileSync(join(RAIZ, p), "utf8"));

test("A24-1: o texto fechado, com a lista da constante única", () => {
  assert.equal(
    TEXTO_EXCLUSAO_CONTA,
    "Você pode excluir a sua conta a qualquer momento. Apagamos os seus dados pessoais, exceto os que a lei nos obriga a guardar (contratos, recibos, documentos fiscais, registros de pagamento e o CPF ou CNPJ ligados a eles). Esses ficam guardados pelo prazo legal e só são usados para cumprir essas obrigações.",
  );
  assert.equal(listaGuardadoPorLei(), "contratos, recibos, documentos fiscais, registros de pagamento e o CPF ou CNPJ ligados a eles");
  assert.ok(TEXTO_EXCLUSAO_CONTA.includes(`(${listaGuardadoPorLei()})`));
  assert.equal(GUARDADO_POR_LEI.length, 5);
});

test("A24-2: a seção 8 da Privacidade usa a constante, sem 'todos os dados', e a política tem a data da versão nova", () => {
  const p = ler("src/app/(public)/privacidade/page.tsx");
  const s8 = p.slice(p.indexOf('title="8. '), p.indexOf('title="9. '));
  assert.ok(s8.length > 0, "seção 8");
  assert.match(s8, /\{TEXTO_EXCLUSAO_CONTA\}/);
  assert.doesNotMatch(s8, /todos os dados/i);
  assert.match(p, /import \{[^}]*\bTEXTO_EXCLUSAO_CONTA\b[^}]*\} from "@\/lib\/conta\/apagar-conta"/);
  // ASSERÇÃO ALTERADA (L1, coordenador 17/12): a versão do L1 é a de 17/12 (antes, a do A24, 16/12).
  assert.match(p, /linhaData="Última atualização: 17 de dezembro de 2026 · LGPD \(Lei 13\.709\/2018\)"/);
});

test("A24-3: a Ajuda e a página de exclusão leem a mesma lista", () => {
  const r = FAQ.find((x) => x.id === "excluir-conta")!.resposta;
  const resposta = typeof r === "string" ? r : String(r);
  assert.ok(resposta.includes(listaGuardadoPorLei()), "a Ajuda diz a lista da constante");
  assert.doesNotMatch(resposta, /Os contratos, os recibos e documentos fiscais, os pagamentos e o CPF ou CNPJ/);
  // Asserção alterada (A22, 16/12): a explicação da página de exclusão passou para o componente que /excluir-conta e
  // /privacidade/apagar-conta usam.
  const pagina = ler("src/components/account/explicacao-apagar-conta.tsx");
  assert.match(pagina, /\{TEXTO_EXCLUSAO_CONTA\}/);
});
