/*
  Prompt 41 — guardas de código (o E2E t262 confere o mesmo na tela, a 390 e 1280 px):
   - cogumelo: mora na página da estadia — as guardas estão em src/lib/estadia/acoes.test.ts;
   - página do imóvel: a ordem, o "Solicitar" (a candidatura de sempre), a visita em texto terciário, o total pela
     duração e "a Viva não segura dinheiro" em todo rótulo de valor;
   - botão: data-cta="primary" só no primário.
  Roda: node --test src/lib/estadia/prompt-41.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fonteSemComentarios as semComentarios } from "../fonte-sem-comentarios.ts";

const SRC = new URL("../../", import.meta.url).pathname;
const ler = (p: string) => readFileSync(join(SRC, p), "utf8");

test("página do imóvel: ordem do Prompt 41 com o E1355 (galeria → título → síntese → anfitrião → mapa → comodidades → regras → avaliações)", () => {
  // Asserção alterada (fatia 2 da página nova do anúncio, 17/12): o pedido saiu da property-detail.tsx para a peça partilhada
  // components/property/pedido-no-anuncio.tsx, tal e qual; a trava lê as duas.
  const d = semComentarios((ler("app/(public)/imoveis/[id]/property-detail.tsx") + "\n" + ler("components/property/pedido-no-anuncio.tsx")));
  // Asserção alterada (E1355, ORDEM-DUET-2167): o mapa sobe para logo a seguir à Visão geral, antes das comodidades.
  const marcos = ["<PropertyGallery", "<h1", 'data-testid="imovel-sintese"', "<FaixaProprietario", 'id="localizacao"', "<AmenitiesGrid", "<StayRules", 'id="avaliacoes"', 'id="proprietario"'];
  const pos = marcos.map((m) => d.indexOf(m));
  assert.ok(pos.every((p, i) => p > 0 && (i === 0 || p > pos[i - 1])), `ordem ${marcos.map((m, i) => `${m}@${pos[i]}`).join(", ")}`);
  // "Ideal para" mora aqui, logo depois da síntese (saiu do cartão no #953).
  assert.ok(d.indexOf("<IdealPara") > d.indexOf('data-testid="imovel-sintese"'));
  // Sem cômodo marcado nas fotos (o dado ainda não existe): o bloco "Onde você vai dormir" não aparece; "Tempo até" não entra.
  assert.doesNotMatch(d, /Onde você vai dormir|Tempo até|em breve/i);
  // Coração e compartilhar como ícones; galeria em tela cheia no celular com "1/N"; mosaico de 5 com "Ver todas as fotos".
  assert.match(d, /<FavoriteButton propertyId=\{property\.id\} \/>/);
  assert.match(d, /<ShareButton icone /);
  const g = ler("components/property-gallery.tsx");
  assert.match(g, /data-testid="galeria-indicador"/);
  assert.match(g, /-mx-4 -mt-8 sm:-mx-8 md:hidden/);
  assert.match(g, /<Images className="h-4 w-4" \/> Ver todas as fotos/);
});

test("página do imóvel: UM primário 'Pedir para morar' (IMÓVEL-CTA; a candidatura de sempre); a visita é texto terciário", () => {
  // Asserção alterada (fatia 2 da página nova do anúncio, 17/12): o pedido saiu da property-detail.tsx para a peça partilhada
  // components/property/pedido-no-anuncio.tsx, tal e qual; a trava lê as duas.
  const d = semComentarios((ler("app/(public)/imoveis/[id]/property-detail.tsx") + "\n" + ler("components/property/pedido-no-anuncio.tsx")));
  // Asserção alterada (fatia 3): a janela da dúvida ("const composer") saiu para a peça partilhada; as ações acabam antes
  // do total pela duração (const meses), que vem logo a seguir na property-detail.tsx.
  const acoes = d.slice(d.indexOf("const actions = candidatouSe"), d.indexOf("const meses = mesesDoTotalDaPagina(selecao"));
  assert.equal((acoes.match(/variant="primary"/g) ?? []).length, 1);
  assert.match(acoes, /ROTULO_CTA_IMOVEL/);
  assert.match(acoes, /onClick=\{abrirSolicitacao\}/); // o mesmo fluxo da candidatura
  assert.match(acoes, /variante="tertiary"/);
  // O passo final do fluxo segue sendo "Enviar candidatura".
  assert.match(d, /"Enviar candidatura"/);
  const barra = ler("components/property/barra-fixa-celular.tsx");
  assert.match(barra, /\{pending \? "Enviando\.\.\." : ROTULO_CTA_IMOVEL\}/);
  assert.match(barra, /data-cta=\{marcaCta\("primary"\)\}/);
  assert.match(barra, /buttonClasses\(\{ variant: "tertiary", size: "sm" \}\)\}>\s*Agendar visita/);
  assert.match(barra, /shadow-flutuante/);
});

test("valor: 'R$ X/mês · R$ Y em N meses' pela regra do cartão e 'a Viva não segura dinheiro' em todo rótulo de valor", () => {
  // Asserção alterada (fatia 2 da página nova do anúncio, 17/12): o pedido saiu da property-detail.tsx para a peça partilhada
  // components/property/pedido-no-anuncio.tsx, tal e qual; a trava lê as duas.
  const d = (ler("app/(public)/imoveis/[id]/property-detail.tsx") + "\n" + ler("components/property/pedido-no-anuncio.tsx"));
  // E53: o período escolhido no calendário/caixa/diálogo vem primeiro; sem ele, a estadia mínima (o período de referência).
  // E920: a duração da última busca guardada no aparelho saiu daqui (antes: "…?? mesesDoCartao(mesesBusca || undefined, …)");
  // ela trocava o período do total sozinha, depois de a página carregar.
  assert.match(d, /const meses = mesesDoTotalDaPagina\(selecao, property\.minPeriodDays\);/);
  assert.match(ler("lib/imovel/selecao-estadia.ts"), /return mesesDaSelecao\(sel\) \?\? mesesDoCartao\(undefined, minPeriodDays \?\? undefined\);/);
  assert.match(ler("lib/barra-fixa-imovel.ts"), /rotuloPreco\(\{ mensal: total, meses: p\.meses \?\? 1 \}\)/);
  // E1322: a data mostrada é a pública (a calculada só sobre uma data declarada).
  // Asserção alterada (4420 delta 2, ORDEM-DUET-2006): o valor "R$ X/mês" saiu para o componente único CaixaDoTotal, que só usa
  // rotuloPreco(...).valor (a data nunca entrou no valor); a data pública continua no PriceCard, na linha "Disponível a partir de".
  assert.match(ler("components/property/caixa-do-total.tsx"), /const preco = rotuloPreco\(\{ mensal: mes\.total, meses \}\);/);
  assert.match(ler("components/property/price-card.tsx"), /const dataPublica = dataDisponivelPublica\(disponivelDesde, property\.availableFrom\);/);
  assert.match(ler("components/property/price-card.tsx"), /const availableFrom = disponivelFuturo\(dataPublica \?\? undefined\);/);
  assert.match(ler("components/property/price-card.tsx"), /FRASE_NAO_SEGURA_DINHEIRO/);
  // Barra do celular (decisão do Muse, 31/10): a frase oficial do IMÓVEL-CTA sob o botão diz que o pagamento vai direto
  // ao proprietário; a linha "não segura dinheiro" saiu para a barra não repetir a mesma ideia.
  const barra = ler("components/property/barra-fixa-celular.tsx");
  assert.match(barra, /\{FRASE_CTA_IMOVEL\}/);
  assert.doesNotMatch(barra, /FRASE_NAO_SEGURA_DINHEIRO|barra-nao-segura/);
});

test("botão: data-cta=\"primary\" só no primário (primary e os nomes antigos accent/gold)", () => {
  const b = ler("components/ui/button.tsx");
  // Asserção alterada (decisão do Gerente, E1427 fatia B, MU-7): a variante "fim" (o .btn do mockup nas telas do fim do
  // menu) é o primário dessas telas e leva a mesma marca; continua exata, só acrescenta a variante nomeada.
  assert.match(b, /return variant === "primary" \|\| variant === "accent" \|\| variant === "gold" \|\| variant === "fim" \? "primary" : "";/);
  assert.match(b, /data-cta=\{marcaCta\(variant\)\}/);
});
