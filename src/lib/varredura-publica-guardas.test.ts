/*
  Guardas da varredura pública (PR 4594). A mordida da Pista 3 de 12/12/2026 encontrou 15 mutantes vivos, e este
  ficheiro prende cada um.
  Regra do Gerente de 12/12/2026: os textos públicos descrevem o que o produto faz hoje, pelo código.
  - Contacto: a ordem do Daniel de 12/12/2026 põe contato@ como o e-mail público. suporte@ fica só como remetente.
  - Identidade: a verificação está em preparação, e nenhum texto público a dá como ativa.
  - Caução: hoje é paga direto ao proprietário, fica com ele e é devolvida por ele depois da conferência de saída.
  - Taxa: a escada vai por imóveis ativos (escadaTaxasCurta) e só se diz a partir de lib/cobranca/regra.ts.
  Roda: node --test src/lib/varredura-publica-guardas.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { CONTATO_EMAIL } from "./site.ts";
import { guiaPorSlug, textoDoGuia } from "./guias/guias.ts";
import { FAQ } from "./atendimento/faq.ts";
import { VIRAR_PARCEIRO_LANCAMENTO } from "./atendimento/parceiros-texto.ts";
import { perguntasCidade } from "./seo/anuncio-cidade.ts";
import { llmsTxt, llmsFullTxt } from "./seo/llms.ts";
import { escadaTaxasCurta } from "./cobranca/regra.ts";

const ler = (f: string) => readFileSync(new URL(`../../${f}`, import.meta.url), "utf8");

// C1
test("o e-mail público é exatamente contato@vivanomads.com.br", () => {
  assert.equal(CONTATO_EMAIL, "contato@vivanomads.com.br");
});

// C3–C7 (o rodapé já tem a guarda dele em ci/e990)
const SUPERFICIES_EMAIL = [
  "src/app/(public)/ajuda/page.tsx",
  "src/app/(public)/ajuda/fale-com-a-viva/page.tsx",
  "src/app/(public)/sobre/page.tsx",
  "src/components/precos/simulador-bolso.tsx",
  "src/components/modelo-negocio/modelo-negocio.tsx",
];
for (const f of SUPERFICIES_EMAIL) {
  test(`${f}: mostra CONTATO_EMAIL e nenhum suporte@`, () => {
    const s = ler(f);
    assert.doesNotMatch(s, /SUPORTE_EMAIL|suporte@/);
    assert.match(s, /import \{[^}]*\bCONTATO_EMAIL\b[^}]*\} from "@\/lib\/site";/);
    assert.match(s, /mailto:\$\{CONTATO_EMAIL\}/);
  });
}
for (const f of SUPERFICIES_EMAIL.slice(0, 3)) {
  test(`${f}: o texto do link é o próprio CONTATO_EMAIL`, () => {
    assert.match(ler(f), />\s*\{CONTATO_EMAIL\}\s*<\/a>/);
  });
}

// Identidade: G1, X3, X5 e os três sítios da correção 1 da Pista 3
const IDENTIDADE_ATIVA = /\bCAF\b|já verificad|inquilino verificado|Todo inquilino é verificado|enviado dentro da plataforma, e você acompanha a análise/i;

test("guia Documentos: a verificação de identidade está em preparação, sem análise no painel", () => {
  const g = textoDoGuia(guiaPorSlug("documentos-para-morar-em-imovel-mobiliado")!);
  assert.match(g, /A verificação de identidade dentro da plataforma está em preparação e ainda não funciona para contas reais\./);
  assert.doesNotMatch(g, IDENTIDADE_ATIVA);
});

test("/modelodenegocio: 'identidade verificada' não é diferencial ativo; diz 'em preparação'", () => {
  const s = ler("src/components/modelo-negocio/modelo-negocio.tsx");
  assert.doesNotMatch(s, /sem entra e sai, identidade verificada/);
  assert.match(s, /A Viva é diferente: estadias de meses, sem entra e sai, e proteção antifraude\. A verificação de identidade está em preparação\./);
});

test("FAQ 'Como ser avaliador credenciado': a identidade verificada leva a ressalva 'em preparação'", () => {
  const r = FAQ.find((p) => p.id === "como-ser-avaliador")!.resposta;
  assert.match(r, /A Viva pede a identidade verificada, quando a verificação estiver disponível \(está em preparação\), CNPJ válido/);
});

test("'Como virar parceiro': a identidade verificada leva a ressalva 'em preparação'", () => {
  assert.match(VIRAR_PARCEIRO_LANCAMENTO, /a identidade verificada, quando a verificação estiver disponível \(está em preparação\)\.$/);
  assert.doesNotMatch(VIRAR_PARCEIRO_LANCAMENTO, /com a identidade verificada e CNPJ/);
});

test("llms-full.txt (que leva a FAQ) não dá a identidade como ativa", () => {
  const full = llmsFullTxt("https://x");
  assert.doesNotMatch(full, IDENTIDADE_ATIVA);
  assert.doesNotMatch(full, /identidade verificada(?!, quando a verificação estiver disponível)/);
});

// apresentacao.html (servida em /apresentacao.html): X2, X3, X5
test("apresentacao.html: identidade em preparação, caução com o proprietário, sem CAF nem conta vinculada", () => {
  const h = ler("public/apresentacao.html");
  assert.doesNotMatch(h, IDENTIDADE_ATIVA);
  assert.doesNotMatch(h, /conta vinculada|com a emissora/i);
  assert.match(h, /A caução é paga direto ao proprietário, fica com ele e é devolvida por ele no fim da estadia, depois da conferência de saída\./);
  assert.match(h, /<h4>🔎 Verificação de identidade<\/h4><p>Em preparação: ainda não funciona para contas reais\.<\/p>/);
  assert.match(h, /Recebe candidaturas de inquilinos \(a verificação de identidade está em preparação\)/);
});

// Taxa: A1, L1, L2, P4, S1
test("pergunta de cidade 'Quanto custa anunciar?' diz a escada inteira por imóveis ativos", () => {
  const r = perguntasCidade("Uberlândia").find((p) => p.pergunta === "Quanto custa anunciar?")!.resposta;
  assert.ok(r.includes(`pela faixa de imóveis ativos: ${escadaTaxasCurta()}.`), r);
  assert.doesNotMatch(r, /menor para quem tem mais imóveis/);
});

test("llms.txt: as duas linhas da taxa dizem a escada por imóveis ativos", () => {
  const t = llmsTxt("https://x");
  assert.ok(t.includes(`taxa sobre o valor total do contrato fechado, pela faixa de imóveis ativos (${escadaTaxasCurta()}), e comparação`));
  assert.ok(t.includes(`o proprietário paga só uma taxa sobre o valor total do contrato fechado, pela faixa de imóveis ativos (${escadaTaxasCurta()}), sem mensalidade.`));
  assert.doesNotMatch(t, /menor com mais imóveis/);
});

test("/precos h2 e rótulo do simulador dizem imóveis ATIVOS", () => {
  assert.match(ler("src/app/(public)/precos/page.tsx"), />Quanto mais imóveis ativos, menor a taxa<\/h2>/);
  const sim = ler("src/components/precos/simulador-bolso.tsx");
  // O rótulo visível (o comentário do topo cita o nome antigo do campo, por isso a guarda é ao rótulo).
  assert.match(sim, />\s*Imóveis ativos seus na Viva\s*</);
});
