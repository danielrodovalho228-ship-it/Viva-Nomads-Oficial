/*
  A21 (texto fechado pelo coordenador, 16/12; entra na revisão legal da Dra. Beatriz): uma constante única diz quando
  aparece o endereço exato, igual ao comportamento real do código:
  - o contrato assinado pelas duas partes (dashboard/estadia: endereço exato só com as duas assinaturas);
  - a visita presencial confirmada: só ao morador dessa visita, da confirmação até FOLGA_ENDERECO_MS depois do horário
    (mostraEnderecoDaVisita).
  O aceite da candidatura, só, não liberta nada. As horas saem de FOLGA_ENDERECO_MS, interpoladas, nunca à mão: se a
  janela mudar no código, o texto muda com ela. As três páginas (proprietários, anúncio, Segurança) leem a constante.
  Roda: node --test --experimental-strip-types src/lib/visitas/a21-endereco-exato-texto.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";
import { FOLGA_ENDERECO_MS, HORAS_FOLGA_ENDERECO, TEXTO_ENDERECO_EXATO, mostraEnderecoDaVisita } from "./endereco-visita.ts";

const RAIZ = join(import.meta.dirname, "../../..");
const ler = (p: string) => fonteSemComentarios(readFileSync(join(RAIZ, p), "utf8"));

test("A21-1: o texto fechado, com as horas da janela do código", () => {
  assert.equal(
    TEXTO_ENDERECO_EXATO,
    "O endereço exato só aparece depois que o contrato é assinado pelas duas partes. Com uma visita presencial confirmada, o morador dessa visita vê o endereço desde a confirmação até 3 horas depois do horário marcado.",
  );
  // As horas da frase são as da regra: a frase diz N horas e a regra mostra o endereço até N h depois, não mais.
  assert.equal(HORAS_FOLGA_ENDERECO, FOLGA_ENDERECO_MS / 3_600_000);
  assert.ok(TEXTO_ENDERECO_EXATO.includes(` até ${HORAS_FOLGA_ENDERECO} ${HORAS_FOLGA_ENDERECO === 1 ? "hora" : "horas"} depois do horário marcado.`));
  const horario = "2026-12-20T15:00:00.000Z";
  const v = { modalidade: "presencial", status: "confirmado", horarioConfirmado: horario };
  const fim = Date.parse(horario) + HORAS_FOLGA_ENDERECO * 3_600_000;
  assert.equal(mostraEnderecoDaVisita(v, new Date(fim)), true);
  assert.equal(mostraEnderecoDaVisita(v, new Date(fim + 1)), false);
  // Nunca à mão: as horas vêm de FOLGA_ENDERECO_MS e a frase interpola-as (um "3" escrito na frase ou nas horas passaria
  // hoje, mas não seguiria a janela se ela mudasse).
  const fonte = ler("src/lib/visitas/endereco-visita.ts");
  assert.match(fonte, /export const HORAS_FOLGA_ENDERECO = FOLGA_ENDERECO_MS \/ 3_600_000;/);
  const frase = fonte.slice(fonte.indexOf("export const TEXTO_ENDERECO_EXATO"), fonte.indexOf("\n", fonte.indexOf("export const TEXTO_ENDERECO_EXATO")));
  assert.match(frase, /até \$\{HORAS_FOLGA_ENDERECO\} \$\{/);
  assert.doesNotMatch(frase, /\d+\s*(?:\$\{[^}]*\}\s*)?horas?\b/);
  // O aceite não liberta nada: a frase não fala de candidatura nem de aceite.
  assert.doesNotMatch(TEXTO_ENDERECO_EXATO, /candidatura|aceit/i);
});

// As três páginas: proprietários (cartão Endereço protegido), anúncio (mapa em tela cheia e cartão de preço) e Segurança.
const PAGINAS = [
  "src/components/institucional/cartoes-valor-proprietarios.tsx",
  "src/components/property/location-nearby.tsx",
  "src/components/property/price-card.tsx",
  "src/app/(public)/seguranca/page.tsx",
];

test("A21-2: as três páginas mostram a constante, e nenhuma escreve a regra à mão", () => {
  for (const p of PAGINAS) {
    const s = ler(p);
    assert.match(s, /\bTEXTO_ENDERECO_EXATO\b/, `${p} não lê a constante`);
    assert.match(s, /from "@\/lib\/visitas\/endereco-visita"/, `${p} não importa a constante`);
    for (const velho of [/liberad[oa] após o aceite/i, /aceita a candidatura ou confirma/i, /só aparece após o aceite/i, /\b\d+ horas depois do horário/i]) {
      assert.doesNotMatch(s, velho, `${p}: ${velho}`);
    }
  }
});
// O cartão de /para-proprietarios renderizado com a constante: h17-proprietarios.render.test.ts (H4).
