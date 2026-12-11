/*
  ORDEM-DUET-2390 (Pista 3): o detector de português de Portugal e de vocabulário fora da casa nos textos do site.
  Testa a parte pura: que formas acusa, com que fronteira de palavra, e que textos do código-fonte conta como texto de tela.
  Roda: node --test src/lib/vocabulario/pt-br-da-casa.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { formasNoTexto, textosDaFonte } from "./pt-br-da-casa.ts";

const so = (t: string) => formasNoTexto(t).map((a) => a.forma);

test("acusa as formas de Portugal pedidas na ordem, com o que se usa no Brasil", () => {
  assert.deepEqual(so("Fale com o nosso contacto"), ["contacto"]);
  assert.deepEqual(so("o registo do contrato"), ["registo"]);
  assert.deepEqual(so("No ecrã inicial"), ["ecrã"]);
  assert.deepEqual(so("A equipa da Viva"), ["equipa"]);
  assert.deepEqual(so("de facto"), ["facto"]);
  assert.deepEqual(so("O teu imóvel e a tua conta"), ["teu", "tua"]);
  const [a] = formasNoTexto("A Equipa responde");
  assert.equal(a.forma, "equipa");
  assert.equal(a.trecho, "Equipa");
  assert.match(a.troca, /equipe/);
});

test("acusa as variantes do mesmo espírito", () => {
  assert.deepEqual(
    so("contactos, contactar, registos, registar, registados, ecrãs, equipas, factos, teus, tuas"),
    ["contactos", "contactar", "registos", "registar", "registados", "ecrãs", "equipas", "factos", "teus", "tuas"],
  );
  assert.deepEqual(
    so("telemóvel, utilizador, ficheiro, connosco, partilhar, palavra-passe, descarregar, planear, aceder, senhorio"),
    ["telemóvel", "utilizador", "ficheiro", "connosco", "partilhar", "palavra-passe", "descarregar", "planear", "aceder", "senhorio"],
  );
  assert.deepEqual(so("casa de banho e pequeno-almoço; actual, acção, óptimo, objectivo"), [
    "casa de banho", "pequeno-almoço", "actual", "acção", "óptimo", "objectivo",
  ]);
});

test("acusa o vocabulário fora da casa: comissão → taxa de serviço; inquilino → morador", () => {
  assert.deepEqual(so("A comissão da Viva e as comissões"), ["comissão", "comissões"]);
  assert.deepEqual(so("O inquilino, a inquilina, os inquilinos, Inquilino(a)"), ["inquilino", "inquilina", "inquilinos", "inquilino"]);
  assert.match(formasNoTexto("comissão")[0].troca, /taxa de serviço/);
  assert.match(formasNoTexto("inquilino")[0].troca, /morador/);
  assert.deepEqual(formasNoTexto("as inquilinas e as comissões, registados").map((a) => a.base), ["inquilino", "comissão", "registar"]);
});

test("não acusa o português do Brasil nem palavras que só começam igual", () => {
  assert.deepEqual(so("contato, contatos, registro, registrar, tela, equipe, fato, seu, sua, celular, usuário, arquivo, conosco"), []);
  assert.deepEqual(so("equipado, equipamento, factory, teúda, tuareg, registrador, atualmente, Lei do Inquilinato, inquilinato"), []);
  assert.deepEqual(so("compartilhar, baixar, planejar, acessar, proprietário, atual, ação, ótimo, objetivo, banheiro, café da manhã"), []);
});

test("textos da fonte: texto de JSX, frases e rótulos contam; identificadores, rotas e classes não", () => {
  const fonte = [
    'import { x } from "./inquilino-coisa";',
    'const papel = "inquilino";',
    'if (p === "inquilino") ir("/dashboard/verificacao?como=inquilino");',
    'const rotulo = "Inquilino";',
    'const frase = "o inquilino confirma";',
    'const t = `Olá, ${nome}, o inquilino chegou`;',
    'type P = "inquilino" | "proprietario";',
    'console.error("falha do inquilino ao salvar");',
    'export const C = () => <p className="inquilino-caixa" data-testid="inquilino" title="Área do inquilino">A tua conta</p>;',
  ].join("\n");
  const textos = textosDaFonte(fonte, "x.tsx").map((t) => t.texto).filter((t) => /inquilin|tua/i.test(t));
  assert.deepEqual(textos.sort(), [", o inquilino chegou", "A tua conta", "Inquilino", "o inquilino confirma", "Área do inquilino"].sort());
  const linhas = textosDaFonte(fonte, "x.tsx").filter((t) => t.texto === "Inquilino").map((t) => t.linha);
  assert.deepEqual(linhas, [4]);
});

test("textos de HTML: o que está entre etiquetas e os atributos de texto, sem estilos nem endereços", () => {
  const html = '<html><head><style>.equipa{}</style><title>Registo</title></head><body><a href="/inquilino">A tua conta</a><img alt="ecrã" src="x"></body></html>';
  const textos = textosDaFonte(html, "x.html").map((t) => t.texto);
  assert.deepEqual(textos.sort(), ["A tua conta", "Registo", "ecrã"].sort());
});
