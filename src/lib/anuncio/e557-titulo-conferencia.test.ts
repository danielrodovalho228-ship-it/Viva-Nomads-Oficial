/** E557 — "Tudo certo para publicar" só quando o "Publicar anúncio" está de fato liberado — `npm test`. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { tituloConferencia, TEXTOS_REVISAO } from "./assistente-telas.ts";

test("publicação liberada: 'Tudo certo para publicar'", () => {
  assert.equal(tituloConferencia(true, null), TEXTOS_REVISAO.listaTudoCerto);
});

test("falta 1 item (ex.: documento ou declarações na própria Revisão): o título diz o que falta, nunca 'tudo certo'", () => {
  assert.equal(tituloConferencia(false, "Falta 1 item antes de publicar"), "Falta 1 item antes de publicar");
  assert.equal(tituloConferencia(false, "Falta: aceite do texto gerado"), "Falta: aceite do texto gerado");
});

test("travado sem motivo calculado: título neutro, nunca 'tudo certo'", () => {
  assert.equal(tituloConferencia(false, null), TEXTOS_REVISAO.lista);
});

test("a Revisão usa a MESMA regra do botão (podePublicar), não só os itens dos Passos 1 a 9", () => {
  const src = readFileSync(new URL("../../app/(dashboard)/dashboard/imoveis/novo/etapa-revisar.tsx", import.meta.url), "utf8");
  // MUDANÇA DECLARADA (E1328, etapa D — Passo 10): o título é o da vista aprovada ("Faltam N itens para publicar" /
  // "Tudo pronto para publicar"); a regra do E557 segue — sem itens na lista e com o botão travado (o aceite, as
  // declarações), o título é o motivo do botão travado (motivoTravado = null só quando podePublicar).
  assert.match(src, /travado=\{p\.motivoTravado\}/);
  const vista = readFileSync(new URL("../../components/cadastro-v2/etapa-revisao.tsx", import.meta.url), "utf8");
  assert.match(vista, /\{p\.total > 0 \? REVISAO\.falta\(p\.total\) : \(p\.travado \?\? REVISAO\.pronto\)\}/);
  const pagina = readFileSync(new URL("../../app/(dashboard)/dashboard/imoveis/novo/page.tsx", import.meta.url), "utf8");
  assert.match(pagina, /const motivoTravado = podePublicar\s*\? null/);
  assert.doesNotMatch(src, /const tudoCerto = conf\.itens\.every/, "antes: lista dos Passos 1-9 ok bastava para 'tudo certo'");
});
