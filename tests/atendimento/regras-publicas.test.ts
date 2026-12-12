/*
  Ordem e8838fa3 (D2, D10): o assistente e a Central de Ajuda dizem o MESMO que as páginas
  públicas. Fonte das respostas esperadas: CAUCAO_FRASE (/precos e /como-funciona) e
  "30 a 180 dias". Sem blocos, sem percentual por bloco.
*/
import test from "node:test";
import assert from "node:assert/strict";
import { SYSTEM_VIVA } from "../../src/lib/atendimento/viva-prompt.ts";
import { FAQ } from "../../src/lib/atendimento/faq.ts";
import { CAUCAO_FRASE } from "../../src/lib/faixas.ts";
import { REGRA_CAUCAO } from "../../src/lib/caucao-regra.ts";

const RESPOSTA = (id: string) => FAQ.find((f) => f.id === id)?.resposta ?? "";
const REGRA_ANTIGA = /50\s?%|cada bloco|blocos? de até|90 dias|3 aluguéis/i;

test("caução: a Ajuda diz a regra pública pela constante (ORDEM-DUET-1826) e o prompt repete a frase oficial", () => {
  // ORDEM-DUET-1826 (asserções alteradas, declaradas — a Pista 3 julga): a resposta da caução é o texto do coordenador,
  // "A caução é de {REGRA_CAUCAO}, paga direto ao proprietário, à vista, no início de cada bloco do contrato.". O "50%"
  // e o "cada bloco" chegam pela constante e pelo momento do pagamento; o tamanho do bloco e os "3 aluguéis" continuam fora.
  // ASSERÇÃO ALTERADA (ORDEM-DUET-2139): antes "em partes"; a caução lê-se à vista, no início de cada bloco.
  // Asserção alterada (decisão do Daniel de 11/12/2026, varredura pública de 12/12): antes "paga direto ao proprietário"; a caução é paga DENTRO da Viva, que a guarda
  // durante toda a estadia e a devolve depois da conferência de saída, com desconto só do que essa conferência provar.
  assert.equal(RESPOSTA("caucao"), `A caução é de ${REGRA_CAUCAO}, paga dentro da Viva, à vista, no início de cada bloco do contrato. A Viva guarda a caução durante toda a estadia e a devolve no fim, depois da conferência de saída, com desconto só do que essa conferência provar.`);
  assert.doesNotMatch(RESPOSTA("caucao"), /blocos? de até|90 dias|3 aluguéis/i);
  assert.ok(SYSTEM_VIVA.includes(CAUCAO_FRASE));
});

test("prazo: 30 a 180 dias, sem blocos, na Ajuda e no prompt", () => {
  assert.match(RESPOSTA("prazo"), /30 a 180 dias/);
  assert.doesNotMatch(RESPOSTA("prazo"), REGRA_ANTIGA);
  assert.doesNotMatch(RESPOSTA("renovar"), /\bbloco/i);
  assert.match(SYSTEM_VIVA, /30 a 180 dias/);
  const regras = SYSTEM_VIVA.slice(SYSTEM_VIVA.indexOf("## Regras do contrato"), SYSTEM_VIVA.indexOf("## Parcerias"));
  assert.doesNotMatch(regras, /50\s?%|3 aluguéis|em blocos de até/i);
});

test("quem paga a taxa e quando o contato do dono aparece", () => {
  assert.match(SYSTEM_VIVA, /cobrada só do proprietário/);
  assert.match(SYSTEM_VIVA, /Quem vem morar não paga taxa da plataforma/);
  assert.match(SYSTEM_VIVA, /Contato direto \(telefone, e-mail, redes\) nunca é trocado/);
});

test("Ajuda: uma pergunta só sobre virar parceiro, coerente com /parceiros e /empresas", () => {
  const parceiro = FAQ.filter((f) => /parceir/i.test(f.pergunta) && /virar/i.test(f.pergunta));
  assert.equal(parceiro.length, 1);
  assert.equal(parceiro[0].pergunta, "Como posso virar parceiro da Viva?");
  assert.match(parceiro[0].resposta, /quer moradia para funcionários: \/empresas/);
  // Asserção alterada (E1368, decisão do Daniel 09/12; Gerente 09/12): antes "quer ser parceira … /parceiros" (serviços);
  // agora a parceria aberta é a do avaliador, em /parceiros/avaliadores.
  assert.match(parceiro[0].resposta, /parceria aberta é a de avaliador credenciado[^.]*\/parceiros\/avaliadores/);
  assert.doesNotMatch(parceiro[0].resposta, /apartamentos?|comiss[ãa]o|corretagem|intermedia[çc][ãa]o|aluguel|temporada|art\. 48/i);
});
