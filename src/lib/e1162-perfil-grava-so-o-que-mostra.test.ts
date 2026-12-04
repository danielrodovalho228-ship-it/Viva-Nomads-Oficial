/* Roda: node --test src/lib/e1162-perfil-grava-so-o-que-mostra.test.ts
  E1162: cada tela grava só o que mostra. O Perfil não mostra o telefone, por isso não o envia; sem telefone na
  entrada, o que se grava não tem telefone (antes o Perfil repunha o telefone lido na abertura da página e, com a
  conta sem telefone, apagava o que a pessoa tinha posto em Dados entretanto). A tela Dados continua a enviar os dois.
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { camposDosMeusDados } from "./conta-validacao.ts";
import { fonteSemComentarios } from "./fonte-sem-comentarios.ts";

const ler = (p: string) => fonteSemComentarios(readFileSync(join(process.cwd(), p), "utf8"));

test("U1: sem telefone na entrada, o que se grava não tem telefone", () => {
  const r = camposDosMeusDados({ fullName: "  Ana   Souza " });
  assert.deepEqual(r, { ok: true, valor: { full_name: "Ana Souza" } });
  assert.ok(r.ok && !("phone" in r.valor), "a chave phone não existe: o telefone gravado fica como está");
});

test("U2: com telefone, grava-o normalizado", () => {
  assert.deepEqual(camposDosMeusDados({ fullName: "Ana Souza", phone: "34999990001" }), {
    ok: true,
    valor: { full_name: "Ana Souza", phone: "(34) 99999-0001" },
  });
});

test("U3: telefone enviado vazio (a tela Dados apagou-o) grava null", () => {
  assert.deepEqual(camposDosMeusDados({ fullName: "Ana Souza", phone: "" }), { ok: true, valor: { full_name: "Ana Souza", phone: null } });
});

test("U4: telefone inválido recusa; telefone ausente nunca recusa", () => {
  const r = camposDosMeusDados({ fullName: "Ana Souza", phone: "123" });
  assert.equal(r.ok, false);
  assert.equal(camposDosMeusDados({ fullName: "Ana Souza", phone: undefined }).ok, true);
});

test("U5: LinkedIn e motivo seguem o mesmo padrão (ausente = não mexer)", () => {
  assert.deepEqual(camposDosMeusDados({ fullName: "Ana Souza", linkedin: "linkedin.com/in/ana/" }), {
    ok: true,
    valor: { full_name: "Ana Souza", linkedin_url: "https://linkedin.com/in/ana" },
  });
  const r = camposDosMeusDados({ fullName: "Ana Souza" });
  assert.ok(r.ok && !("linkedin_url" in r.valor) && !("motivo_estadia" in r.valor));
  assert.equal(camposDosMeusDados({ fullName: "Ana Souza", linkedin: "exemplo.com/ana" }).ok, false);
});

test("U6: nome inválido recusa com a mensagem de sempre", () => {
  assert.deepEqual(camposDosMeusDados({ fullName: "Zé" }), { ok: false, erro: "Informe seu nome completo." });
});

test("S1: o Perfil não envia nem guarda o telefone", () => {
  const f = ler("src/components/account/perfil-tela.tsx");
  const chamada = f.match(/salvarMeusDados\(\{[^}]*\}\)/);
  assert.ok(chamada, "o Perfil chama salvarMeusDados");
  assert.doesNotMatch(chamada![0], /phone/);
  assert.doesNotMatch(f, /setTelefone|ini\?\.telefone/, "o Perfil não carrega o telefone para o guardar");
});

test("S2: a ação grava pela regra única, com o telefone opcional", () => {
  const f = ler("src/lib/data/perfil-actions.ts");
  const corpo = f.slice(f.indexOf("export async function salvarMeusDados"), f.indexOf("export interface MeuDocumento"));
  assert.match(corpo, /phone\?: string;/);
  assert.match(corpo, /camposDosMeusDados\(input\)/);
  assert.doesNotMatch(corpo, /phone: tel\.valor/, "o telefone não entra sempre no update");
  // O que vai à base é exactamente o resultado da regra, sem campos postos à parte (mutante M3).
  assert.match(corpo, /const update = campos\.valor;/);
  assert.match(corpo, /\.from\("profiles"\)\.update\(update\)\.eq\("id", user\.id\)/);
  assert.doesNotMatch(corpo, /update\.\w+\s*=/, "nada é acrescentado ao update depois da regra");
});

test("S3: a tela Dados continua a enviar o nome e o telefone (mostra os dois)", () => {
  const f = ler("src/components/account/conta-secoes.tsx");
  assert.match(f, /salvarMeusDados\(\{\s*fullName: nome,\s*phone: telefone,?\s*\}\)/);
});
