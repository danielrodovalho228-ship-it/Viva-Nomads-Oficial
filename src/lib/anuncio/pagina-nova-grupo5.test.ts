/*
  Página nova do anúncio, grupo 5 da fidelidade a 390: «Bom saber» e «Privacidade», pela medida por bloco (decisão do
  coordenador de 18/12, opção A). «Nível Essencial» fica nas Dúvidas do PR: o mockup junta o nível e o padrão mínimo num
  texto só, com uma promessa nova («Você confere cada um na entrada»), o que é conteúdo, não desenho.
   • Bom saber: a frase-resumo passa para dentro do título de cada tema (um <small>, como o .acc do mockup), com o mesmo
     aspeto na página de hoje; com zona, os resumos da caução e da manutenção tapam-se como regra (a Viva não toca no
     dinheiro do aluguel; a manutenção tem as três etapas);
   • Privacidade: com zona, as linhas declaradas pelo anunciante tapam-se como dados; a 390, o título é o .sec, sem ícone,
     e as linhas o .inc;
   • a 1280 não muda (só max-md:).
  Roda: node --test src/lib/anuncio/pagina-nova-grupo5.test.ts
*/
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";
import { EA } from "./anuncio-novo-estilo.ts";
import { BLOCOS_APROVADOS, NOTAS_DE_DESENHO, RAZOES_DA_PAGINA, ZONAS_DA_REFERENCIA } from "./blocos-do-anuncio.ts";
import { CAUCAO_PAGAMENTO_RESUMO, linhasBomSaber } from "./resumos-imovel.ts";
import { SAMPLE_PROPERTIES } from "../properties.ts";

const ler = (f: string) => fonteSemComentarios(readFileSync(new URL(f, import.meta.url), "utf8"));
const PAGINA = ler("../../components/anuncio-novo/anuncio-novo.tsx");
const ANTIGA = ler("../../app/(public)/imoveis/[id]/property-detail.tsx");
const BOM = ler("../../components/property/bom-saber.tsx");
const PRIV = ler("../../components/property/privacidade-acesso.tsx");
const TAPAR = /const tapar = zona \? \{ "data-fidelidade": "tapar", "data-fidelidade-tipo": zona\.tipo, "data-fidelidade-razao": zona\.razao \} : \{\};/;
const ZONA = "zona\\?: \\{ tipo: string; razao: string \\}";

test("G5-1: a página nova passa a zona ao Bom saber e à Privacidade, dentro do estilo de cada um; a de hoje não", () => {
  assert.match(
    PAGINA,
    /<section className=\{EA\.cartao\} id="bom-saber" data-bloco="bom-saber">\s*<div className=\{EA\.bomSaber\}>\s*<BomSaber property=\{property\} zona=\{RAZOES_DA_PAGINA\.bomSaber\} \/>\s*<\/div>\s*<\/section>/,
  );
  assert.match(
    PAGINA,
    /<section className=\{EA\.cartao\} id="privacidade" data-bloco="privacidade">\s*<div className=\{EA\.privacidade\}>\s*<PrivacidadeAcesso privacidade=\{property\.privacidade\} tipoEntrada=\{property\.chegadaEPedido\?\.tipoEntrada\} zona=\{RAZOES_DA_PAGINA\.privacidade\} \/>\s*<\/div>\s*<\/section>/,
  );
  assert.match(ANTIGA, /<BomSaber property=\{property\} \/>/);
  assert.doesNotMatch(ANTIGA, /<(BomSaber|PrivacidadeAcesso)[^>]*zona=/);
});

