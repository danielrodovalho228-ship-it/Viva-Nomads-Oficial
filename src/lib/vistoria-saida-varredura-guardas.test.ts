/*
  Varredura da "conferência de saída" fora da regra da caução (Gerente, 14/12/2026): nas respostas da Viva, nos guias,
  nas automações e no llms.txt a palavra muda para "vistoria" nesse sentido (CK-22 do Daniel, estendida a todo o texto
  que nomeie a vistoria de entrada e de saída). A conferência de documento, de identidade ou de código não muda.
  Roda: node --test src/lib/vistoria-saida-varredura-guardas.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fonteSemComentarios } from "./fonte-sem-comentarios.ts";
import { llmsFullTxt } from "./seo/llms.ts";
import { GUIAS } from "./guias/guias.ts";
import { TEMPLATES } from "./notifications/eventos-email.ts";
import { CAUCAO_REGRA_PUBLICA } from "./faixas.ts";

// Cada arquivo e quantas vezes ele diz "vistoria de saída" depois da troca.
const ARQUIVOS: Record<string, number> = {
  "src/lib/atendimento/viva-cenarios.ts": 1,
  "src/lib/atendimento/viva-prompt.ts": 1,
  "src/lib/atendimento/resumo.ts": 2,
  "src/lib/guias/guias.ts": 2,
  "src/lib/automacoes/regras.ts": 1,
  "src/lib/automacoes/corpo-automacao.ts": 1,
  "src/lib/estadia/jornada-mensagens.ts": 1,
  "src/lib/notifications/eventos-email.ts": 3,
  "src/lib/automacao/pedidos-do-evento.ts": 1,
  "src/lib/seo/llms.ts": 1,
};

test("1. Viva, guias, automações e llms: nenhuma 'conferência de saída' no código; a 'vistoria de saída' no lugar", () => {
  for (const [arq, n] of Object.entries(ARQUIVOS)) {
    const fonte = fonteSemComentarios(readFileSync(arq, "utf8"));
    assert.doesNotMatch(fonte, /[Cc]onfer[êe]ncia (de|da) sa[íi]da/, arq);
    assert.equal(fonte.split(/[Vv]istoria de saída/).length - 1, n, `${arq}: ${n}x "vistoria de saída"`);
  }
});

test("2. o que sai: llms.txt, os guias e os e-mails da saída dizem 'vistoria'", () => {
  assert.match(llmsFullTxt("https://exemplo.test"), /volta no fim, depois da vistoria de saída\./);
  // A frase da regra da caução (CAUCAO_REGRA_PUBLICA, que o guia da Caução cita) é do #4734; aqui sai antes da conta.
  const guias = JSON.stringify(GUIAS).split(CAUCAO_REGRA_PUBLICA).join("");
  assert.doesNotMatch(guias, /conferência de saída/);
  assert.equal(guias.split("vistoria de saída").length - 1, 2);
  assert.match(TEMPLATES.saida_lembrete.body("Lara"), /Combine a vistoria de saída pela plataforma\./);
  assert.equal(TEMPLATES.saida_lembrete.cta, "Ver vistoria de saída");
  assert.match(TEMPLATES.jornada_semana_saida.body("Lara"), /Combine a vistoria de saída pela plataforma\./);
});
