/*
  Página nova do anúncio, grupo 2 da fidelidade a 390: os três cartões depois da cabeça — «Sobre o imóvel», «Destaques» e
  «Localização» — pela medida por bloco (decisão do coordenador de 18/12). A 1280 fica como estava (só md:).
   • o cartão do celular é o .card do mockup (branco, 18 px de canto, 15 px de margem interna, sombra leve, 12 px entre
     cartões, linha normal); o texto e a nota do celular são o .txt e o .no; a partir de md, os valores de antes;
   • Destaques ganha o título do mockup; as linhas são os destaques do cadastro (destaquesDoImovel), tapadas como dados;
   • Localização mostra o MapaZona aprovado (E1454: nenhuma coordenada entra no desenho), só no celular; o lugar é dado.
  Roda: node --test src/lib/anuncio/pagina-nova-grupo2.test.ts
*/
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";
import { EA } from "./anuncio-novo-estilo.ts";
import { BLOCOS_APROVADOS, RAZOES_DA_PAGINA, ZONAS_DA_REFERENCIA } from "./blocos-do-anuncio.ts";

const PAGINA = fonteSemComentarios(readFileSync(new URL("../../components/anuncio-novo/anuncio-novo.tsx", import.meta.url), "utf8"));
const classes = (s: string) => s.split(/\s+/).filter(Boolean);

test("G2-1: o cartão do celular é o .card do mockup, e a partir de md os valores de antes", () => {
  const c = classes(EA.cartao);
  for (const k of ["mb-[12px]", "rounded-[18px]", "bg-white", "p-[15px]", "leading-[normal]", "shadow-[0_2px_8px_rgba(23,50,63,.05)]", "border", "border-[#e0e9ec]"])
    assert.ok(c.includes(k), `celular: ${k}`);
  for (const k of ["md:mb-[16px]", "md:rounded-[14px]", "md:p-[18px]", "md:leading-[inherit]", "md:shadow-none"]) assert.ok(c.includes(k), `md: ${k}`);
});

test("G2-2: o texto e a nota do celular são o .txt e o .no do mockup; a partir de md, os de antes", () => {
  assert.equal(EA.texto, "text-[14px] leading-[1.55] text-[#3d5563] md:text-[14.5px] md:text-[#33545a]");
  assert.equal(EA.textoSeguinte, "mt-[6px] text-[14px] leading-[1.55] text-[#3d5563] md:text-[14.5px] md:text-[#33545a]");
  assert.equal(EA.nota, "pt-[9px] text-[13px] leading-[normal] text-[#5d7280] md:mt-[6px] md:pt-0 md:text-[12.5px] md:leading-[1.5]");
});

test("G2-2b: o título do cartão a 390 é o .sec (linha normal, sem o respiro nem o aperto da base dos h2); a 1280, a base", () => {
  assert.equal(EA.secao, "mb-[8px] text-[16.5px] font-[800] max-md:pb-0 max-md:leading-[normal] max-md:tracking-normal");
});

test("G2-3: Destaques tem o título do mockup e as linhas do cadastro tapadas como dados (só o celular muda o desenho)", () => {
  assert.match(
    PAGINA,
    /<section className=\{EA\.cartao\} id="destaques" data-bloco="destaques">\s*<h2 className=\{EA\.secao\}>Destaques<\/h2>\s*<div className=\{EA\.destaquesLista\} data-fidelidade="tapar" data-fidelidade-tipo=\{RAZOES_DA_PAGINA\.destaques\.tipo\} data-fidelidade-razao=\{RAZOES_DA_PAGINA\.destaques\.razao\}>\s*<DestaquesImovel property=\{property\} \/>/,
  );
  assert.ok(classes(EA.destaquesLista).every((k) => k.startsWith("max-md:")), "a 1280 não muda");
  assert.ok(EA.destaquesLista.includes("max-md:[&_[data-testid=destaques-imovel]>li]:border-b"));
  assert.ok(EA.destaquesLista.includes("max-md:[&_[data-testid=destaques-imovel]>li]:py-[8px]"));
});

test("G2-4: Localização: o lugar é dado; o MapaZona só no celular; o aviso A21 fica", () => {
  assert.match(
    PAGINA,
    /<p className=\{EA\.texto\} data-fidelidade="tapar" data-fidelidade-tipo=\{RAZOES_DA_PAGINA\.local\.tipo\} data-fidelidade-razao=\{RAZOES_DA_PAGINA\.local\.razao\}>\s*\{local\}\s*<\/p>\s*<div className=\{EA\.mapa\}>\s*<MapaZona bairro=\{property\.neighborhood\} \/>\s*<\/div>\s*<p className=\{EA\.nota\}>\{TEXTO_ENDERECO_EXATO\}<\/p>/,
  );
  assert.ok(classes(EA.mapa).includes("md:hidden"), "a 1280 fica sem mapa, como antes");
  for (const k of ["[&_[data-testid=mapa-zona]]:mt-[8px]", "[&_[data-testid=mapa-zona]_svg]:inline", "[&_[data-testid=mapa-zona]_svg]:align-baseline", "[&_[data-testid=mapa-zona-legenda]]:mt-[6px]", "[&_[data-testid=mapa-zona-legenda]]:pt-[9px]", "[&_[data-testid=mapa-zona-legenda]]:text-[13px]"])
    assert.ok(classes(EA.mapa).includes(k), k);
});

test("G2-5: as zonas do grupo 2 (cerca 3) e a aprovação (cerca 5)", () => {
  // As quatro zonas do grupo 2 valem só a 390: a referência da 1280 fica como estava (mordida 7843146903, H20).
  assert.deepEqual(
    ZONAS_DA_REFERENCIA.filter((z) => z.bloco === "destaques").map((z) => [z.tipo, z.trecho, z.larguras]),
    [["dados", "Quintal amplo", [390]], ["dados", "Vaga de garagem", [390]], ["dados", "Ar-condicionado", [390]]],
  );
  assert.deepEqual(
    ZONAS_DA_REFERENCIA.filter((z) => z.bloco === "localizacao").map((z) => [z.tipo, z.trecho, z.larguras]),
    [["dados", "Tibery, Uberlândia (MG)", [390]]],
  );
  assert.equal(RAZOES_DA_PAGINA.destaques.tipo, "dados");
  assert.equal(RAZOES_DA_PAGINA.local.tipo, "dados");
  for (const id of ["sobre", "destaques", "localizacao"]) assert.ok(BLOCOS_APROVADOS[390].includes(id), id);
});
