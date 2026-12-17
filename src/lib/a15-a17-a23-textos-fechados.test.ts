/*
  Auditoria pública 03 do Astra (decisões do coordenador, 16/12): três textos fechados, verbatim.
  A15: a frase "Verificações do anunciante à vista em cada anúncio" SAI da página principal; passa a "O documento de cada
       imóvel é conferido pela Viva antes de o anúncio ir ao ar."
  A17: nos anúncios de exemplo, o texto acima do calendário passa a "Este é um anúncio de exemplo. Num anúncio real, você
       escolhe o período aqui e envia o pedido ao proprietário." O estado de exemplo vem da fonte única (isExemplo, a
       marca do anúncio). Num anúncio real, fica o convite de hoje.
  A23: a seção 5 dos Termos ganha "Por enquanto, a garantia disponível na Viva é a caução. O seguro-fiança passa a estar
       disponível quando a cotação com parceiros estiver ativa." Não muda nenhuma obrigação. Os Termos ganham a data nova.
  Roda: node --test --experimental-strip-types src/lib/a15-a17-a23-textos-fechados.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fonteSemComentarios } from "./fonte-sem-comentarios.ts";
import * as regulados from "../config/textos-regulados.ts";
import * as demo from "./demo-listing.ts";

const ler = (p: string) => fonteSemComentarios(readFileSync(new URL(`../${p}`, import.meta.url), "utf8"));
const R = regulados as Record<string, unknown>;
const D = demo as Record<string, unknown>;

test("A15: a faixa da home troca as 'Verificações do anunciante' pela frase do documento conferido pela Viva", () => {
  assert.equal(R.SELO_DOCUMENTO_CONFERIDO_PELA_VIVA, "O documento de cada imóvel é conferido pela Viva antes de o anúncio ir ao ar.");
  const home = ler("app/(public)/page.tsx");
  assert.doesNotMatch(home, /SELO_VERIFICACOES_ANUNCIANTE|Verificações do anunciante/);
  const faixa = home.slice(home.indexOf('data-testid="faixa-confianca"'), home.indexOf("</section>", home.indexOf('data-testid="faixa-confianca"')));
  assert.match(faixa, /<TrustItem icon=\{\w+\} text=\{SELO_DOCUMENTO_CONFERIDO_PELA_VIVA\} \/>/);
  assert.equal(R.SELO_VERIFICACOES_ANUNCIANTE, undefined, "a constante antiga sai (não sobra texto para voltar à home)");
});

test("A17: o texto acima do calendário do exemplo, pela fonte única; num anúncio real, o convite de hoje", () => {
  assert.equal(D.TEXTO_CALENDARIO_EXEMPLO, "Este é um anúncio de exemplo. Num anúncio real, você escolhe o período aqui e envia o pedido ao proprietário.");
  const cal = ler("components/property/availability-calendar.tsx");
  assert.match(cal, /const isDemo = isExemplo\(property\);/, "o estado de exemplo vem de isExemplo (a marca do anúncio)");
  assert.doesNotMatch(cal, /\[0-9a-f\]\{8\}/, "sem regex própria de exemplo no calendário");
  assert.match(
    cal,
    /\{isDemo \? \(\s*<p className="mt-1 text-sm text-muted" data-testid="calendario-convite-exemplo">\s*\{TEXTO_CALENDARIO_EXEMPLO\}\s*<\/p>\s*\) : \(\s*<p className="mt-1 text-sm text-muted" data-testid="calendario-convite">\s*Toque na <strong>entrada<\/strong> e depois na <strong>saída<\/strong> para escolher o\s*período e enviá-lo ao proprietário\.\s*<\/p>\s*\)\}/
  );
});

test("A23: a seção 5 dos Termos diz que hoje a garantia disponível é a caução; data da versão nova", () => {
  assert.equal(
    R.GARANTIA_DISPONIVEL_HOJE,
    "Por enquanto, a garantia disponível na Viva é a caução. O seguro-fiança passa a estar disponível quando a cotação com parceiros estiver ativa."
  );
  const termos = ler("app/(public)/termos/page.tsx");
  const s5 = termos.slice(termos.indexOf('<Section title="5. Garantia locatícia">'), termos.indexOf('<Section title="6.'));
  // A obrigação não muda: uma única garantia, nos termos da lei; a frase nova vem depois.
  assert.match(s5, /O contrato exige <strong>uma única<\/strong> garantia \(seguro-fiança ou caução\), nos\s*termos da lei\.\s*\{" "\}\s*\{GARANTIA_DISPONIVEL_HOJE\}/);
  // ASSERÇÃO ALTERADA (L1, coordenador 17/12): a versão do L1 é a de 17/12 (antes, a do A23, 16/12).
  assert.match(termos, /linhaData="Última atualização: 17 de dezembro de 2026"/);
});
