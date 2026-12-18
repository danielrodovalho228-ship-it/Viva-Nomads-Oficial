/*
  Página nova do anúncio, grupo 3 da fidelidade a 390 (início): «Ver o caminho para morar» pela medida por bloco.
   • os passos aparecem abertos, como no mockup, e continuam a vir de PASSOS_MORADOR (E530: a mesma fonte do Como
     funciona), com o link do passo a passo; a página de hoje fica com o <details> fechado (aberto é opcional);
   • a 390 o resumo é o título .sec e os passos são o .txt; a partir de md, o desenho de antes;
   • os passos e o link tapam-se como regra (a referência mostra outros passos).
  «O que tem por perto» e «Disponibilidade» ficam nas Dúvidas do PR (pedem decisões de produto).
  Roda: node --test src/lib/anuncio/pagina-nova-grupo3.test.ts
*/
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";
import { EA } from "./anuncio-novo-estilo.ts";
import { BLOCOS_APROVADOS, RAZOES_DA_PAGINA, ZONAS_DA_REFERENCIA } from "./blocos-do-anuncio.ts";

const ler = (f: string) => fonteSemComentarios(readFileSync(new URL(f, import.meta.url), "utf8"));
const PAGINA = ler("../../components/anuncio-novo/anuncio-novo.tsx");
const CAMINHO = ler("../../components/property/caminho-reserva.tsx");
const ANTIGA = ler("../../app/(public)/imoveis/[id]/property-detail.tsx");

test("G3-1: a página nova abre os passos e tapa-os como regra; a de hoje continua fechada", () => {
  assert.match(
    PAGINA,
    /<section className=\{EA\.cartao\} id="caminho" data-bloco="caminho">\s*<div className=\{EA\.caminho\}>\s*<CaminhoReserva aberto zona=\{RAZOES_DA_PAGINA\.caminho\} \/>\s*<\/div>/,
  );
  assert.match(ANTIGA, /<CaminhoReserva \/>/);
  assert.match(CAMINHO, /export function CaminhoReserva\(\{ aberto = false, zona \}: \{ aberto\?: boolean; zona\?: \{ tipo: string; razao: string \} \} = \{\}\)/);
  assert.match(CAMINHO, /<details open=\{aberto\} className="mb-3 rounded-xl border border-line bg-white px-4 text-sm" data-testid="caminho-reserva">/);
});

test("G3-2: só os passos e o link se tapam (o resumo, o título, mede-se); sem zona, nada de data-fidelidade", () => {
  assert.match(CAMINHO, /<ol className="mb-2 list-inside list-decimal space-y-1 text-ink" data-testid="caminho-reserva-passos" \{\.\.\.tapar\}>/);
  assert.match(CAMINHO, /className="mb-3 inline-block font-medium text-forest underline" \{\.\.\.tapar\}/);
  assert.match(CAMINHO, /const tapar = zona \? \{ "data-fidelidade": "tapar", "data-fidelidade-tipo": zona\.tipo, "data-fidelidade-razao": zona\.razao \} : \{\};/);
  assert.doesNotMatch(CAMINHO, /<summary[^>]*\{\.\.\.tapar\}/);
});

test("G3-3: a 390 o resumo é o .sec e os passos o .txt (só max-md:, a 1280 não muda)", () => {
  const c = EA.caminho.split(/\s+/);
  assert.ok(c.every((k) => k.startsWith("max-md:")), "a 1280 não muda");
  // Inteiro (mordida 7844299011, K18 a K24): a cor, a entrelinha do título e o espaço entre passos não entram na medida,
  // porque os passos estão tapados; só esta trava os guarda.
  assert.equal(
    EA.caminho,
    "max-md:[&_[data-testid=caminho-reserva]]:mb-0 max-md:[&_[data-testid=caminho-reserva]]:rounded-none max-md:[&_[data-testid=caminho-reserva]]:border-0 max-md:[&_[data-testid=caminho-reserva]]:bg-transparent max-md:[&_[data-testid=caminho-reserva]]:px-0 max-md:[&_[data-testid=caminho-reserva]]:text-[14px] max-md:[&_summary]:list-none max-md:[&_summary::-webkit-details-marker]:hidden max-md:[&_summary]:mb-[8px] max-md:[&_summary]:min-h-0 max-md:[&_summary]:py-0 max-md:[&_summary]:text-[16.5px] max-md:[&_summary]:font-[800] max-md:[&_summary]:leading-[normal] max-md:[&_summary]:text-[#17323f] max-md:[&_summary]:no-underline max-md:[&_ol]:space-y-[6px] max-md:[&_li]:text-[14px] max-md:[&_li]:leading-[1.55] max-md:[&_li]:text-[#3d5563] max-md:[&_li]:marker:font-[700]",
  );
});

test("G3-4: as zonas do caminho (cerca 3) e a aprovação (cerca 5)", () => {
  assert.equal(RAZOES_DA_PAGINA.caminho.tipo, "regra");
  assert.match(RAZOES_DA_PAGINA.caminho.razao, /PASSOS_MORADOR/);
  assert.deepEqual(
    // Só a 390 (como no grupo 2, mordida 7843146903): a referência da 1280 fica como estava.
    ZONAS_DA_REFERENCIA.filter((z) => z.bloco === "caminho").map((z) => [z.tipo, z.trecho, z.larguras]),
    [["regra", "Envie o pedido", [390]], ["regra", "combinam os detalhes", [390]], ["regra", "Assinem o contrato", [390]], ["regra", "Receba as chaves", [390]]],
  );
  assert.ok(BLOCOS_APROVADOS[390].includes("caminho"));
  for (const id of ["perto", "disponibilidade"]) assert.ok(!BLOCOS_APROVADOS[390].includes(id), `${id} fica por aprovar (Dúvidas)`);
});
