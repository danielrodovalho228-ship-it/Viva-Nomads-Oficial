/*
  Dúvida 10 do #4587, decidida pelo Gerente (14/12, opção (a)): no Passo do endereço, o protótipo e a spec de fidelidade
  (t2300) passam para o porquê do E1436 (o mesmo cabeçalho do assistente real), e a ajuda provisória sai: nem a
  AJUDA_ENDERECO do E1432 no protótipo, nem a frase provisória `endereco-exato-protegido` no topo do bloco do real (o
  aviso do E1432, "Seu endereço exato fica protegido…", já diz a regra).
  Roda: node --test src/lib/cadastro-v2/e4587-duvida10-endereco.test.ts
*/
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { AJUDA } from "../prototipos/cadastro/textos.ts";
import { ETAPAS_E1436 } from "../anuncio/cadastro-e1436.ts";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";

const ler = (p: string) => fonteSemComentarios(readFileSync(new URL(`../../${p}`, import.meta.url), "utf8"));
const PORQUE_ENDERECO = ETAPAS_E1436.find((e) => e.id === "endereco")!.porque;

test("D10-1: a ajuda do Passo 3 do protótipo é o porquê do E1436 (a mesma do cabeçalho real)", () => {
  assert.equal(AJUDA[3], PORQUE_ENDERECO);
  assert.equal(AJUDA[3], "Conferimos a cidade logo no começo, para você não perder tempo se a Viva ainda não chegou lá.");
});

test("D10-2: a frase provisória saiu do topo do bloco do endereço no assistente real", () => {
  const novo = ler("app/(dashboard)/dashboard/imoveis/novo/page.tsx");
  assert.doesNotMatch(novo, /endereco-exato-protegido/);
  assert.match(novo, /\{step === ETAPA\.endereco && \(\s*<div data-testid="v2-conteudo">\s*<EtapaOndeFica/);
});

test("D10-3: a ajuda do E1432 (AJUDA_ENDERECO) não existe mais", () => {
  assert.doesNotMatch(ler("lib/cadastro-v2/moldura.ts"), /AJUDA_ENDERECO/);
  assert.doesNotMatch(ler("lib/prototipos/cadastro/textos.ts"), /AJUDA_ENDERECO|Digite o CEP ou o começo do endereço/);
});
