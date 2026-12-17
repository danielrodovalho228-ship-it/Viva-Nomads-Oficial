/*
  A22 (auditoria pública 03 do Astra; decisão do coordenador, 16/12): cumpre-se a promessa da Ajuda ("Sem entrar, a página
  Excluir conta explica o que apagamos e o que fica guardado"). /excluir-conta passa a ser uma página PÚBLICA (deixa de
  redirecionar para o painel), que explica o que apagamos, o que fica (a mesma constante do A24) e o que impede a
  exclusão (as pendências). O botão "Apagar minha conta" pede a entrada. É também o endereço público que a Google Play
  pede para a exclusão de dados.
  Roda: node --test --experimental-strip-types src/lib/conta/a22-excluir-conta-publica.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";
import { TIPOS_PENDENCIA, itemDaPendencia, textosQueImpedem } from "./apagar-conta.ts";

const RAIZ = join(import.meta.dirname, "../../..");
const ler = (p: string) => fonteSemComentarios(readFileSync(join(RAIZ, p), "utf8"));

test("A22-1: /excluir-conta é pública: não redireciona e mostra a explicação", () => {
  const s = ler("src/app/(public)/excluir-conta/page.tsx");
  assert.doesNotMatch(s, /redirect\(/);
  assert.match(s, /<ExplicacaoApagarConta\b/);
  // O link antigo de confirmação por e-mail continua a levar ao painel.
  assert.match(ler("src/app/(public)/excluir-conta/confirmar/page.tsx"), /redirect\("\/dashboard\/conta\/apagar"\)/);
  // A página que já foi dada à loja mostra a mesma explicação.
  assert.match(ler("src/app/(public)/privacidade/apagar-conta/page.tsx"), /<ExplicacaoApagarConta\b/);
});

test("A22-2: o que impede a exclusão sai das pendências do servidor (uma linha por tipo)", () => {
  assert.deepEqual([...TIPOS_PENDENCIA], ["contrato", "caucao", "pagamento", "encerramento", "chamado"]);
  assert.deepEqual(textosQueImpedem(), TIPOS_PENDENCIA.map((tipo) => itemDaPendencia({ tipo, refId: "" }).texto));
});

test("A22-3: a explicação diz o que apagamos, o que fica (constante do A24) e o que impede; o botão pede a entrada", () => {
  const c = ler("src/components/account/explicacao-apagar-conta.tsx");
  for (const fonte of ["{TEXTO_EXCLUSAO_CONTA}", "LISTAS.apaga", "LISTAS.fica", "LISTAS.guardado", "PRAZOS.anosDepoisDoContrato", "textosQueImpedem()"]) {
    assert.ok(c.includes(fonte), `a explicação usa ${fonte}`);
  }
  assert.match(c, />\s*O que impede a exclusão\s*</);
  // Um só botão principal, "Apagar minha conta", que leva à entrada e volta à página de apagar do painel.
  assert.match(c, /const ENTRADA = `\/auth\?redirect=\$\{encodeURIComponent\("\/dashboard\/conta\/apagar"\)\}`;/);
  assert.match(c, /<Link href=\{ENTRADA\}[^>]*variant: "primary"[^>]*data-testid="apagar-conta-entrar"[^>]*>\s*Apagar minha conta\s*<\/Link>/);
  assert.equal((c.match(/variant: "primary"/g) ?? []).length, 1, "um só botão principal");
});
