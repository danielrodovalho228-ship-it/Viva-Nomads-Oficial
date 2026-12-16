/*
  Pista 3, mordida do #4703 (check-in, tela 3), 13/12/2026. Os casos que faltavam:
   - um item antigo com espaços repetidos no nome do cômodo ("Quarto  2": o servidor só faz trim) conta no cômodo certo;
   - na captura do DONO, os itens do outro lado são do "Morador";
   - a página do roteiro só abre quando a abertura abre (a mesma porta) e a captura usa o cômodo pedido na URL.
  Roda: node --test src/lib/estadia/e4703-roteiro-pista3.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { capturaDoComodo, roteiroDaConferencia } from "./roteiro-conferencia.ts";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";

const RAIZ = new URL("../../../", import.meta.url).pathname;
const ler = (p: string) => fonteSemComentarios(readFileSync(join(RAIZ, p), "utf8"));
const ID = "8b1f0c2e-1d2a-4c3b-9e8f-0a1b2c3d4e5f";
const quarto = (nome: string) => ({ nome, camas: [], solteirosJuntam: null, arCondicionado: null });
const FICHA = { versao: 1, quartos: [quarto("Suíte"), quarto("Quarto 2")], enxoval: null, cozinhaEquipada: null, utensilios: null };
const BASE = { contratoId: ID, tipo: "entrada" as const, ficha: FICHA, banheiros: 1 };

test("P3-R2: 'Quarto  2' (espaços repetidos, item antigo) conta no Quarto 2 e não cria cômodo novo", () => {
  const r = roteiroDaConferencia({ ...BASE, papel: "inquilino", itens: [{ parte: "inquilino", comodo: "Quarto  2", fotoUrl: null }] });
  assert.equal(r.comodos.filter((c) => /quarto\s+2/i.test(c.nome)).length, 1);
  const q2 = r.comodos.find((c) => c.nome === "Quarto 2")!;
  assert.equal(q2.meus, 1);
  assert.equal(q2.feito, true);
});

test("P3-R14: na captura do dono, os itens do outro lado são do Morador", () => {
  const itens = [
    { id: "a", parte: "inquilino" as const, comodo: "Sala", descricao: "sofá", fotoUrl: null, estado: "ok", criadoEm: "2026-12-12T10:00:00Z" },
    { id: "b", parte: "proprietario" as const, comodo: "Sala", descricao: "mesa", fotoUrl: null, estado: "ok", criadoEm: "2026-12-12T11:00:00Z" },
  ];
  const c = capturaDoComodo({ ...BASE, papel: "proprietario", itens }, "Sala")!;
  assert.deepEqual(c.itens.map((i) => i.quem), ["Morador", "Você"]);
});

test("P3-P3/P4: a página do roteiro abre só com a abertura e usa o cômodo pedido", () => {
  const f = ler("src/app/(dashboard)/dashboard/estadia/[contratoId]/conferencia/[tipo]/roteiro/page.tsx");
  assert.match(f, /if \(!abertura\) notFound\(\);/);
  assert.match(f, /capturaDoComodo\(\{ \.\.\.base, itens \}, typeof comodo === "string" \? comodo : null\)/);
});

// Defeito da prova do Gerente (15/12, VN-CT-72174EE5; ordem da ronda das 17:05): o "Próximo" do cômodo só muda o
// ?comodo= e o React mantinha o mesmo FormItemComodo, com o estado do cômodo anterior — o "Item guardado." já estava à
// vista no cômodo seguinte, ao lado de "Nenhum item registrado neste cômodo ainda.". A chave por cômodo recomeça o
// formulário em cada cômodo (a t2489 prova-o no laboratório, cômodo a cômodo, a 390 e a 1280).
test("tela 3: o formulário do cômodo recomeça em cada cômodo (key pelo nome do cômodo e pelo tipo)", () => {
  const pagina = ler("src/app/(dashboard)/dashboard/estadia/[contratoId]/conferencia/[tipo]/roteiro/page.tsx");
  assert.match(pagina, /<FormItemComodo\s+key=\{`\$\{tipo\}:\$\{captura\.nome\}`\}/);
});
