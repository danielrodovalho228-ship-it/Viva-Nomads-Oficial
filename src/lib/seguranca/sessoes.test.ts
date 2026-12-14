/*
  Segurança F1b — Sessões e aparelhos (puro). Cada sessão aberta é uma entrada: o aparelho (do user agent), quando
  entrou, a última atividade. Este aparelho vem primeiro e não tem "Fechar" nem "Não fui eu".
  Roda: node --test --experimental-strip-types src/lib/seguranca/sessoes.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { HORAS_DO_ACESSO, aparelhoDoUserAgent, fechoConfirmado, sessoesDaResposta, linhaDaSessao, ordenarSessoes, quandoEmBrasilia, MSG_NAO_FUI_EU, TEXTOS_SESSOES, type SessaoDaConta } from "./sessoes.ts";

const s = (o: Partial<SessaoDaConta>): SessaoDaConta => ({
  id: "00000000-0000-4000-8000-000000000001",
  criadaEm: "2026-12-10T13:00:00Z",
  ultimaAtividade: "2026-12-12T15:30:00Z",
  userAgent: null,
  atual: false,
  ...o,
});

test("SA-1 o aparelho pelo user agent: navegador e sistema, em português", () => {
  assert.equal(aparelhoDoUserAgent("Mozilla/5.0 (Macintosh; Intel Mac OS X 14_1) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.1 Safari/605.1.15"), "Safari no Mac");
  assert.equal(aparelhoDoUserAgent("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36"), "Chrome no Windows");
  assert.equal(aparelhoDoUserAgent("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36 Edg/120.0"), "Edge no Windows");
  assert.equal(aparelhoDoUserAgent("Mozilla/5.0 (iPhone; CPU iPhone OS 17_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.1 Mobile/15E148 Safari/604.1"), "Safari no iPhone");
  assert.equal(aparelhoDoUserAgent("Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Mobile Safari/537.36"), "Chrome no Android");
  assert.equal(aparelhoDoUserAgent("Mozilla/5.0 (X11; Linux x86_64; rv:121.0) Gecko/20100101 Firefox/121.0"), "Firefox no Linux");
  assert.equal(aparelhoDoUserAgent("Mozilla/5.0 (iPad; CPU OS 17_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/120.0 Mobile/15E148 Safari/604.1"), "Chrome no iPad");
  // Sem user agent, ou desconhecido: não inventa.
  assert.equal(aparelhoDoUserAgent(null), "Aparelho não identificado");
  assert.equal(aparelhoDoUserAgent("curl/8.0"), "Aparelho não identificado");
  // Navegador conhecido, sistema não: também não inventa.
  assert.equal(aparelhoDoUserAgent("Mozilla/5.0 (PlayStation 5) Gecko/20100101 Firefox/121.0"), "Aparelho não identificado");
});

test("SA-2 a hora em Brasília, dd/mm/aaaa às hh:mm", () => {
  assert.equal(quandoEmBrasilia("2026-12-12T15:30:00Z"), "12/12/2026 às 12:30");
  assert.equal(quandoEmBrasilia("2026-12-13T02:05:00Z"), "12/12/2026 às 23:05");
  assert.equal(quandoEmBrasilia(null), null);
  assert.equal(quandoEmBrasilia("lixo"), null);
});

test("SA-3 a linha da sessão: este aparelho marcado; as outras com entrou e última atividade", () => {
  const ua = "Mozilla/5.0 (Windows NT 10.0) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36";
  assert.deepEqual(linhaDaSessao(s({ userAgent: ua, atual: true })), {
    titulo: "Chrome no Windows",
    marca: "Este aparelho",
    detalhe: "Entrou em 10/12/2026 às 10:00 · última atividade em 12/12/2026 às 12:30",
  });
  assert.deepEqual(linhaDaSessao(s({ userAgent: ua, ultimaAtividade: null })), {
    titulo: "Chrome no Windows",
    marca: null,
    detalhe: "Entrou em 10/12/2026 às 10:00",
  });
});

test("SA-4 a ordem: este aparelho primeiro; depois a atividade mais recente", () => {
  const a = s({ id: "a", ultimaAtividade: "2026-12-12T10:00:00Z" });
  const b = s({ id: "b", ultimaAtividade: "2026-12-12T18:00:00Z" });
  const c = s({ id: "c", ultimaAtividade: null, criadaEm: "2026-12-11T00:00:00Z" });
  const eu = s({ id: "eu", atual: true, ultimaAtividade: "2026-12-01T00:00:00Z" });
  assert.deepEqual(ordenarSessoes([a, c, eu, b]).map((x) => x.id), ["eu", "b", "a", "c"]);
  // Não muda a lista recebida.
  const l = [a, eu];
  ordenarSessoes(l);
  assert.deepEqual(l.map((x) => x.id), ["a", "eu"]);
});

test("SA-5 os textos dizem o limite verdadeiro: o aparelho fechado perde o acesso quando o acesso atual vence", () => {
  // A duração do acesso vem do jwt_expiry do Auth (supabase/config.toml), não de um número inventado.
  const cfg = readFileSync(new URL("../../../supabase/config.toml", import.meta.url), "utf8");
  const seg = Number(/\njwt_expiry = (\d+)/.exec(cfg)?.[1]);
  assert.equal(HORAS_DO_ACESSO * 3600, seg);
  assert.match(TEXTOS_SESSOES.limite, new RegExp(`até ${HORAS_DO_ACESSO} horas`));
  assert.equal(TEXTOS_SESSOES.titulo, "Sessões e aparelhos");
  assert.match(TEXTOS_SESSOES.explicacao, /sessões abertas/);
  assert.equal(TEXTOS_SESSOES.fechar, "Fechar");
  assert.equal(TEXTOS_SESSOES.naoFuiEu, "Não fui eu");
  assert.match(MSG_NAO_FUI_EU, /troque a senha/i);
});

// Pista 3 (#4716, A2): só um fecho que o banco confirmou (true, sem erro) vira "Sessão fechada".
test("SA-6 o fecho só vale com true do banco e sem erro", () => {
  assert.equal(fechoConfirmado({ data: true, error: null }), true);
  assert.equal(fechoConfirmado({ data: false, error: null }), false, "o banco não apagou nada");
  assert.equal(fechoConfirmado({ data: true, error: { message: "x" } }), false);
  assert.equal(fechoConfirmado({ data: null, error: null }), false);
  assert.equal(fechoConfirmado({ data: "true", error: null }), false);
  assert.equal(fechoConfirmado({ data: 1, error: null }), false);
});

// Pista 3 (#4716, A4 e A5): a lista só de um array, e "este aparelho" só com true.
test("SA-7 a lista vem só de um array, e atual só com true", () => {
  assert.equal(sessoesDaResposta(null), null);
  assert.equal(sessoesDaResposta({ id: "x" }), null);
  assert.equal(sessoesDaResposta("[]"), null);
  const l = sessoesDaResposta([
    { id: "a", criada_em: "2026-12-13T10:00:00Z", ultima_atividade: null, user_agent: null, atual: true },
    { id: "b", criada_em: "2026-12-13T11:00:00Z", ultima_atividade: "2026-12-13T12:00:00Z", user_agent: "UA", atual: "true" },
    { id: "c", criada_em: "2026-12-13T09:00:00Z", ultima_atividade: null, user_agent: 42, atual: 1 },
  ]);
  assert.deepEqual(l, [
    { id: "a", criadaEm: "2026-12-13T10:00:00Z", ultimaAtividade: null, userAgent: null, atual: true },
    { id: "b", criadaEm: "2026-12-13T11:00:00Z", ultimaAtividade: "2026-12-13T12:00:00Z", userAgent: "UA", atual: false },
    { id: "c", criadaEm: "2026-12-13T09:00:00Z", ultimaAtividade: null, userAgent: null, atual: false },
  ]);
});
