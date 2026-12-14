/*
  Varredura da taxa: ordem do Gerente de 12/12/2026 (Auditoria Pública 2 do Astra, correção mandada pelo Daniel).
  Os textos públicos da taxa têm três defeitos a evitar:
    1. Dizer 12% como taxa geral. A taxa vai de 12% a 6% pela faixa de imóveis ativos, e a partir de 20 é negociada.
    2. Omitir a renovação. A taxa é cobrada uma vez por contrato e uma vez por renovação.
    3. Dizer que a base é o "valor total do contrato". A base é o valor mensal × os meses do período (comissaoSobreContrato), dita no vocabulário da casa (sem "aluguel").
  A cura é feita na constante única quando há uma, e não mexe no modelo do dinheiro de hoje.
  Roda: node --test src/lib/varredura-taxa-guardas.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  BASE_DA_TAXA_TEXTO,
  VEZES_DA_TAXA_TEXTO,
  TEXTO_REGRA_UNICA,
  DESCRICAO_PRECOS,
  MOMENTO_DA_TAXA_PUBLICO,
  TEXTO_RENOVACAO_COMISSAO,
  comissaoSobreContrato,
} from "./cobranca/regra.ts";
import { FAQ } from "./atendimento/faq.ts";
import { perguntasCidade } from "./seo/anuncio-cidade.ts";
import { llmsTxt, llmsFullTxt } from "./seo/llms.ts";
import { guiaPorSlug, textoDoGuia, GUIAS } from "./guias/guias.ts";
import { FRASES_REGRA, DESTAQUES_PRECOS } from "./precos-pagina.ts";
import { SYSTEM_VIVA } from "./atendimento/viva-prompt.ts";

const ler = (f: string) => readFileSync(new URL(`../../${f}`, import.meta.url), "utf8");
// Mordida da Pista 3 ao #4693 (cabeça dccd9d3ef, mutante X2): "valor total de cada contrato" e "dos contratos" também são a base errada.
const BASE_ERRADA = /valor\s+total\s+d(?:[oa]s?|e)\s+(?:cada\s+)?(contrato|per[ií]odo)/i;
const DOZE_GERAL = /(cobra|é de|taxa de servi[çc]o de)\s+(<[^>]+>|\{[^}]*\}|\s)*12\s?%(?!\s*a\s*6)/i;

test("constante única: a base é o valor mensal × os meses do período e a renovação vem sempre", () => {
  assert.equal(BASE_DA_TAXA_TEXTO, "o valor mensal × os meses do período");
  assert.equal(VEZES_DA_TAXA_TEXTO, "uma vez por contrato e uma vez por renovação");
  // A base dita bate com o cálculo: aluguel mensal × meses × taxa.
  assert.equal(comissaoSobreContrato(3000, 3, 0.12), 1080);
  assert.equal(
    TEXTO_REGRA_UNICA,
    "Anunciar é grátis. A Viva cobra do proprietário de 12% a 6% sobre o valor mensal × os meses do período, pela faixa de imóveis ativos, uma vez por contrato e uma vez por renovação. Sem mensalidade.",
  );
  assert.equal(
    DESCRICAO_PRECOS,
    "Anunciar imóveis mobiliados é grátis. A Viva cobra de 12% a 6% do valor mensal × meses, por contrato e renovação, pela faixa de imóveis ativos.",
  );
  assert.ok(DESCRICAO_PRECOS.length <= 155);
  assert.equal(MOMENTO_DA_TAXA_PUBLICO, "cobrada uma vez no fechamento do contrato e uma vez em cada renovação");
  assert.equal(TEXTO_RENOVACAO_COMISSAO, "A taxa é cobrada uma vez em cada contrato e em cada renovação, sobre o valor mensal × os meses do período contratado.");
  for (const t of [TEXTO_REGRA_UNICA, DESCRICAO_PRECOS, MOMENTO_DA_TAXA_PUBLICO, TEXTO_RENOVACAO_COMISSAO]) {
    assert.doesNotMatch(t, BASE_ERRADA);
    assert.doesNotMatch(t, /aluguel/i); // vocabulário da casa (ordens 12eea681/5faa3903)
  }
});

// Os quatro casos da ordem, à letra
test("1. /para-proprietarios: de 12% a 6% pelos imóveis ativos, a partir de 20 negociada, base no valor mensal × os meses do período", () => {
  const s = ler("src/app/(public)/para-proprietarios/page.tsx");
  assert.match(
    s,
    /A taxa de serviço da Viva vai de \{TAXA_MAIOR\} a \{TAXA_MENOR_TEXTO\} sobre o valor mensal × os meses do período, conforme os imóveis ativos do proprietário, uma vez por contrato e uma vez por renovação; a partir de 20 imóveis, a condição é negociada\./,
  );
  assert.doesNotMatch(s, /A taxa de serviço da Viva é de \{TAXA_MAIOR\}/);
  assert.doesNotMatch(s, BASE_ERRADA);
});

test("2. home, tabela: taxa única por contrato e por renovação", () => {
  const s = ler("src/app/(public)/page.tsx");
  assert.match(s, /<CompareRow label="Custo ao dono: taxa única por contrato e por renovação"/);
  assert.doesNotMatch(s, /label="Custo ao dono: taxa única por contrato"/);
  assert.doesNotMatch(s, BASE_ERRADA);
});

test("3. /como-funciona: anunciar é grátis; taxa sobre o valor mensal × os meses do período, por contrato e por renovação", () => {
  const s = ler("src/app/(public)/como-funciona/page.tsx");
  assert.match(s, /anunciar é grátis; a Viva cobra do proprietário uma taxa sobre o valor mensal × os meses do período, uma vez por contrato e uma vez por renovação\./);
  assert.doesNotMatch(s, /cobra só sobre o valor total/);
  assert.doesNotMatch(s, BASE_ERRADA);
});

test("4. /seguranca: cobrada separadamente do proprietário, uma vez por contrato e por renovação", () => {
  const s = ler("src/app/(public)/seguranca/page.tsx");
  assert.match(s, /A taxa de serviço da Viva é cobrada\s+separadamente do proprietário, uma vez por contrato e por renovação/);
  assert.doesNotMatch(s, /única por\s+contrato,/);
});

// A varredura: as outras páginas públicas com os mesmos defeitos
const PAGINAS = [
  "src/app/(public)/page.tsx",
  "src/app/(public)/para-proprietarios/page.tsx",
  "src/app/(public)/como-funciona/page.tsx",
  "src/app/(public)/seguranca/page.tsx",
  "src/app/(public)/empresas/page.tsx",
  "src/app/(public)/precos/page.tsx",
  "src/components/modelo-negocio/modelo-negocio.tsx",
  "src/config/compare-precos.ts",
  "src/lib/precos-pagina.ts",
  "src/lib/seo/anuncio-cidade.ts",
  "src/lib/seo/llms.ts",
  "src/lib/atendimento/faq.ts",
  "src/lib/atendimento/viva-prompt.ts",
  "src/lib/guias/guias.ts",
  "public/apresentacao.html",
];
for (const f of PAGINAS) {
  test(`${f}: sem "valor total do contrato" como base nem 12% como taxa geral`, () => {
    const s = ler(f);
    assert.doesNotMatch(s, BASE_ERRADA);
    assert.doesNotMatch(s, DOZE_GERAL);
  });
}

test("/empresas: a taxa é do proprietário, à parte, por contrato e por renovação; o morador não paga", () => {
  assert.match(
    ler("src/app/(public)/empresas/page.tsx"),
    /const TAXA_EMPRESAS = "A taxa da Viva é do proprietário, cobrada à parte, uma vez por contrato e uma vez por renovação; quem vem morar não paga taxa à plataforma, e não há mensalidade\.";/,
  );
});

test("/precos: herói, título e cabeçalho da tabela", () => {
  const s = ler("src/app/(public)/precos/page.tsx");
  assert.match(s, /title: "Imóveis mobiliados: taxa de 12% a 6%",/);
  assert.match(s, /de \{TAXA_MAIOR_TEXTO\} a \{TAXA_MENOR_TEXTO\} sobre o valor mensal × os meses do período<\/strong>, pela faixa de imóveis ativos, uma vez por contrato e uma vez por renovação\./);
  assert.match(s, />Taxa sobre o valor mensal × meses<\/th>/);
  assert.ok(FRASES_REGRA.includes("A taxa é sobre o valor mensal × os meses do período, uma vez por contrato e uma vez por renovação."));
  // O 12% do destaque diz a faixa (1–2 imóveis ativos), não uma taxa geral.
  assert.deepEqual(DESTAQUES_PRECOS[1], { n: "12%", t: "com 1–2 imóveis ativos" });
});

test("FAQ, páginas de cidade, guia e llms.txt dizem a base e a renovação", () => {
  const r = FAQ.find((p) => p.id === "inquilino-paga")!.resposta;
  assert.match(r, /sobre o valor mensal × os meses do período, uma vez por contrato e uma vez por renovação/);
  const cid = perguntasCidade("Uberlândia").find((p) => p.pergunta === "Quanto custa anunciar?")!.resposta;
  assert.match(cid, /sobre o valor mensal × os meses do período, uma vez por contrato e uma vez por renovação, pela faixa de imóveis ativos/);
  const llms = `${llmsTxt("https://x")}\n${llmsFullTxt("https://x")}`;
  assert.doesNotMatch(llms, BASE_ERRADA);
  assert.match(llms, /o proprietário paga só uma taxa sobre o valor mensal × os meses do período, uma vez por contrato e uma vez por renovação/);
  for (const g of GUIAS) assert.doesNotMatch(textoDoGuia(g), BASE_ERRADA, g.slug);
  assert.match(textoDoGuia(guiaPorSlug("como-precificar-estadia-de-meses")!), /A Viva cobra do proprietário uma taxa sobre o valor mensal × os meses do período, uma vez por contrato e uma vez por renovação/);
});

test("assistente: a base é o valor mensal × os meses do período e a renovação vem dita (mordida da Pista 3, X2)", () => {
  // O assistente responde perguntas de dinheiro: o prompt montado diz a base certa e a renovação, e não traz a base antiga.
  assert.ok(SYSTEM_VIVA.includes(`sobre o valor mensal × os meses do período, ${VEZES_DA_TAXA_TEXTO}, com a taxa da faixa`));
  assert.doesNotMatch(SYSTEM_VIVA, BASE_ERRADA);
  assert.doesNotMatch(SYSTEM_VIVA, /valor\s+total/i);
  // A regex pega as formas antigas que escapavam ("de cada contrato") e deixa passar as frases novas.
  for (const antiga of [
    "sobre o valor total de cada contrato fechado (valor mensal × meses)",
    "sobre o valor total do período renovado",
    "sobre o valor total do contrato fechado",
    "sobre o valor total dos contratos",
  ]) assert.match(antiga, BASE_ERRADA, antiga);
  for (const nova of [TEXTO_REGRA_UNICA, DESCRICAO_PRECOS, MOMENTO_DA_TAXA_PUBLICO, TEXTO_RENOVACAO_COMISSAO]) assert.doesNotMatch(nova, BASE_ERRADA, nova);
});

test("a taxa nunca entra no preço do morador: o morador não paga taxa à plataforma", () => {
  assert.match(FAQ.find((p) => p.id === "inquilino-paga")!.resposta, /^Não\. Buscar, se candidatar, publicar um Pedido de Moradia e conversar não têm custo para o morador\./);
  assert.match(ler("src/app/(public)/page.tsx"), /<CompareRow label="Morador paga R\$ 0 de taxa de plataforma"/);
});
