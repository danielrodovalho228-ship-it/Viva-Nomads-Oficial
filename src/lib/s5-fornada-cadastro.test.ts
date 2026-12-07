/*
  Superfície 5 (Para proprietários e o cadastro), fornada de classe C do Code 1 (pacote de 07/12, decisões do Gerente).
  C4: a frase de "sem rede" do passo Onde fica vive numa constante só (TEXTO_CEP_SEM_REDE), que a busca por endereço,
      o resultado do CEP e mensagemCep usam; nenhum dos dois ficheiros do passo guarda cópia.
  C5: sem travessão no texto de interface do cadastro (Unslop): CEP não encontrado, prévia do preço e nota do título.
  C6: o "Fechar" do painel de qualificação tem alvo de 44 px (alvo-toque, o padrão do cadastro).
  Roda: node --test src/lib/s5-fornada-cadastro.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fonteSemComentarios } from "./fonte-sem-comentarios.ts";
import * as cep from "./cep/buscar.ts";

const ler = (p: string) => fonteSemComentarios(readFileSync(new URL(`../${p}`, import.meta.url), "utf8"));
const NOVO = "app/(dashboard)/dashboard/imoveis/novo";
const busca = ler(`${NOVO}/busca-endereco.tsx`);
const ondeFica = ler(`${NOVO}/etapa-onde-fica.tsx`);
const preco = ler(`${NOVO}/etapa-preco.tsx`);
const titulo = ler(`${NOVO}/etapa-titulo.tsx`);
const painel = ler(`${NOVO}/painel-qualificacao.tsx`);

const SEM_REDE = "Não conseguimos buscar agora. Preencha o endereço abaixo.";

test("C4 (a): a frase de sem rede é uma constante, sem travessão, e mensagemCep devolve-a", () => {
  const c = (cep as Record<string, unknown>).TEXTO_CEP_SEM_REDE;
  assert.equal(c, SEM_REDE);
  assert.equal(cep.mensagemCep({ tipo: "sem_rede" }), SEM_REDE);
});

test("C4 (b): os dois ficheiros do passo Onde fica usam a constante e não guardam cópia", () => {
  for (const [nome, f] of [["busca-endereco", busca], ["etapa-onde-fica", ondeFica]] as const) {
    assert.match(f, /TEXTO_CEP_SEM_REDE/, `${nome} usa a constante`);
    assert.doesNotMatch(f, /Não conseguimos buscar agora/, `${nome} sem cópia da frase`);
  }
  // ORDEM-DUET-2169 (Pista 3): o import sozinho satisfazia a trava — o ramo "sem rede" da tela é que mostra a constante.
  assert.match(busca, /\{semRede \? TEXTO_CEP_SEM_REDE : "Nada encontrado\./, "busca-endereco: o ramo sem rede mostra a constante");
  assert.match(ondeFica, /\{opcoes\.semRede \? TEXTO_CEP_SEM_REDE : "Nada encontrado\./, "etapa-onde-fica: o ramo sem rede mostra a constante");
});

test("C5 (a): CEP não encontrado sem travessão, com o link de buscar na mesma frase", () => {
  assert.doesNotMatch(ondeFica, /Não encontramos esse CEP —/);
  assert.match(ondeFica, /<>Não encontramos esse CEP\. Tente \{linkBuscar\}\.<\/>/);
});

test("C5 (b): a prévia do preço e a nota do título sem travessão", () => {
  assert.doesNotMatch(preco, /Prévia — o morador/);
  assert.match(preco, />Prévia do que o morador vê no anúncio</);
  assert.doesNotMatch(titulo, /se você usar — e/);
  assert.match(titulo, />Só entra no anúncio se você usar\. Dá para editar depois\.</);
});

test("C6: o Fechar do painel de qualificação tem alvo de 44 px", () => {
  const botao = painel.slice(painel.lastIndexOf("<button", painel.indexOf('data-testid="painel-qualificacao-fechar"')), painel.indexOf('data-testid="painel-qualificacao-fechar"'));
  assert.match(botao, /className="alvo-toque /);
});
