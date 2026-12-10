/*
  E1375, condição 2 do coordenador (ORDEM-DUET-2221/2224): o texto-base do atendente (fontes(), viva-prompt.ts) diz
  "Não há mensalidade nem planos." — verdade com o plano gestor desligado. Se a flag NEXT_PUBLIC_PLANO_GESTOR_PUBLICO for
  ligada sem tirar a frase, este teste FALHA: quem liga a flag tem de rever o que o atendente diz.
  Com a flag desligada, o teste exige a frase no texto real (prova de que lê o texto que o atendente recebe).
  Prova da trava: correr este ficheiro com NEXT_PUBLIC_PLANO_GESTOR_PUBLICO=1 sem mexer na frase → falha.
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { fontes } from "./viva-prompt.ts";
import { planoGestorPublico } from "../../config/plano-gestor-publico.ts";

const FRASE_SEM_PLANOS = "Não há mensalidade nem planos.";

test("E1375 — a frase 'Não há mensalidade nem planos.' do atendente anda com a flag do plano gestor", () => {
  const texto = fontes();
  if (planoGestorPublico()) {
    assert.ok(
      !texto.includes(FRASE_SEM_PLANOS),
      `a flag do plano gestor está ligada e o atendente ainda diz "${FRASE_SEM_PLANOS}" (src/lib/atendimento/viva-prompt.ts): reveja a frase antes de ligar a flag`,
    );
  } else {
    assert.ok(texto.includes(FRASE_SEM_PLANOS), "com a flag desligada, o texto-base do atendente diz que não há mensalidade nem planos");
  }
});
