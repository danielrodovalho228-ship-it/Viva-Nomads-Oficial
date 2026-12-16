/*
  Minha conta F5 — privacidade e saída (mockup telas 7, 8 e 9). Conformidade, não redecisão: o apagar (E1349) não muda.
  O que é novo: o bloco "O que a Viva guarda, e porquê" e o "Falar com a Viva sobre os meus dados" na Privacidade; as
  travas ditas antes de apagar ("Antes de apagar"); e, na tela da conta apagada, o "pode criar uma conta nova com o mesmo
  e-mail" — a MESMA frase do e-mail final (fonte única).
  Roda: node --test --experimental-strip-types src/lib/conta/f5-privacidade-saida.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { GUARDA_DA_VIVA, TEXTO_FALAR_SOBRE_DADOS, TITULO_GUARDA } from "./privacidade-guarda.ts";
import { LISTAS, PRAZOS, TEXTO_ANTES_DE_APAGAR, TEXTO_PODE_VOLTAR, emailFinal } from "./apagar-conta.ts";
import { INVENTARIO } from "../../config/retencao.ts";

const ler = (p: string) => readFileSync(new URL(`../../../${p}`, import.meta.url), "utf8");

test("F5-1 o que a Viva guarda: os quatro itens do desenho, na ordem, cada um com prazo e porquê", () => {
  assert.equal(TITULO_GUARDA, "O que a Viva guarda, e por quê");
  assert.deepEqual(
    GUARDA_DA_VIVA.map((g) => g.titulo),
    ["Perfil e identidade", "Contratos e pagamentos", "Conversas de uma estadia", "Resultado da verificação de identidade"],
  );
  for (const g of GUARDA_DA_VIVA) {
    assert.ok(g.prazo.length > 0, g.titulo);
    assert.ok(g.porque.length > 0, g.titulo);
  }
});

test("F5-2 os prazos vêm das mesmas fontes do apagar: nenhum número inventado", () => {
  const contratos = GUARDA_DA_VIVA.find((g) => g.titulo === "Contratos e pagamentos")!;
  assert.match(contratos.prazo, new RegExp(`${PRAZOS.anosDepoisDoContrato} anos depois do fim de cada contrato`));
  // O e-mail final diz o mesmo prazo.
  assert.match(emailFinal().texto, new RegExp(`por ${PRAZOS.anosDepoisDoContrato} anos depois do fim de cada contrato`));
  const perfil = GUARDA_DA_VIVA.find((g) => g.titulo === "Perfil e identidade")!;
  assert.equal(perfil.prazo, "Enquanto a conta existir");
  // O CPF/CNPJ fica guardado ao apagar (LISTAS.guardado): o bloco não pode prometer que sai tudo.
  assert.ok(LISTAS.guardado.some((t) => /CPF e CNPJ/.test(t)));
  assert.match(perfil.porque, /CPF e o CNPJ ficam/);
});

test("F5-3 conversas e identidade: só o que o apagar e o inventário dizem", () => {
  const conversas = GUARDA_DA_VIVA.find((g) => g.titulo === "Conversas de uma estadia")!;
  assert.ok(LISTAS.fica.some((t) => /ligadas a um contrato/.test(t)));
  assert.match(conversas.prazo, /ligadas a um contrato/);
  assert.match(conversas.porque, /"Conta apagada"/);
  const idt = GUARDA_DA_VIVA.find((g) => g.titulo === "Resultado da verificação de identidade")!;
  const inv = INVENTARIO.find((i) => i.id === "tenant_verifications")!;
  assert.match(inv.fica ?? "", /não grava imagem de documento nem selfie/);
  assert.match(idt.porque, /não grava imagem de documento nem selfie/);
});

test("F5-4 a tela da Privacidade mostra o bloco e o caminho para falar sobre os dados", () => {
  const t = ler("src/components/account/tela-privacidade.tsx");
  assert.match(t, /data-testid="privacidade-guarda"/);
  assert.match(t, /GUARDA_DA_VIVA\.map\(/);
  assert.match(t, /\{TITULO_GUARDA\}/);
  assert.match(t, /data-testid="privacidade-falar-dados"/);
  assert.match(t, /href="\/ajuda\/fale-com-a-viva"/);
  assert.match(t, /\{TEXTO_FALAR_SOBRE_DADOS\}/);
  assert.equal(TEXTO_FALAR_SOBRE_DADOS, "Falar com a Viva sobre os meus dados");
  // O download continua imediato (sem redecidir para "por e-mail em 24 horas").
  assert.match(t, /href="\/api\/conta\/meus-dados" download/);
  assert.doesNotMatch(t, /24 horas/);
});

test("F5-5 antes de apagar: as travas ditas na tela, as mesmas que o servidor aplica", () => {
  for (const termo of ["contrato ativo", "caução em aberto", "pagamento pendente", "pedido de encerramento", "chamado aberto"])
    assert.match(TEXTO_ANTES_DE_APAGAR, new RegExp(termo), termo);
  const c = ler("src/components/account/apagar-conta.tsx");
  assert.match(c, /data-testid="apagar-antes"/);
  assert.match(c, /\{TEXTO_ANTES_DE_APAGAR\}/);
  // A página pública diz o mesmo pela mesma constante.
  assert.match(ler("src/app/(public)/privacidade/apagar-conta/page.tsx"), /\{TEXTO_ANTES_DE_APAGAR\}/);
});

test("F5-6 conta apagada: pode voltar com o mesmo e-mail — a mesma frase da tela e do e-mail final", () => {
  assert.equal(TEXTO_PODE_VOLTAR, "Se quiser voltar, pode criar uma conta nova com este e-mail. Ela começa vazia.");
  assert.ok(emailFinal().texto.split("\n").includes(TEXTO_PODE_VOLTAR));
  const c = ler("src/components/account/apagar-conta.tsx");
  const aviso = c.slice(c.indexOf("export function ContaApagadaAviso"));
  assert.match(aviso, /data-testid="apagar-pode-voltar"/);
  assert.match(aviso, /\{TEXTO_PODE_VOLTAR\}/);
});

test("F5-7 conformidade: o comportamento do apagar não mudou (palavra, código, pendências)", () => {
  const c = ler("src/components/account/apagar-conta.tsx");
  assert.match(c, /apagarMinhaConta\(\{ palavra, codigo, motivo \}\)/);
  assert.match(c, /enviarCodigoParaApagar\(\)/);
  assert.match(c, /s\.estado === "pode" && !itens/);
});
