/*
  Guardas da varredura pública (PR 4594). A mordida da Pista 3 de 12/12/2026 encontrou 15 mutantes vivos, e este
  ficheiro prende cada um.
  Regra do Gerente de 12/12/2026: os textos públicos descrevem o que o produto faz hoje, pelo código.
  - Contacto: a ordem do Daniel de 12/12/2026 põe contato@ como o e-mail público. suporte@ fica só como remetente.
  - Identidade: a verificação está em preparação, e nenhum texto público a dá como ativa.
  - Caução: hoje é paga direto ao proprietário, fica com ele e é devolvida por ele depois da conferência de saída.
  - Taxa: a escada vai por imóveis ativos (escadaTaxasCurta) e só se diz a partir de lib/cobranca/regra.ts.
  Aditamento do Gerente de 12/12/2026 (auditoria do Astra): identidade em /parceiros/avaliadores e /ajuda, avisos
  antifraude pelo contrato (não "fora da plataforma") e prazo em dias (30 a 180).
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
import { PASSOS_AVALIACAO_TESTE } from "./vistoria/avaliacao-de-teste.ts";
import { TEMAS_AJUDA } from "./ajuda/temas.ts";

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
  // Asserção alterada (Gerente, ronda de 14/12/2026: o resto da "conferência" no texto público passa a "vistoria", pela decisão do Daniel, CK-22): antes "…depois da conferência de saída.".
  assert.match(h, /A caução é paga direto ao proprietário, fica com ele e é devolvida por ele no fim da estadia, depois da vistoria de saída\./);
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
  // Asserção alterada (ordem do Gerente de 12/12/2026, Auditoria Pública 2 do Astra: a base é o valor mensal × os meses do período e a renovação não se omite): antes "taxa sobre o valor total do contrato fechado, pela faixa…" nas duas linhas.
  assert.ok(t.includes(`taxa sobre o valor mensal × os meses do período, uma vez por contrato e uma vez por renovação, pela faixa de imóveis ativos (${escadaTaxasCurta()}), e comparação`));
  assert.ok(t.includes(`o proprietário paga só uma taxa sobre o valor mensal × os meses do período, uma vez por contrato e uma vez por renovação, pela faixa de imóveis ativos (${escadaTaxasCurta()}), sem mensalidade.`));
  assert.doesNotMatch(t, /menor com mais imóveis/);
});

test("/precos h2 e rótulo do simulador dizem imóveis ATIVOS", () => {
  assert.match(ler("src/app/(public)/precos/page.tsx"), />Quanto mais imóveis ativos, menor a taxa<\/h2>/);
  const sim = ler("src/components/precos/simulador-bolso.tsx");
  // O rótulo visível (o comentário do topo cita o nome antigo do campo, por isso a guarda é ao rótulo).
  assert.match(sim, />\s*Imóveis ativos seus na Viva\s*</);
});

// ── Aditamento do Gerente de 12/12/2026 (auditoria de fora do Astra, avaliada pelo Gerente) ─────────────────────────

// 1. Identidade: em /parceiros/avaliadores (requisitos e passo 3) e em /ajuda/proprietarios, futura, nunca ativa.
test("/parceiros/avaliadores, passo 3: 'com a identidade verificada' leva a ressalva 'em preparação'", () => {
  assert.equal(
    PASSOS_AVALIACAO_TESTE[2],
    "A Viva revisa a avaliação. Depois da revisão, com a identidade verificada (a verificação está em preparação), você fica ativo e aparece na lista de avaliadores da sua cidade.",
  );
  const pg = ler("src/app/(public)/parceiros/avaliadores/page.tsx");
  assert.match(pg, /"Identidade verificada na Viva, quando a verificação estiver disponível \(está em preparação\)\.",/);
  assert.doesNotMatch(pg, /"Identidade verificada na Viva\.",/);
});

test("nenhuma frase pública diz 'identidade verificada' sem a ressalva de que está em preparação", () => {
  const frases = [...PASSOS_AVALIACAO_TESTE, VIRAR_PARCEIRO_LANCAMENTO, ...FAQ.map((p) => p.resposta)];
  for (const f of frases) {
    if (/identidade verificada/i.test(f)) assert.match(f, /em preparação/, f);
  }
});

// 2. Antifraude: o pagamento direto ao proprietário é o normal; o que se desaconselha é pagar FORA DO CONTRATO e da
// conversa da Viva. Nada de custódia nem de pagamento dentro da Viva.
const FORA_DA_PLATAFORMA = /pagamento (por )?fora da plataforma|pagar por fora \(Pix direto\)|Pix direto|dinheiro por fora/i;
const CUSTODIA = /dentro da Viva|guarda(da)? pela Viva|a Viva guarda/i;

test("/seguranca: desconfiar de pagamento fora do contrato e da conversa, não 'fora da plataforma'", () => {
  const s = ler("src/app/(public)/seguranca/page.tsx");
  assert.match(s, />\s*Desconfie de quem pede pagamento fora do contrato ou fora da conversa da Viva\s*</);
  assert.match(s, /Golpistas agem quase sempre com pressa e pedido de dinheiro fora do contrato\./);
  assert.doesNotMatch(s, FORA_DA_PLATAFORMA);
  assert.doesNotMatch(s, CUSTODIA);
});

test("guia Documentos: pagamento que não está no contrato nem na conversa da Viva", () => {
  const g = textoDoGuia(guiaPorSlug("documentos-para-morar-em-imovel-mobiliado")!);
  assert.match(g, /Se alguém pedir documento fora da plataforma, ou pagamento que não está no contrato nem foi combinado na conversa da Viva, pare e leia \/seguranca\./);
  assert.doesNotMatch(g, FORA_DA_PLATAFORMA);
});

test("/ajuda/seguranca: a pergunta do golpe não associa o Pix direto a pagar por fora; o pagamento direto é o normal", () => {
  const g = FAQ.find((p) => p.id === "golpe")!;
  assert.equal(g.pergunta, "Pediram para eu pagar algo fora do contrato. É seguro?");
  assert.match(g.resposta, /^O valor mensal e a caução são pagos direto ao proprietário, como está no contrato assinado pela plataforma: isso é o normal\. Não pague nada que não esteja no contrato nem que tenha sido combinado fora da conversa da Viva/);
  assert.doesNotMatch(`${g.pergunta} ${g.resposta}`, FORA_DA_PLATAFORMA);
  assert.doesNotMatch(g.resposta, CUSTODIA);
  assert.equal(TEMAS_AJUDA.find((t) => t.id === "seguranca")!.resumo.startsWith("Pagamento fora do contrato,"), true);
});

test("assistente e denúncia: não mandam evitar pagamento 'por fora da plataforma' nem tratam o Pix como golpe", () => {
  const chat = ler("src/lib/atendimento/viva-chat.ts");
  assert.match(chat, /Golpe ou pedido de pagamento fora do contrato: o valor mensal e a caução vão direto ao proprietário, como está no contrato, e isso é normal\./);
  assert.doesNotMatch(chat, /pagamento por fora ou pedido de Pix/);
  const den = ler("src/components/mensagens/denunciar-conversa.tsx");
  assert.match(den, /não pague nada que não esteja no contrato e não passe senhas nem códigos\./);
  assert.doesNotMatch(den, /por fora da plataforma/);
});

// 3. Prazo: a regra diz-se "30 a 180 dias", não "1 a 6 meses".
test("prazo público em dias: /para-proprietarios, FAQ (morador e contratos), llms.txt e assistente", () => {
  const pp = ler("src/app/(public)/para-proprietarios/page.tsx");
  assert.match(pp, /title: "Para proprietários: estadias de 30 a 180 dias",/);
  assert.doesNotMatch(pp, /1 a 6 meses/);
  assert.equal(FAQ.find((p) => p.id === "prazo")!.resposta, "Estadias de 30 a 180 dias.");
  const temasComPrazo = TEMAS_AJUDA.filter((t) => (t.perguntas as readonly string[]).includes("prazo")).map((t) => t.id);
  assert.ok(temasComPrazo.length > 0, "a pergunta do prazo está na Ajuda");
  const llms = `${llmsTxt("https://x")}\n${llmsFullTxt("https://x")}`;
  assert.match(llms, /estadias de 30 a 180 dias, para profissionais em transição/);
  assert.match(llms, /- Estadias de 30 a 180 dias, em blocos de até/);
  assert.doesNotMatch(llms, /\b1 a 6 meses\b/);
  assert.match(ler("src/lib/atendimento/viva-prompt.ts"), /`- Estadias de 30 a \$\{REGRAS_CONTRATO\.prazoMaxDias\} dias\. Não fale em blocos\.`/);
});
