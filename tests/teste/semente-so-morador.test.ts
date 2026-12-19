/*
  §80 do coordenador (18/12/2026): a conta só de morador por um passo só dela, que só acrescenta essa conta.
  A semente geral reescreve o perfil de todas as contas do elenco; a prova de fecho depende delas como estão.
    SM1 cria a conta quando falta (Auth + perfil com as marcas do elenco) e não toca em nenhuma outra;
    SM2 com a conta já criada, não escreve nada (só confere);
    SM3 a conferência recusa a conta que não é só morador (papel, marca de teste, imóvel, contrato);
    SM4 a trava: nunca o banco de produção, e sem a chave de serviço não corre;
    SM5 o workflow: o passo tem o input dele, desligado por omissão, e a semente geral não corre com ele;
    SM6 o passo nunca imprime o e-mail.
  Roda: node --test --experimental-strip-types tests/teste/semente-so-morador.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { CONTA_SO_MORADOR } from "../../scripts/teste/elenco.mjs";
import { conferirSoMorador, semearSoMorador, travaDoSoMorador } from "../../scripts/teste/semente-so-morador.mjs";

const SENHA = "uma-senha-de-teste-com-16+";
const MARCAS = { role: "tenant", is_teste: true, qa_admin: false, qa_leitor: false, recebe_alertas_operacionais: false };

function bancoFalso(inicial: Record<string, { perfil: Record<string, unknown>; imoveis?: number; contratos?: number }> = {}) {
  const contas = new Map<string, { id: string; perfil: Record<string, unknown>; imoveis: number; contratos: number }>();
  for (const [email, c] of Object.entries(inicial)) contas.set(email, { id: `id-${email}`, perfil: { ...c.perfil }, imoveis: c.imoveis ?? 0, contratos: c.contratos ?? 0 });
  const escritas: string[] = [];
  const porto = {
    async acharId(email: string) {
      return contas.get(email)?.id ?? null;
    },
    async criarConta({ email }: { email: string }) {
      escritas.push(`criar ${email}`);
      contas.set(email, { id: `id-${email}`, perfil: {}, imoveis: 0, contratos: 0 });
      return `id-${email}`;
    },
    async gravarPerfil(id: string, marcas: Record<string, unknown>) {
      escritas.push(`perfil ${id}`);
      const c = [...contas.values()].find((x) => x.id === id)!;
      Object.assign(c.perfil, marcas);
    },
    async lerConta(id: string) {
      const c = [...contas.values()].find((x) => x.id === id);
      return c ? { perfil: c.perfil, imoveis: c.imoveis, contratos: c.contratos } : null;
    },
  };
  return { porto, contas, escritas };
}

test("SM1 — cria a conta só de morador quando falta, com as marcas do elenco, e não toca em nenhuma outra", async () => {
  const outra = { perfil: { role: "owner", is_teste: true, papel_ativo: "proprietario" } };
  const b = bancoFalso({ "proprietario2@vivanomads.com.br": outra });
  assert.equal(await semearSoMorador({ porto: b.porto, senha: SENHA }), "criada");
  assert.deepEqual(b.escritas, [`criar ${CONTA_SO_MORADOR}`, `perfil id-${CONTA_SO_MORADOR}`], "só a conta nova é escrita");
  assert.deepEqual(b.contas.get("proprietario2@vivanomads.com.br")!.perfil, outra.perfil, "a outra conta fica igual");
  const nova = b.contas.get(CONTA_SO_MORADOR)!.perfil;
  for (const [k, v] of Object.entries(MARCAS)) assert.equal(nova[k], v, k);
});

test("SM2 — com a conta já criada, não escreve nada (só confere)", async () => {
  const b = bancoFalso({ [CONTA_SO_MORADOR]: { perfil: { ...MARCAS } } });
  assert.equal(await semearSoMorador({ porto: b.porto, senha: SENHA }), "ja-existia");
  assert.deepEqual(b.escritas, []);
});

test("SM3 — a conferência recusa a conta que não é só morador nem de teste", async () => {
  assert.deepEqual(conferirSoMorador({ perfil: { ...MARCAS }, imoveis: 0, contratos: 0 }), []);
  assert.ok(conferirSoMorador(null).length > 0, "não existe");
  assert.ok(conferirSoMorador({ perfil: { ...MARCAS, role: "owner" }, imoveis: 0, contratos: 0 }).some((m) => /role/.test(m)));
  assert.ok(conferirSoMorador({ perfil: { ...MARCAS, is_teste: false }, imoveis: 0, contratos: 0 }).some((m) => /is_teste/.test(m)));
  assert.ok(conferirSoMorador({ perfil: { ...MARCAS }, imoveis: 1, contratos: 0 }).some((m) => /imóve/.test(m)));
  assert.ok(conferirSoMorador({ perfil: { ...MARCAS }, imoveis: 0, contratos: 1 }).some((m) => /contrato/.test(m)));
  // A conta que já existe errada: nada é escrito nela, e o passo falha com o motivo.
  const b = bancoFalso({ [CONTA_SO_MORADOR]: { perfil: { ...MARCAS }, imoveis: 1 } });
  await assert.rejects(semearSoMorador({ porto: b.porto, senha: SENHA }), /não confere: .*imóve/);
  assert.deepEqual(b.escritas, []);
});

test("SM4 — a trava: nunca o banco de produção, e sem a chave de serviço não corre", () => {
  const bom = { TESTE_SUPABASE_URL: "https://teste123.supabase.co", PRODUCAO_SUPABASE_HOST: "prod456.supabase.co", TESTE_SENHA: SENHA, TESTE_SUPABASE_SERVICE_ROLE_KEY: "x" };
  assert.deepEqual(travaDoSoMorador(bom), []);
  assert.ok(travaDoSoMorador({ ...bom, TESTE_SUPABASE_URL: "https://prod456.supabase.co" }).some((m) => /produção/.test(m)));
  assert.ok(travaDoSoMorador({ ...bom, TESTE_SUPABASE_SERVICE_ROLE_KEY: "" }).some((m) => /SERVICE_ROLE/.test(m)));
});

test("SM5 — o workflow: o input do passo, desligado por omissão; com ele, a semente geral e os outros passos não correm", () => {
  const w = readFileSync(".github/workflows/semear-teste.yml", "utf8");
  assert.match(w, /semente_so_morador:\n\s+description: [^\n]+\n\s+type: boolean\n\s+default: false/);
  assert.match(w, /if: \$\{\{ inputs\.semente_so_morador \}\}[\s\S]{0,700}run: node scripts\/teste\/semente-so-morador\.mjs/);
  // Cada passo da semente geral (os que correm sem nenhum input) exclui o input novo.
  const geral = w.match(/if: \$\{\{ !inputs\.aprovar_documento_z066[^\n]*\}\}/g) ?? [];
  assert.ok(geral.length >= 5, `passos da semente geral: ${geral.length}`);
  for (const l of geral) assert.ok(l.includes("!inputs.semente_so_morador"), l);
});

test("SM6 — o passo nunca imprime o e-mail", () => {
  const s = readFileSync("scripts/teste/semente-so-morador.mjs", "utf8");
  for (const linha of s.split("\n").filter((l) => /console\.(log|error)/.test(l))) assert.ok(!/CONTA_SO_MORADOR|email/.test(linha), linha);
});
