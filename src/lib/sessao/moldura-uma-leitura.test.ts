import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { montarMoldura, parteDaMoldura, type Moldura } from "./moldura.ts";

/**
 * Desempenho, parte 2 — a moldura do painel numa leitura só.
 *
 * Medido no laboratório local em 18/12/2026 (main 0c573e66e, morador, 390 px): ao abrir /dashboard/mensagens saíam
 * 8 ações de servidor, uma atrás da outra (o Next manda as ações de cada cliente em fila), de 110 a 180 ms cada:
 * ehParceiroAprovado ×2, estadoDosPapeis ×2, getMyAvatarUrl e mesclarFavoritosConvidado, mais as da própria tela.
 * As quatro da moldura passam a uma ida só (lerMoldura), repartida por todos os componentes da casca.
 */
const ler = (rel: string) => readFileSync(new URL(rel, import.meta.url), "utf8");
const corpo = (src: string, inicio: string) => {
  const i = src.indexOf(inicio);
  assert.ok(i >= 0, `falta: ${inicio}`);
  const j = src.indexOf("\nexport ", i + inicio.length);
  return src.slice(i, j < 0 ? undefined : j);
};

const cheia: Moldura = {
  parceiro: true,
  papeis: { papeis: ["morador", "parceiro"], gravado: null },
  avatar: { url: "https://x/a.webp" },
  favoritos: { ok: true, ids: ["f1"] },
};

test("a parte que veio na moldura serve sem nova ida ao servidor", async () => {
  let sozinha = 0;
  const conta = async () => { sozinha++; return false; };
  assert.equal(await parteDaMoldura(Promise.resolve(cheia), "parceiro", conta), true);
  assert.deepEqual(await parteDaMoldura(Promise.resolve(cheia), "avatar", async () => { sozinha++; return { url: null }; }), { url: "https://x/a.webp" });
  assert.equal(sozinha, 0);
});

test("valores vazios da moldura valem como resposta (sem sessão: null, false, sem foto)", async () => {
  const vazia: Moldura = { parceiro: false, papeis: null, avatar: { url: null }, favoritos: { ok: false, ids: [] } };
  let sozinha = 0;
  const nunca = async () => { sozinha++; throw new Error("não devia ler"); };
  assert.equal(await parteDaMoldura(Promise.resolve(vazia), "parceiro", nunca), false);
  assert.equal(await parteDaMoldura(Promise.resolve(vazia), "papeis", nunca), null);
  assert.deepEqual(await parteDaMoldura(Promise.resolve(vazia), "favoritos", nunca), { ok: false, ids: [] });
  assert.equal(sozinha, 0);
});

test("a parte que falhou no servidor é lida pela ação própria dela (a falha não fica guardada)", async () => {
  const semAvatar: Moldura = { ...cheia };
  delete semAvatar.avatar;
  let sozinha = 0;
  const r = await parteDaMoldura(Promise.resolve(semAvatar), "avatar", async () => { sozinha++; return { url: "nova" }; });
  assert.deepEqual(r, { url: "nova" });
  assert.equal(sozinha, 1);
});

test("a moldura inteira falhou (rede): quem pediu recebe o erro, sem quatro idas de reserva", async () => {
  let sozinha = 0;
  await assert.rejects(parteDaMoldura(Promise.reject(new Error("sem rede")), "parceiro", async () => { sozinha++; return true; }), /sem rede/);
  assert.equal(sozinha, 0);
});

test("montarMoldura: o que chegou entra, o que falhou fica de fora", () => {
  const ok = <T,>(value: T): PromiseSettledResult<T> => ({ status: "fulfilled", value });
  const falhou: PromiseSettledResult<never> = { status: "rejected", reason: new Error("x") };
  assert.deepEqual(montarMoldura(ok(true), ok(cheia.papeis ?? null), ok({ url: "https://x/a.webp" }), ok({ ok: true, ids: ["f1"] })), cheia);
  const m = montarMoldura(falhou, ok(null), falhou, ok({ ok: true, ids: [] }));
  assert.deepEqual(m, { papeis: null, favoritos: { ok: true, ids: [] } });
  assert.equal("parceiro" in m, false);
  assert.equal("avatar" in m, false);
});

