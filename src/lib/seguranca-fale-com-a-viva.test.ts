import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const pagina = readFileSync("src/app/(public)/seguranca/page.tsx", "utf8");

// C10 (QA, 07/11): o mockup publico-seguranca traz a faixa "Desconfie de quem pede pagamento fora do contrato ou fora da conversa da Viva" com o
// botão "Fale com a Viva"; o real listava os golpes sem ação para avisar a Viva.
test("/seguranca tem a faixa 'Desconfie…' com o botão Fale com a Viva (página própria do atendimento)", () => {
  assert.match(pagina, /data-testid="seguranca-avise"/);
  // Asserção alterada (aditamento do Gerente de 12/12/2026, auditoria do Astra): antes /…pagamento fora da plataforma/ (o pagamento direto ao proprietário é o normal).
  assert.match(pagina, /Desconfie de quem pede pagamento fora do contrato ou fora da conversa da Viva/);
  assert.doesNotMatch(pagina, /pagamento fora da plataforma/);
  assert.match(pagina, /href=\{HREF_FALE_COM_A_VIVA\}[^>]*data-testid="seguranca-fale-com-a-viva"/);
  assert.match(pagina, /import \{ HREF_FALE_COM_A_VIVA \} from "@\/lib\/ajuda\/rotas"/);
});

test("a faixa vem depois dos golpes e antes das perguntas frequentes", () => {
  const i = pagina.indexOf('data-testid="seguranca-avise"');
  assert.ok(i > pagina.indexOf("GOLPES.map") && i < pagina.indexOf("Perguntas frequentes"));
});
