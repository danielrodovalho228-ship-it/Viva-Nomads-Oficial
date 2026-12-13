// Minha conta F4 (E1464): a ligação do peso, da validade da carteira e do estado da vacina (actions, ficha do morador
// e ficha que o dono vê na candidatura) e a migração 0415.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";

const ler = (p: string) => readFileSync(new URL(`../../../${p}`, import.meta.url), "utf8");
const corpo = (src: string, nome: string) => {
  const i = src.indexOf(nome);
  assert.ok(i >= 0, nome);
  return src.slice(i, src.indexOf("\n}\n", i));
};

test("FVL-1 as actions leem e gravam o peso e a validade; o estado vem do servidor, com o dia de Brasília", () => {
  const a = ler("src/lib/data/pets-ficha-actions.ts");
  assert.match(a, /const COLUNAS = "[^"]*\bpeso_kg\b[^"]*\bcarteira_valida_ate\b[^"]*";/);
  const p = corpo(a, "function paraPet(");
  assert.match(p, /pesoKg: l\.peso_kg == null \? null : Number\(l\.peso_kg\),/);
  assert.match(p, /validaAte: l\.carteira_valida_ate \?\? null,/);
  assert.match(p, /vacinacao: estadoVacinacao\(\{ vacinasEmDia: l\.vacinas_em_dia, temCarteira: !!l\.carteira_vacina, validaAte: l\.carteira_valida_ate \?\? null, hoje \}\),/);
  assert.match(corpo(a, "export async function salvarPet("), /peso_kg: f\.pesoKg,/);
});

test("FVL-2 a validade só se grava com a carteira enviada, pelo dono, validada no servidor; tirar a carteira limpa a validade", () => {
  const a = ler("src/lib/data/pets-ficha-actions.ts");
  const s = corpo(a, "export async function salvarValidadeCarteira(");
  assert.match(s, /validarValidadeCarteira\(validaAte, hojeEmBrasilia\(\)\)/);
  assert.match(s, /if \(dono === "falhou"\) return \{ ok: false, error: MSG_PET_SEM_LEITURA \};/);
  assert.match(s, /if \(!dono\.carteira\) return \{ ok: false, error: "Envie primeiro a foto da carteira\." \};/);
  assert.match(s, /\.update\(\{ carteira_valida_ate: v\.validaAte \}\)\.eq\("id", petId\)\.eq\("user_id", dono\.uid\)/);
  assert.ok(s.indexOf("donoDoPet(") < s.indexOf(".update("), "confere o dono antes de gravar");
  const r = corpo(a, "export async function removerImagemPet(");
  assert.match(r, /\{ carteira_vacina: null, carteira_valida_ate: null \}/);
});

test("FVL-3 a ficha do morador: a linha do pet, o estado da vacina, o aviso, o peso e a validade", () => {
  const t = ler("src/components/account/pets-ficha.tsx");
  assert.match(t, /linhaDoPet\(p\)/);
  assert.match(t, /data-testid=\{`pet-vacinacao-\$\{p\.nome\}`\}/);
  assert.match(t, /data-estado=\{p\.vacinacao\.chave\}/);
  assert.match(t, /\{p\.vacinacao\.aviso && \(/);
  assert.match(t, /data-testid="pets-peso"/);
  assert.match(t, /pesoKg: f\.pesoKg,/);
  assert.match(t, /\{p\.carteira && \(/);
  assert.match(t, /data-testid=\{`pet-validade-\$\{pet\.nome\}`\}/);
  assert.match(t, /salvarValidadeCarteira\(/);
  assert.match(t, /<ValidadeCarteira pet=\{p\} aoGravar=\{\(v\) => gravarValidade\(p\.id, v\)\} \/>/);
  const v = corpo(t, "function ValidadeCarteira(");
  assert.match(v, /<CampoData/);
  assert.match(v, /if \(e\.target\.value\) void aoGravar\(e\.target\.value\);/);
  assert.doesNotMatch(t, /type="date"/);
  assert.match(t, /const r = await salvarValidadeCarteira\(petId, valor\)/);
  assert.match(t, /\{TEXTO_PETS_VAZIO\}/);
});

test("FVL-4 a ficha que o dono vê: o estado da vacina com a nota de que a validade é do morador", () => {
  const d = ler("src/lib/data/pets-candidatura.ts");
  assert.match(d, /\.select\("nome, especie, porte, raca, observacoes, fotos, carteira_vacina, peso_kg, vacinas_em_dia, carteira_valida_ate"\)/);
  assert.match(d, /vacinacao: estadoVacinacao\(\{ vacinasEmDia: l\.vacinas_em_dia === true, temCarteira: !!carteira, validaAte: l\.carteira_valida_ate \?\? null, hoje \}\),/);
  const c = ler("src/components/pets/ficha-pet-candidatura.tsx");
  assert.match(c, /data-testid="ficha-pet-vacinacao"/);
  assert.match(c, /\{p\.vacinacao\.rotulo\}/);
  assert.match(c, /\{TEXTO_VALIDADE_PARA_O_DONO\}/);
  assert.match(d, /linha: linhaDoPet\(\{ especie: l\.especie, porte: l\.porte, pesoKg: l\.peso_kg == null \? null : Number\(l\.peso_kg\) \}\),/);
  assert.match(c, /\{p\.linha\}/);
});

test("FVL-5 a migração 0415: colunas anuláveis com faixa, o aplicar idempotente registado e o rollback", () => {
  const m = ler("supabase/migrations/0415_pets_peso_e_validade_e1464.sql");
  assert.match(m, /add column if not exists peso_kg numeric\(4,1\);/);
  assert.match(m, /add column if not exists carteira_valida_ate date;/);
  assert.match(m, /peso_kg is null or \(peso_kg >= 0\.1 and peso_kg <= 150\)/);
  const ap = ler("supabase/producao/aplicar-0415.sql");
  assert.ok(ap.includes("begin;") && ap.trimEnd().endsWith("commit;"));
  assert.match(ap, /select '20261212000415', '0415_pets_peso_e_validade_e1464'\nwhere not exists/);
  assert.ok(existsSync(new URL("../../../supabase/producao/rollback/0415_rollback.sql", import.meta.url)));
  assert.match(ler("supabase/producao/rollback/0415_rollback.sql"), /delete from supabase_migrations\.schema_migrations where version = '20261212000415';/);
});
