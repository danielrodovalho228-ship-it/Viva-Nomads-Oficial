/*
  Página nova do anúncio, grupo 4 da fidelidade a 390: «O imóvel e o que está incluso», «Espaço de trabalho» e «Regras
  da estadia», pela medida por bloco (decisão do coordenador de 18/12, opção A).
   • os três componentes são partilhados com a página de hoje: ganham `zona` (opcional) e, sem ela, ficam iguais;
   • a 390 os títulos são o .sec, o «Tem» e o «Não tem» o .sub2, as linhas o .inc e o .rule do mockup; a partir de md,
     o desenho de antes (só variantes max-md:);
   • o conteúdo do cadastro (comodidades, internet e itens de trabalho, regras) tapa-se como dados, dos dois lados.
  Roda: node --test src/lib/anuncio/pagina-nova-grupo4.test.ts
*/
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";
import { EA } from "./anuncio-novo-estilo.ts";
import { BLOCOS_APROVADOS, RAZOES_DA_PAGINA, ZONAS_DA_REFERENCIA } from "./blocos-do-anuncio.ts";

const ler = (f: string) => fonteSemComentarios(readFileSync(new URL(f, import.meta.url), "utf8"));
const PAGINA = ler("../../components/anuncio-novo/anuncio-novo.tsx");
const ANTIGA = ler("../../app/(public)/imoveis/[id]/property-detail.tsx");
const INCLUSO = ler("../../components/property/amenities-grid.tsx");
const TRABALHO = ler("../../components/property/workspace-section.tsx");
const REGRAS = ler("../../components/property/stay-rules.tsx");
const TAPAR = /const tapar = zona \? \{ "data-fidelidade": "tapar", "data-fidelidade-tipo": zona\.tipo, "data-fidelidade-razao": zona\.razao \} : \{\};/;
const ASSINATURA = (nome: string) =>
  new RegExp(`export function ${nome}\\(\\{ property, zona \\}: \\{ property: Property; zona\\?: \\{ tipo: string; razao: string \\} \\}\\)`);

test("G4-1: a página nova passa a zona aos três cartões, dentro do estilo de cada um; a de hoje não", () => {
  for (const [id, componente, extra] of [
    ["incluso", "AmenitiesGrid", ""],
    ["trabalho", "WorkspaceSection", ""],
    ["regras", "StayRules", String.raw`\s*<p className=\{EA\.textoSeguinte\}>\{FRASE_VISTORIAS\}<\/p>`],
  ])
    assert.match(
      PAGINA,
      new RegExp(
        String.raw`<section className=\{EA\.cartao\} id="${id}" data-bloco="${id}">\s*<div className=\{EA\.${id}\}>\s*<${componente} property=\{property\} zona=\{RAZOES_DA_PAGINA\.${id}\} \/>${extra}\s*<\/div>\s*<\/section>`,
      ),
      id,
    );
  for (const c of ["AmenitiesGrid", "WorkspaceSection", "StayRules"]) {
    assert.match(ANTIGA, new RegExp(`<${c} property=\\{property\\} \\/>`), `${c} na página de hoje, sem zona`);
    assert.doesNotMatch(ANTIGA, new RegExp(`<${c}[^>]*zona=`), `${c} na página de hoje, sem zona`);
  }
});

