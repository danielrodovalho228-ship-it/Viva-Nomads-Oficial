/*
  A6 (ranking do embaraço; coordenador 03/12, ordem do Gerente 04/12) — enquanto não há caminho para contratar uma
  avaliação (o serviço não abriu no pré-lançamento), o perfil do avaliador deixa de convidar a contratar: o "Novo na Viva"
  diz só que ainda não há avaliações (texto aprovado pelo coordenador, 04/12).
  A ligação da página de credenciamento ao perfil saiu deste item por decisão do coordenador (04/12): o único perfil a que
  levaria hoje é o do avaliador piloto, sócio da Viva (o que o A5 arruma), e um perfil de exemplo seria inventar uma pessoa.
  Volta quando houver um avaliador credenciado ativo que não seja sócio.
  Roda: node --test src/lib/vistoria/a6-perfil-sem-contratar.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { TEXTO_NOVO_NA_VIVA } from "./vitrine-avaliadores.ts";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";

test("A6: o 'Novo na Viva' não convida a contratar", () => {
  assert.equal(TEXTO_NOVO_NA_VIVA, "Este avaliador ainda não tem avaliações.");
  assert.doesNotMatch(TEXTO_NOVO_NA_VIVA, /contrat/i);
});

test("A6: nenhum texto do perfil público convida a contratar", () => {
  const perfil = readFileSync(new URL("../../app/(public)/avaliadores/[numero]/page.tsx", import.meta.url), "utf8");
  // O ajudante único (E1164): nada de cópia à mão do "tira comentários".
  assert.doesNotMatch(fonteSemComentarios(perfil), /[Cc]ontrat(e|ar|ação)/);
});
