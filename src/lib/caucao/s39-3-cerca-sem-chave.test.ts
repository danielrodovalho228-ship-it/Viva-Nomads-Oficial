/*
  §39(3), a cerca: a tela 6 do acerto vive na máquina da E1248 e NÃO se liga a CAUCAO_PRAZOS_ATIVA. O código antigo que lê
  a chave (os prazos da E637/E1248 PR 2 e o regime dos itens da E1261) fica estacionado: sem a variável, nada se liga
  sozinho — nem com o dia do corte preenchido. Corre as funções REAIS no harness e1248-harness, sobre o banco falso fiel.
  Roda: node --test src/lib/caucao/s39-3-cerca-sem-chave.test.ts
*/
delete process.env.NEXT_PUBLIC_CAUCAO_PRAZOS_ATIVA;
process.env.CAUCAO_PRAZOS_CORTE = "2026-10-01";
import { register } from "node:module";
import { readFileSync, readdirSync } from "node:fs";
import { test } from "node:test";
import assert from "node:assert/strict";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";

register("../data/e1248-harness/loader.mjs", import.meta.url);
const { criarBanco } = await import("../testes/banco-falso.ts");
const flags = await import("../flags.ts");
const prazos = (await import("./devolucao-nos-prazos.ts")) as unknown as {
  contaDaCaucaoNosItens: (admin: unknown, c: string) => Promise<unknown>;
  criarLinhaDosPrazos: (admin: unknown, c: string) => Promise<unknown>;
  gravarDevolucaoNosPrazos: (admin: unknown, i: { contratoId: string; devolvidaEm: string }) => Promise<unknown>;
  fecharSeJaDevolvido: (admin: unknown, c: string, agora: Date) => Promise<boolean>;
};
const { rodarCaucaoPrazos } = (await import("./prazos-servidor.ts")) as unknown as { rodarCaucaoPrazos: (admin: unknown, agora: Date) => Promise<{ ativa: boolean }> };

const C = "c0c0c0c0-0000-4000-8000-0000000000c1";
/** Um banco que não pode ser tocado: qualquer leitura ou escrita falha o teste. */
const intocavel = new Proxy({}, { get: (_t, k) => { throw new Error(`o banco foi tocado sem a chave (${String(k)})`); } });

test("C1. sem a variável, a chave está desligada (o dia do corte sozinho não a liga)", () => {
  assert.equal(process.env.NEXT_PUBLIC_CAUCAO_PRAZOS_ATIVA, undefined);
  assert.equal(flags.CAUCAO_PRAZOS_ATIVA, false);
});

test("C2. o código estacionado não faz nada sem a chave: nem lê nem escreve", async () => {
  assert.equal(await prazos.criarLinhaDosPrazos(intocavel, C), null);
  assert.equal(await prazos.gravarDevolucaoNosPrazos(intocavel, { contratoId: C, devolvidaEm: new Date().toISOString() }), "desligada");
  assert.equal(await prazos.fecharSeJaDevolvido(intocavel, C, new Date()), false);
});

test("C2b. o regime dos itens (E1261) só existe com a marca da vistoria de entrada, e a marca só se grava com a chave", async () => {
  // Um contrato nascido sem a chave não tem a marca: a conta dos itens é nula e o registro, o termo e a tela 6 seguem a E1248.
  const db = criarBanco({ conferencias: [{ id: "e", contrato_id: C, tipo: "entrada", aviso_foto_em: null }] });
  const antes = JSON.stringify(db.banco);
  assert.equal(await prazos.contaDaCaucaoNosItens(db.admin, C), null);
  assert.equal(JSON.stringify(db.banco), antes, "só leu");
  const janela = fonteSemComentarios(readFileSync(new URL("../data/janela-conferencia.ts", import.meta.url), "utf8"));
  assert.match(janela, /const marca = p\.tipo === "entrada" && CAUCAO_PRAZOS_ATIVA \? \{ aviso_foto_em: new Date\(\)\.toISOString\(\) \} : \{\};/);
  // Em todo o src (fora das travas), a marca só se escreve como chave de objeto com valor ("aviso_foto_em: <valor>", não o
  // tipo "aviso_foto_em: string | null") num sítio: esse.
  const raiz = new URL("../../", import.meta.url);
  const escritas = (readdirSync(raiz, { recursive: true }) as string[])
    .filter((f) => /\.(ts|tsx)$/.test(f) && !/\.test\.ts$/.test(f))
    .filter((f) => /aviso_foto_em\s*:\s*(?!\s|string\b|null\b)/.test(fonteSemComentarios(readFileSync(new URL(f, raiz), "utf8"))));
  assert.deepEqual(escritas.map((f) => f.replaceAll("\\", "/")), ["lib/data/janela-conferencia.ts"], "a marca grava-se num sítio só");
});

test("C3. a rotina diária dos prazos responde desligada e não grava nada", async () => {
  const db = criarBanco({ contratos: [{ id: C, status: "concluido", tenant_id: "m", property_id: "im1", garantia: "caucao", properties: { owner_id: "d" }, contrato_blocos: [{ fim: "2026-11-01" }] }], caucao_prazos: [], caucao_acertos: [], pagamentos_bloco: [{ contrato_id: C, tipo: "caucao", valor: 3200, confirmado_pelo_inquilino: true, anulado_em: null }] });
  const antes = JSON.stringify(db.banco);
  const r = await rodarCaucaoPrazos(db.admin, new Date());
  assert.equal(r.ativa, false);
  assert.equal(JSON.stringify(db.banco), antes, "nada mudou no banco");
  const rota = readFileSync(new URL("../../app/api/cron/caucao-prazos/route.ts", import.meta.url), "utf8");
  assert.match(rota, /if \(!CAUCAO_PRAZOS_ATIVA\) return NextResponse\.json\(\{ ok: true, ativa: false \}\);/);
});

test("C4. a tela 6 e o termo na máquina da E1248 não dependem da chave: o caminho novo não a lê", () => {
  const dados = readFileSync(new URL("../data/acerto-dados.ts", import.meta.url), "utf8");
  assert.match(dados, /if \(!comPrazos && ultimo\) \{/, "a conta da E1248 é a de quando a chave está desligada");
  const regra = fonteSemComentarios(readFileSync(new URL("./acerto-itens-e1248.ts", import.meta.url), "utf8"));
  const tela = fonteSemComentarios(readFileSync(new URL("../estadia/acerto-de-saida.ts", import.meta.url), "utf8"));
  for (const f of [regra, tela]) assert.doesNotMatch(f, /CAUCAO_PRAZOS_ATIVA|@\/lib\/flags|\.\.\/flags/);
  const acao = fonteSemComentarios(readFileSync(new URL("../data/documentos-actions.ts", import.meta.url), "utf8"));
  assert.match(acao, /if \(!conta && \(regra\.tipo === "desconto" \|\| \(input\.itens \?\? \[\]\)\.length > 0\)\) \{/, "o registro com itens é o de sem chave (conta nula)");
  assert.doesNotMatch(acao, /CAUCAO_PRAZOS_ATIVA/, "a ação não lê a chave: quem a lê é o código estacionado");
});
