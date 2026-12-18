import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { aplicadorDePapeis, montarMoldura, parteDaMoldura, type Moldura } from "./moldura.ts";

/**
 * Desempenho, parte 2 — a moldura do painel numa leitura só.
 *
 * Medido no laboratório local em 18/12/2026 (main 0c573e66e, morador, 390 px): ao abrir /dashboard/mensagens saíam
 * 8 ações de servidor, uma atrás da outra (o Next manda as ações de cada cliente em fila), de 110 a 180 ms cada:
 * ehParceiroAprovado ×2, estadoDosPapeis ×2, getMyAvatarUrl e mesclarFavoritosConvidado, mais as da própria tela.
 * As quatro da moldura passam a uma ida só (lerMoldura), repartida por todos os componentes da casca.
 *
 * Remordida da Pista 3 (#4865, comentário 7829261403): a moldura não leva os papéis. Ler os papéis custa cerca de 11
 * consultas (fatosDaConta + profiles), e a foto da moldura é pedida também pelo cabeçalho público, em todas as páginas
 * públicas com a conta entrada. Os papéis têm a sua leitura partilhada, só para quem os pede (usePapeisDaConta).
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
  const vazia: Moldura = { parceiro: false, avatar: { url: null }, favoritos: { ok: false, ids: [] } };
  let sozinha = 0;
  const nunca = async () => { sozinha++; throw new Error("não devia ler"); };
  assert.equal(await parteDaMoldura(Promise.resolve(vazia), "parceiro", nunca), false);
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
  assert.deepEqual(montarMoldura(ok(true), ok({ url: "https://x/a.webp" }), ok({ ok: true, ids: ["f1"] })), cheia);
  const m = montarMoldura(falhou, falhou, ok({ ok: true, ids: [] }));
  assert.deepEqual(m, { favoritos: { ok: true, ids: [] } });
  assert.equal("parceiro" in m, false);
  assert.equal("avatar" in m, false);
});

test("servidor: lerMoldura lê só as três partes baratas em paralelo (parceria, foto, favoritos); os papéis NÃO", () => {
  const acoes = ler("../data/papel-actions.ts");
  const m = corpo(acoes, "export async function lerMoldura(): Promise<Moldura> {");
  assert.match(m, /Promise\.allSettled\(\[\s*ehParceiroAprovado\(\),\s*getMyAvatarUrl\(\),\s*mesclarFavoritosConvidado\(\[\]\),?\s*\]\)/);
  assert.match(m, /return montarMoldura\(/);
  // Remordida (#4865): nada dos papéis na moldura (fatosDaConta + profiles, ~11 consultas), que as páginas públicas pagariam.
  assert.doesNotMatch(m, /estado|fatosDaConta|profiles|papeisDaConta/);
  // Os favoritos só são LIDOS ([] = nada do aparelho a gravar): a mescla com pendentes continua na ação própria.
  assert.doesNotMatch(m, /mesclarFavoritosConvidado\((?!\[\]\))/);
  // A ação dos papéis volta a ser a de sempre, inteira (sem moldura).
  assert.match(corpo(acoes, "export async function estadoDosPapeis("), /ehParceiroAprovado\(\)\.catch\(\(\) => false\),\s*supabase\.from\("profiles"\)\.select\("papel_ativo"\)/);
});

test("papéis: leitura partilhada própria, só para quem os pede; a foto e a parceria não a disparam", () => {
  const casca = ler("./leituras-da-casca.ts");
  assert.match(corpo(casca, "export function lerPapeisDaConta("), /leituraPartilhada\(`papeis:\$\{conta\}`, estadoDosPapeis, PARTILHA_MS\)/);
  for (const f of ["export function lerMeuAvatar(", "export function lerParceiroAprovado(", "export function lerFavoritosDaConta("]) {
    const c = corpo(casca, f);
    assert.doesNotMatch(c.slice(0, c.indexOf("\n}") + 2), /estadoDosPapeis|lerPapeisDaConta|papeis:/, f);
  }
  // Quem pede os papéis: só o usePapeisDaConta (o cabeçalho público lê a foto e a parceria, nunca os papéis).
  const quem = ["../../components/menu-unico/cabecalho-publico.tsx", "../../components/layout/navbar.tsx", "../../components/layout/dashboard-shell.tsx"];
  for (const f of quem) assert.doesNotMatch(ler(f), /lerPapeisDaConta|estadoDosPapeis|usePapeisDaConta/, f);
});

test("Q4: a leitura dos papéis que chega depois de desmontar (ou de trocar de conta) não grava nada", () => {
  const gravados: string[][] = [];
  let viva = true;
  const aplicar = aplicadorDePapeis(() => viva, (p) => gravados.push(p));
  aplicar({ papeis: ["morador"], gravado: null });
  aplicar(null); // sem sessão: nada a gravar
  viva = false; // a tela desmontou / a conta mudou (o efeito do userId anterior foi limpo)
  aplicar({ papeis: ["morador", "parceiro"], gravado: "parceiro" });
  assert.deepEqual(gravados, [["morador"]]);
  // E o hook usa-o com a guarda do efeito (vivo), na 1.ª leitura e na releitura da troca de papel.
  const p = corpo(ler("../../components/papel/use-troca-papel.ts"), "export function usePapeisDaConta(");
  assert.match(p, /const aplicar = aplicadorDePapeis\(\(\) => vivo, setPapeis\);/);
  assert.match(p, /return \(\) => \{\s*vivo = false;/);
});

test("cliente: uma leitura partilhada da moldura por conta e por abertura de tela, e cada leitura da casca deriva dela", () => {
  const casca = ler("./leituras-da-casca.ts");
  assert.match(casca, /leituraPartilhada\(`moldura:\$\{conta\}`, lerMoldura, PARTILHA_MS\)/);
  assert.match(casca, /parteDaMoldura\(molduraDe\(contaConhecida\), "parceiro", ehParceiroAprovado\)/);
  assert.match(casca, /parteDaMoldura\(molduraDe\(contaConhecida\), "avatar", getMyAvatarUrl\)/);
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