test("G5-2: Bom saber — o resumo dentro do título (como o .acc); só os resumos da caução e da manutenção se tapam", () => {
  assert.match(BOM, new RegExp(`export function BomSaber\\(\\{ property, zona \\}: \\{ property: Property; ${ZONA} \\}\\)`));
  assert.match(BOM, TAPAR);
  assert.match(BOM, /const RESUMOS_DE_REGRA: readonly ChaveBomSaber\[\] = \["caucao", "manutencao"\];/);
  assert.match(BOM, /const deRegra = RESUMOS_DE_REGRA\.includes\(l\.chave\);/);
  // Os outros temas: o resumo dentro do título, como o .acc (mesmo aspeto na página de hoje).
  assert.match(
    BOM,
    /titulo=\{\s*deRegra \? \(\s*l\.titulo\s*\) : \(\s*<>\s*\{l\.titulo\}\s*\{l\.resumo && <small className="mt-1 block text-sm font-normal text-muted">\{l\.resumo\}<\/small>\}\s*<\/>\s*\)\s*\}/,
  );
  // Os de regra: à parte, tapados (dentro do título, o tapado de duas linhas levava o título com ele na medida).
  assert.match(BOM, /resumo=\{deRegra && l\.resumo \? <span className="block" \{\.\.\.tapar\}>\{l\.resumo\}<\/span> : undefined\}/);
  assert.equal((BOM.match(/\{\.\.\.tapar\}/g) ?? []).length, 1, "o tapar só se usa no resumo de regra");
});

test("G5-3: Privacidade — só as linhas declaradas se tapam, e só com zona (o título mede-se)", () => {
  assert.match(
    PRIV,
    new RegExp(`export function PrivacidadeAcesso\\(\\{ privacidade, tipoEntrada, zona \\}: \\{ privacidade\\?: Privacidade; tipoEntrada\\?: string \\| null; ${ZONA} \\}\\)`),
  );
  assert.match(PRIV, TAPAR);
  assert.match(PRIV, /<ul className="mt-3 space-y-3 text-sm text-ink" data-testid="privacidade-linhas" \{\.\.\.tapar\}>/);
  assert.equal((PRIV.match(/\{\.\.\.tapar\}/g) ?? []).length, 1);
});

test("G5-4: o desenho dos dois cartões a 390, travado inteiro; a 1280 não muda (só max-md:)", () => {
  for (const k of ["bomSaber", "privacidade"] as const)
    assert.ok(EA[k].split(/\s+/).every((c) => c.startsWith("max-md:")), `${k}: a 1280 não muda`);
  const T =
    "max-md:[&_h2]:mb-[8px] max-md:[&_h2]:pb-0 max-md:[&_h2]:text-[16.5px] max-md:[&_h2]:font-[800] max-md:[&_h2]:leading-[normal] max-md:[&_h2]:tracking-normal max-md:[&_h2]:text-[#17323f]";
  assert.equal(
    EA.bomSaber,
    `${T} max-md:[&_section>ul]:divide-[#eef3f4] max-md:[&_section>ul]:border-b max-md:[&_section>ul]:border-[#eef3f4] max-md:[&_button]:min-h-0 max-md:[&_button]:gap-[10px] max-md:[&_button]:py-[11px] max-md:[&_button>span>span:first-child]:text-[14.5px] max-md:[&_button>span>span:first-child]:font-[700] max-md:[&_button>span>span:first-child]:leading-[normal] max-md:[&_button>span>span:first-child]:text-[#17323f] max-md:[&_button_small]:mt-[1px] max-md:[&_button_small]:text-[12.5px] max-md:[&_button_small]:font-[500] max-md:[&_button_small]:leading-[normal] max-md:[&_button_small]:text-[#5d7280] max-md:[&_button>span>span+span]:mt-[1px] max-md:[&_button>span>span+span]:text-[12.5px] max-md:[&_button>span>span+span]:font-[500] max-md:[&_button>span>span+span]:leading-[normal] max-md:[&_button>span>span+span]:text-[#5d7280]`,
  );
  assert.equal(
    EA.privacidade,
    `${T} max-md:[&_h2_svg]:hidden max-md:[&_ul]:mt-0 max-md:[&_ul]:space-y-0 max-md:[&_li]:items-center max-md:[&_li]:gap-[11px] max-md:[&_li]:border-b max-md:[&_li]:border-[#eef3f4] max-md:[&_li]:py-[8px] max-md:[&_li]:text-[14px] max-md:[&_li]:font-[600] max-md:[&_li]:text-[#17323f] max-md:[&_li>svg]:mt-0 max-md:[&_li>svg]:h-[21px] max-md:[&_li>svg]:w-[21px]`,
  );
});