test("G4-2: os componentes partilhados tapam só o conteúdo do cadastro, e só com zona (os títulos medem-se)", () => {
  for (const [nome, fonte] of [["AmenitiesGrid", INCLUSO], ["WorkspaceSection", TRABALHO], ["StayRules", REGRAS]] as const) {
    assert.match(fonte, ASSINATURA(nome), nome);
    assert.match(fonte, TAPAR, nome);
    assert.doesNotMatch(fonte, /<h[23][^>]*\{\.\.\.tapar\}/, `${nome}: os títulos não se tapam`);
  }
  assert.match(INCLUSO, /data-testid="comodidades-principais" \{\.\.\.tapar\}>/);
  assert.match(INCLUSO, /<ul className="mt-3 grid grid-cols-2 gap-x-4 gap-y-3" data-testid="comodidades-nao-tem-itens" \{\.\.\.tapar\}>/);
  assert.match(TRABALHO, /data-testid="internet-imovel" data-tipo=\{internet\?\.tipo \?\? "categoria"\} \{\.\.\.tapar\}>/);
  assert.match(TRABALHO, /<ul className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3" data-testid="trabalho-itens" \{\.\.\.tapar\}>/);
  assert.match(TRABALHO, /<div className="mt-6" data-testid="trabalho-regiao" \{\.\.\.tapar\}>/);
  assert.match(REGRAS, /<ul className="mt-4 grid gap-x-6 gap-y-4 sm:grid-cols-2" data-testid="regras-casa-lista" \{\.\.\.tapar\}>/);
  assert.equal((INCLUSO.match(/\{\.\.\.tapar\}/g) ?? []).length, 2);
  assert.equal((TRABALHO.match(/\{\.\.\.tapar\}/g) ?? []).length, 3);
  assert.equal((REGRAS.match(/\{\.\.\.tapar\}/g) ?? []).length, 1);
});

test("G4-3: o desenho dos três cartões a 390, travado inteiro; a 1280 não muda (só max-md:)", () => {
  for (const k of ["incluso", "trabalho", "regras"] as const)
    assert.ok(EA[k].split(/\s+/).every((c) => c.startsWith("max-md:")), `${k}: a 1280 não muda`);
  const T =
    "max-md:[&_h2]:mb-[8px] max-md:[&_h2]:pb-0 max-md:[&_h2]:text-[16.5px] max-md:[&_h2]:font-[800] max-md:[&_h2]:leading-[normal] max-md:[&_h2]:tracking-normal max-md:[&_h2]:text-[#17323f]";
  const S =
    "max-md:[&_h3]:pb-0 max-md:[&_h3]:text-[14px] max-md:[&_h3]:font-[800] max-md:[&_h3]:leading-[normal] max-md:[&_h3]:tracking-normal max-md:[&_h3]:text-[#0a5c63]";
  const INC = (sel: string) =>
    `max-md:[&_${sel}]:mt-0 max-md:[&_${sel}]:grid-cols-1 max-md:[&_${sel}]:gap-0 max-md:[&_${sel}>li]:gap-[11px] max-md:[&_${sel}>li]:border-b max-md:[&_${sel}>li]:border-[#eef3f4] max-md:[&_${sel}>li]:py-[8px] max-md:[&_${sel}>li]:text-[14px] max-md:[&_${sel}>li]:font-[600] max-md:[&_${sel}>li]:text-[#17323f]`;
  assert.equal(
    EA.incluso,
    `${T} ${S} max-md:[&_[data-testid=comodidades]>div]:mt-[12px] max-md:[&_[data-testid=comodidades]>div]:gap-0 ${INC("[data-testid=comodidades-principais]")} max-md:[&_[data-testid=comodidades-principais]]:mt-[4px] max-md:[&_[data-testid=comodidades-nao-tem]]:rounded-none max-md:[&_[data-testid=comodidades-nao-tem]]:bg-transparent max-md:[&_[data-testid=comodidades-nao-tem]]:p-0 max-md:[&_[data-testid=comodidades-nao-tem]>h3]:mt-[12px] max-md:[&_[data-testid=comodidades-nao-tem-itens]]:mt-[4px] max-md:[&_[data-testid=comodidades-nao-tem-itens]]:text-[14px] max-md:[&_[data-testid=comodidades-nao-tem-itens]]:text-[#3d5563] max-md:[&_[data-testid=comodidades-nao-tem]>p]:mt-0 max-md:[&_[data-testid=comodidades-nao-tem]>p]:pt-[9px] max-md:[&_[data-testid=comodidades-nao-tem]>p]:text-[13px] max-md:[&_[data-testid=comodidades-nao-tem]>p]:leading-[normal] max-md:[&_[data-testid=comodidades-nao-tem]>p]:text-[#5d7280]`,
  );
  assert.equal(
    EA.trabalho,
    `${T} ${S} max-md:[&_[data-testid=internet-imovel]]:mt-0 max-md:[&_[data-testid=internet-imovel]]:items-center max-md:[&_[data-testid=internet-imovel]]:gap-[11px] max-md:[&_[data-testid=internet-imovel]]:rounded-none max-md:[&_[data-testid=internet-imovel]]:border-0 max-md:[&_[data-testid=internet-imovel]]:border-b max-md:[&_[data-testid=internet-imovel]]:border-[#eef3f4] max-md:[&_[data-testid=internet-imovel]]:bg-transparent max-md:[&_[data-testid=internet-imovel]]:px-0 max-md:[&_[data-testid=internet-imovel]]:py-[8px] max-md:[&_[data-testid=internet-imovel]]:text-[14px] max-md:[&_[data-testid=internet-imovel]]:font-[600] ${INC("[data-testid=trabalho-itens]")} max-md:[&_[data-testid=trabalho-regiao]]:mt-[12px]`,
  );
  assert.equal(
    EA.regras,
    `${T} max-md:[&_[data-testid=regras-casa-lista]]:mt-0 max-md:[&_[data-testid=regras-casa-lista]]:gap-0 max-md:[&_[data-testid=regras-casa-lista]_svg]:hidden max-md:[&_[data-testid=regras-casa-lista]>li]:border-b max-md:[&_[data-testid=regras-casa-lista]>li]:border-[#eef3f4] max-md:[&_[data-testid=regras-casa-lista]>li]:py-[7px] max-md:[&_[data-testid=regras-casa-lista]>li>span]:flex max-md:[&_[data-testid=regras-casa-lista]>li>span]:w-full max-md:[&_[data-testid=regras-casa-lista]>li>span]:justify-between max-md:[&_[data-testid=regras-casa-lista]>li>span]:gap-[12px] max-md:[&_[data-testid=regras-casa-lista]>li>span>span]:text-[14px] max-md:[&_[data-testid=regras-casa-lista]>li>span>span:first-child]:text-[#5d7280] max-md:[&_[data-testid=regras-casa-lista]>li>span>span:last-child]:font-[700] max-md:[&_[data-testid=regras-casa-lista]>li>span>span:last-child]:text-[#17323f]`,
  );
});

test("G4-4: as zonas do grupo 4 (cerca 3), só a 390, e a aprovação (cerca 5)", () => {
  for (const k of ["incluso", "trabalho", "regras"] as const) assert.equal(RAZOES_DA_PAGINA[k].tipo, "dados", k);
  assert.match(RAZOES_DA_PAGINA.incluso.razao, /comodidades/);
  assert.match(RAZOES_DA_PAGINA.trabalho.razao, /cadastro/);
  assert.match(RAZOES_DA_PAGINA.regras.razao, /regrasDaEstadia/);
  assert.deepEqual(
    ZONAS_DA_REFERENCIA.filter((z) => ["incluso", "trabalho", "regras"].includes(z.bloco)).map((z) => [z.bloco, z.tipo, z.trecho, !!z.linha, z.larguras]),
    [
      ["incluso", "dados", "Mobiliada e equipada", false, [390]],
      ["incluso", "dados", "Máquina de lavar e secar", false, [390]],
      ["incluso", "dados", "Cozinha equipada", false, [390]],
      ["incluso", "dados", "Ar-condicionado", false, [390]],
      ["incluso", "dados", "Churrasqueira e quintal", false, [390]],
      ["incluso", "dados", "Ver tudo o que tem", true, [390]],
      ["incluso", "dados", "Lava-louças · TV", false, [390]],
      ["trabalho", "dados", "Internet de 100 Mbps", true, [390]],
      ["trabalho", "dados", "Mesa de trabalho dedicada", true, [390]],
      ["trabalho", "dados", "Cadeira confortável", true, [390]],
      ["trabalho", "dados", "Silêncio para trabalhar", true, [390]],
      ["regras", "dados", "Duração", true, [390]],
      ["regras", "dados", "Pets", true, [390]],
      ["regras", "dados", "Crianças", true, [390]],
      ["regras", "dados", "Silêncio", true, [390]],
    ],
  );
  // Os grupos seguintes acrescentam no fim (grupo 5: bom-saber e privacidade).
  assert.deepEqual(BLOCOS_APROVADOS[390].slice(0, 10), ["faixa", "galeria", "cabeca", "sobre", "destaques", "localizacao", "caminho", "incluso", "trabalho", "regras"]);
  assert.deepEqual(BLOCOS_APROVADOS[1280], []);
});