test("servidor: lerMoldura lê as quatro partes em paralelo, com a parceria lida UMA vez para as duas que a usam", () => {
  const acoes = ler("../data/papel-actions.ts");
  const m = corpo(acoes, "export async function lerMoldura(): Promise<Moldura> {");
  assert.equal((m.match(/ehParceiroAprovado\(\)/g) ?? []).length, 1, "uma leitura da parceria");
  assert.match(m, /Promise\.allSettled\(\[\s*parceiro,\s*estadoCom\(parceiro\.catch\(\(\) => false\)\),\s*getMyAvatarUrl\(\),\s*mesclarFavoritosConvidado\(\[\]\),?\s*\]\)/);
  assert.match(m, /return montarMoldura\(/);
  // A regra dos papéis é a mesma da ação de sempre: estadoDosPapeis passa pelo mesmo estadoCom.
  const e = corpo(acoes, "export async function estadoDosPapeis(");
  assert.match(e, /return estadoCom\(ehParceiroAprovado\(\)\.catch\(\(\) => false\)\);/);
  assert.doesNotMatch(e, /from\("profiles"\)/);
  // Os favoritos só são LIDOS ([] = nada do aparelho a gravar): a mescla com pendentes continua na ação própria.
  assert.doesNotMatch(m, /mesclarFavoritosConvidado\((?!\[\]\))/);
});

test("cliente: uma leitura partilhada da moldura por conta e por abertura de tela, e cada leitura da casca deriva dela", () => {
  const casca = ler("./leituras-da-casca.ts");
  assert.match(casca, /leituraPartilhada\(`moldura:\$\{conta\}`, lerMoldura, PARTILHA_MS\)/);
  assert.match(casca, /parteDaMoldura\(molduraDe\(contaConhecida\), "parceiro", ehParceiroAprovado\)/);
  assert.match(casca, /parteDaMoldura\(molduraDe\(contaConhecida\), "avatar", getMyAvatarUrl\)/);
  assert.match(casca, /parteDaMoldura\(molduraDe\(contaConhecida\), "papeis", estadoDosPapeis\)/);
  assert.match(casca, /parteDaMoldura\(molduraDe\(contaConhecida\), "favoritos", \(\) => mesclarFavoritosConvidado\(\[\]\)\)/);
  // Nenhuma leitura própria das partes fica partilhada à parte (seria uma segunda ida ao abrir a tela).
  assert.doesNotMatch(casca, /leituraPartilhada\(`(parceiro|avatar):/);
  // Foto nova: a moldura guardada é esquecida (a leitura seguinte da foto vai ao servidor).
  assert.match(corpo(casca, "export function esquecerMeuAvatar("), /esquecerLeitura\(`moldura:\$\{contaAtual\(\)\}`\)/);
});

test("papéis: a 1.ª leitura vem da moldura; a troca de papel relê na ação própria (dado novo)", () => {
  const hook = ler("../../components/papel/use-troca-papel.ts");
  const p = corpo(hook, "export function usePapeisDaConta(");
  assert.match(p, /lerPapeisDaConta\(userId\)\.then\(aplicar\)/);
  assert.match(p, /const reler = \(\) => estadoDosPapeis\(\)\.then\(aplicar\)/);
  assert.match(p, /window\.addEventListener\(EVENTO_PAPEL, reler\)/);
  assert.match(p, /window\.removeEventListener\(EVENTO_PAPEL, reler\)/);
});

test("favoritos: sem nada guardado pelo convidado, a lista da conta vem da moldura; com pendentes, a mescla grava como antes", () => {
  const m = ler("../convidado/mesclar.ts");
  assert.match(m, /const r = await \(pendentes\.length\s*\?\s*a\.mesclarFavoritosConvidado\(pendentes\)\s*:\s*\(await import\("@\/lib\/sessao\/leituras-da-casca"\)\)\.lerFavoritosDaConta\(userId\)/);
  assert.match(m, /if \(r\.ok\) \{\s*useFavoritesStore\.getState\(\)\.concluirMescla\(userId, r\.ids\);/);
});
