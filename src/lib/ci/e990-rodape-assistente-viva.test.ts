// ORDEM-DUET-2253, item 3 (E990 decidido pelo coordenador, 10/12): o rodapé volta a ter a linha da assistente, com o
// texto "Assistente Viva" — sem "24 h" (lia-se como promessa de suporte 24 h; o aviso de emergência continua a ser a
// via). As referências da t245-05 e da t263-01 foram regravadas com o texto novo e as marcas de falha esperada do E990
// saíram das duas.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { RODAPE_ASSISTENTE } from "../../config/atendimento.ts";

const ler = (f: string) => readFileSync(new URL(`../../../${f}`, import.meta.url), "utf8");
const RODAPE = ler("src/components/layout/footer.tsx");
const T245 = ler("tests/e2e/specs/t245-visual-regressao.spec.ts");
const T263 = ler("tests/e2e/specs/t263-visual-41.spec.ts");

test("o texto decidido é exatamente 'Assistente Viva'", () => {
  assert.equal(RODAPE_ASSISTENTE, "Assistente Viva");
});

test("o rodapé mostra a linha logo abaixo do Suporte, lida da constante", () => {
  assert.match(RODAPE, /import \{ RODAPE_ASSISTENTE \} from "@\/config\/atendimento";/);
  const suporte = RODAPE.indexOf("Suporte:");
  const linha = RODAPE.indexOf('data-testid="rodape-assistente"');
  const redes = RODAPE.indexOf("<RedesOficiais");
  assert.ok(suporte > 0 && suporte < linha && linha < redes, "entre o Suporte e as redes, como na referência antiga");
  assert.match(RODAPE, /<p className="[^"]*" data-testid="rodape-assistente">\s*\{RODAPE_ASSISTENTE\}\s*<\/p>/);
});

test("a linha é visível: classe exata, irmã do Suporte e das redes, sem condição nem invólucro", () => {
  // Cura do mutante R2 (Pista 3): a regex acima aceita qualquer classe, até "hidden" ou "sr-only".
  // Asserção alterada (ordem do Daniel de 12/12/2026: o e-mail público é contato@ (CONTATO_EMAIL); suporte@ fica só como remetente): o rodapé mostra {CONTATO_EMAIL} no lugar de {SUPORTE_EMAIL}.
  assert.doesNotMatch(RODAPE, /SUPORTE_EMAIL|suporte@/);
  assert.match(
    RODAPE,
    /\{CONTATO_EMAIL\}\s*<\/a>\s*<\/p>\s*(?:\{\/\*[^}]*\*\/\}\s*)?<p className="mt-1 text-xs text-white\/50" data-testid="rodape-assistente">\s*\{RODAPE_ASSISTENTE\}\s*<\/p>\s*(?:\{\/\*[^}]*\*\/\}\s*)?<RedesOficiais /,
  );
  assert.equal(RODAPE.split('data-testid="rodape-assistente"').length, 2, "uma linha só");
});

test("nenhum '24 h' no rodapé (nem a promessa inteira)", () => {
  assert.doesNotMatch(RODAPE, /24\s?h\b/);
  assert.doesNotMatch(RODAPE, /PROMESSA_ATENDIMENTO|ASSISTENTE_HORAS/);
});

test("as marcas de falha esperada do E990 saíram da t245-05 e da t263-01", () => {
  for (const [nome, src] of [["t245", T245], ["t263", T263]] as const) {
    assert.doesNotMatch(src, /test\.fail\(/, `${nome}: sem falha esperada`);
    assert.doesNotMatch(src, /FALHA ESPERADA — E990/, `${nome}: sem o comentário da marca`);
    assert.match(src, /E990 decidido \(coordenador, 10\/12, ORDEM-DUET-2253\)/, `${nome}: cita a decisão`);
  }
  assert.match(T245, /await pronta\(page\);\n(\s+\/\/[^\n]*\n)*\s+await print\(page, `05-favoritos-vazio-\$\{largura\}`\);/);
  assert.match(T263, /await pronta\(page\);\n(\s+\/\/[^\n]*\n)*\s+await expect\(page\)\.toHaveScreenshot\(`01-imovel-inteiro-\$\{largura\}\.png`/);
});