test("G5-5: as zonas do grupo 5 (cerca 3), só a 390, e a aprovação (cerca 5); o Nível fica de fora", () => {
  assert.equal(RAZOES_DA_PAGINA.bomSaber.tipo, "regra");
  assert.match(RAZOES_DA_PAGINA.bomSaber.razao, /não toca no dinheiro do aluguel/);
  assert.equal(RAZOES_DA_PAGINA.privacidade.tipo, "dados");
  assert.match(RAZOES_DA_PAGINA.privacidade.razao, /linhasPrivacidadePublica/);
  assert.deepEqual(
    ZONAS_DA_REFERENCIA.filter((z) => ["bom-saber", "nivel", "privacidade"].includes(z.bloco)).map((z) => [z.bloco, z.tipo, z.trecho, !!z.linha, z.larguras]),
    [
      ["bom-saber", "regra", "O pagamento é feito dentro da Viva", false, [390]],
      ["bom-saber", "regra", "Urgente: resposta em até 4 h", false, [390]],
      ["privacidade", "dados", "Sem câmeras no interior", false, [390]],
      ["privacidade", "dados", "Câmeras externas: portaria do condomínio", false, [390]],
      ["privacidade", "dados", "Acesso: chave", false, [390]],
    ],
  );
  // Os doze primeiros são os do grupo 5; os grupos seguintes juntam-se depois (o grupo 6 trava os seus).
  assert.deepEqual(BLOCOS_APROVADOS[390].slice(0, 12), [
    "faixa", "galeria", "cabeca", "sobre", "destaques", "localizacao", "caminho", "incluso", "trabalho", "regras", "bom-saber", "privacidade",
  ]);
  assert.ok(!BLOCOS_APROVADOS[390].includes("nivel"), "o Nível espera a decisão do coordenador");
  assert.deepEqual(BLOCOS_APROVADOS[1280], []);
});

test("G5-6: a cerca do dinheiro — o resumo da caução é o literal da página, e nunca a frase do mockup (mordida 7851664278, T34)", () => {
  // O resumo fica tapado na medida do lab (regra): só este teste guarda o texto.
  assert.equal(CAUCAO_PAGAMENTO_RESUMO, "O valor mensal vai direto ao proprietário");
  for (const p of SAMPLE_PROPERTIES) {
    const caucao = linhasBomSaber(p).find((l) => l.chave === "caucao");
    assert.ok(caucao, p.id);
    assert.equal(caucao.resumo, "O valor mensal vai direto ao proprietário", p.id);
    for (const t of [caucao.resumo, ...caucao.detalhe]) {
      assert.doesNotMatch(t, /dentro da Viva/i, `${p.id}: a Viva não toca no dinheiro do aluguel`);
      assert.doesNotMatch(t, /pagamento é feito/i, `${p.id}: a frase do mockup não entra na página`);
    }
  }
});

test("G5-7: as zonas gravadas no referencia-390.json batem com o código para o Bom saber e a Privacidade (mordida 7851664278, T35)", () => {
  // A geometria (x, y, largura, altura) é da t9613 e só o lab a vê; aqui confere-se o que o código decide.
  const json = JSON.parse(readFileSync(new URL("../../../docs/capturas/anuncio-novo/referencia-390.json", import.meta.url), "utf8")) as {
    zonasDaReferencia: { bloco: string; tipo: string; trecho: string }[];
  };
  const dos = (b: string) => b === "bom-saber" || b === "privacidade";
  assert.deepEqual(
    json.zonasDaReferencia.filter((z) => dos(z.bloco)).map((z) => [z.bloco, z.tipo, z.trecho]),
    [...NOTAS_DE_DESENHO, ...ZONAS_DA_REFERENCIA].filter((z) => dos(z.bloco) && z.larguras.includes(390)).map((z) => [z.bloco, z.tipo, z.trecho]),
  );
});
