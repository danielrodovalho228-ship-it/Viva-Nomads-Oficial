/*
  E1261 PR 4 — o simulador de reembolso com a chave dos prazos ligada (lote 34, saída 2 aprovada; PRONTIDAO-E1261-PR4-v4,
  secção 6). A trava de TEXTO LITERAL: os três textos do coordenador, letra a letra, e onde cada um entra.
   - A frase do exemplo, na faixa do simulador (o fluxo de exemplo, do modo demonstração);
   - o subtítulo e o corpo da tela real.
  Quando aparece cada um (lote 37, dúvidas 1 e 3): o subtítulo, sempre (o de hoje prometia um cálculo que a página não faz);
  o corpo, só com a chave ligada (até lá, o de hoje, que continua verdadeiro); a faixa, sempre que o exemplo é desenhado,
  colada por cima do quadro do exemplo (a conta), para ser lida junto com os números.
  Roda: node --test src/lib/caucao/e1261-simulador-textos.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";

const T = (await import("./simulador-textos.ts").catch(() => ({}))) as Record<string, string>;
const PAGINA = "src/app/(dashboard)/dashboard/reembolsos/page.tsx";
const pagina = existsSync(PAGINA) ? readFileSync(PAGINA, "utf8") : "";
const funcao = (nome: string) => {
  const i = pagina.indexOf(`function ${nome}(`);
  assert.ok(i >= 0, `${nome} existe`);
  const j = pagina.indexOf("\nfunction ", i + 1);
  return pagina.slice(i, j < 0 ? undefined : j);
};

test("os três textos do lote 34, letra a letra (o corpo com a frase do pagamento reposta pelo lote 40)", () => {
  assert.equal(T.FAIXA_DO_EXEMPLO, "Exemplo com valores inventados. A conta de verdade é feita no contrato, item a item, e depende da resposta do morador a cada desconto.");
  assert.equal(T.SUBTITULO_DA_TELA_REAL, "Como a devolução da caução é calculada.");
  assert.equal(
    T.CORPO_DA_TELA_REAL,
    // ASSERÇÃO ALTERADA (vistoria em tudo, decisão do Daniel de 13/12): o texto diz vistoria de entrada.
    "Ao fim da locação, o proprietário compara o imóvel com as fotos da vistoria de entrada e dá o parecer: sem desconto, ou com cada desconto e a sua prova. Desgaste natural nunca desconta. O morador aceita ou contesta cada desconto. Sem parecer no prazo, a caução fica liberada por inteiro. A devolução pode sair em partes: cada parte confirmada gera um termo, e o último encerra a caução. O pagamento é feito pelo locador; a plataforma nunca movimenta o valor.",
    "lote 40: a frase do pagamento volta ao fim do corpo",
  );
});

test("a página lê os três da fonte única, e nenhum vem escrito à mão", () => {
  assert.match(pagina, /import \{[^}]*CORPO_DA_TELA_REAL[^}]*\} from "@\/lib\/caucao\/simulador-textos"/);
  for (const n of ["FAIXA_DO_EXEMPLO", "SUBTITULO_DA_TELA_REAL", "CORPO_DA_TELA_REAL"]) assert.ok(pagina.includes(n), n);
  for (const frase of ["Exemplo com valores inventados", "Como a devolução da caução é calculada", "Desgaste natural nunca desconta"]) assert.ok(!pagina.includes(frase), `"${frase}" não está escrita na página`);
});

test("a tela real: o subtítulo novo sempre; o corpo novo só com a chave, e sem ela o de hoje", () => {
  const real = funcao("ReembolsoReal");
  assert.match(real, /subtitle=\{SUBTITULO_DA_TELA_REAL\}/, "o subtítulo, sem condição");
  assert.ok(!pagina.includes("O cálculo do reembolso abre quando uma locação é encerrada."), "o subtítulo de hoje sai");
  assert.match(real, /text=\{\s*CAUCAO_PRAZOS_ATIVA\s*\? CORPO_DA_TELA_REAL\s*: "Quando a locação termina, registre a devolução em Contratos & blocos\. O morador confirma, e o termo de devolução em PDF vai para os dois\. O pagamento é feito pelo locador; a plataforma nunca movimenta o valor\."\s*\}/);
  assert.ok(real.includes('title="A devolução da caução fica no contrato"'), "o título fica");
});

test("o exemplo: a faixa do coordenador sempre que o exemplo é desenhado, colada por cima do quadro da conta", () => {
  const ex = funcao("ReembolsoPreview");
  const faixa = ex.indexOf('data-testid="reembolso-faixa-exemplo"');
  const quadro = ex.indexOf('data-testid="reembolso-quadro-exemplo"');
  assert.ok(faixa > 0 && quadro > faixa, "a faixa vem antes do quadro");
  assert.match(ex.slice(faixa, quadro + 40), /^data-testid="reembolso-faixa-exemplo"[^>]*>\s*\{FAIXA_DO_EXEMPLO\}\s*<\/p>\s*<div data-testid="reembolso-quadro-exemplo"/, "nada entre a faixa e o quadro");
  // A faixa não depende da chave: o que vem antes dela é o comentário do quadro, sem condição nenhuma.
  const antes = ex.slice(ex.lastIndexOf("*/}", faixa) + 3, ex.lastIndexOf("<p", faixa));
  assert.match(antes, /^\s*$/, "a faixa não depende da chave");
  assert.ok(!/CAUCAO_PRAZOS_ATIVA/.test(ex.slice(ex.lastIndexOf("*/}", faixa), quadro)), "nem a chave nem nada entre o comentário e o quadro");
  assert.match(ex.slice(quadro, quadro + 600), /label="Valor a devolver"/, "o quadro é o da conta");
});
