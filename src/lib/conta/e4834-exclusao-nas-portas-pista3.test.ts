/*
  Pista 3 (mordida do #4834, A24): a A24 prende o texto fechado, mas nas portas só pedia que o nome aparecesse. Ficavam
  soltos: a seção 8 sem o link "Excluir conta" (para /excluir-conta), a página de exclusão com a constante fora do
  parágrafo que a mostra, e a Ajuda com a lista escrita à mão (igual hoje, mas parada se a constante mudar).
  Roda: node --test --experimental-strip-types src/lib/conta/e4834-exclusao-nas-portas-pista3.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";

const RAIZ = join(import.meta.dirname, "../../..");
const ler = (p: string) => fonteSemComentarios(readFileSync(join(RAIZ, p), "utf8")).replace(/\s+/g, " ");

test("P3-1: a seção 8 diz a frase e logo a seguir leva à página Excluir conta", () => {
  const p = ler("src/app/(public)/privacidade/page.tsx");
  const s8 = p.slice(p.indexOf('title="8. '), p.indexOf('title="9. '));
  assert.ok(
    s8.includes('{TEXTO_EXCLUSAO_CONTA} Para excluir, use a página{" "} <Link href="/excluir-conta" className="font-medium text-forest underline"> Excluir conta </Link> .'),
    "a seção 8 perdeu a frase ou o link para /excluir-conta",
  );
});

test("P3-2: a explicação de exclusão mostra a frase no seu parágrafo, logo abaixo do título", () => {
  // Ajuste do #4835 (A22): a explicação passou para <ExplicacaoApagarConta>, a mesma de /excluir-conta e de
  // /privacidade/apagar-conta; o título é o de cada página.
  const g = ler("src/components/account/explicacao-apagar-conta.tsx");
  assert.ok(
    g.includes('>{titulo}</h1> <p data-testid="apagar-conta-texto-a24">{TEXTO_EXCLUSAO_CONTA}</p>'),
    "a explicação de exclusão não mostra a frase onde devia",
  );
});

test("P3-3: a Ajuda tira a lista da constante, nunca à mão", () => {
  const f = ler("src/lib/atendimento/faq.ts");
  assert.ok(f.includes("O que a lei nos obriga a guardar (${listaGuardadoPorLei()}) fica guardado"), "a Ajuda não interpola a lista");
  assert.doesNotMatch(f, /registros de pagamento e o CPF ou CNPJ ligados a eles/, "a lista escrita à mão na Ajuda");
});
