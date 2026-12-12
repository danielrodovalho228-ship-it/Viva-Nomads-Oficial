/*
  E1431 — o ecrã preso em "Analisando N fotos". A análise das fotos do cadastro nunca pode ficar a girar sem fim:
    D0 o DEFEITO, reproduzido com a sequência real (o efeito antigo da página, guardas copiadas tal como estavam em
       page.tsx: "iaEstado === 'analisando'" + "alive" na limpeza): 8 fotos → a análise começa → o envio de mais uma foto
       termina a meio → a execução antiga sai calada, a nova sai na guarda → fica "analisando" para sempre.
    C1 a mesma sequência no controlo novo: termina em "feita" (com o conjunto que analisou; a 9.ª foto é 1 troca, a
       tolerância de sempre), nunca presa;
    C2 o conjunto muda MUITO a meio (mais de 3 fotos): a análise recomeça com o conjunto atual e termina;
    C3 fotos retiradas a meio (abaixo do mínimo): a análise para e o ecrã sai de "analisando" (mostra quantas faltam);
    C4 uma análise que falha mostra o erro com o motivo (e o ecrã o botão "Tentar de novo"); tentar de novo analisa;
    C5 uma análise que não responde: ao fim do tempo máximo, erro com saída ("Tentar de novo"), nunca a girar;
    C6 a resposta de uma análise substituída ou depois de sair da página não muda nada;
    C7 a página usa o controlo (sem a guarda antiga) e o ecrã mostra "Tentar de novo" no erro.
  Roda: node --test src/lib/ai/analise-fotos-controle.test.ts
*/
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";
import { precisaReanalisar } from "./fotos-prompt.ts";
import { criarControleAnalise, TEMPO_MAX_ANALISE_MS, TEXTO_ANALISE_DEMOROU, type EstadoAnalise, type ResultadoAnalise } from "./analise-fotos-controle.ts";

const fotos = (n: number, de = 0) => Array.from({ length: n }, (_, i) => `https://fotos/f${de + i}.jpg`);
const LIBERADA = { liberada: true, ligada: true };
const esperar = () => new Promise((r) => setImmediate(r));

/** Uma análise controlada pelo teste: cada chamada fica pendente até o teste a resolver. */
function analisador() {
  const chamadas: { urls: string[]; sinal: AbortSignal; resolver: (r: ResultadoAnalise<string>) => void }[] = [];
  return {
    chamadas,
    analisar: (urls: string[], sinal: AbortSignal) => new Promise<ResultadoAnalise<string>>((resolver) => chamadas.push({ urls, sinal, resolver })),
  };
}

/** O ecrã: o estado visível, a falha, as fotos dadas por analisadas e as sugestões aplicadas. */
function ecra() {
  const t = { estado: "parada" as EstadoAnalise, falha: null as { motivo: string; texto: string } | null, analisadas: [] as string[], sugestoes: [] as string[], historico: [] as EstadoAnalise[] };
  return {
    t,
    ligacoes: {
      lerAnalisadas: () => t.analisadas,
      aoAnalisadas: (u: string[]) => (t.analisadas = u),
      aoSugestao: (s: string) => t.sugestoes.push(s),
      aoEstado: (e: EstadoAnalise, f: { motivo: string; texto: string } | null) => {
        t.estado = e;
        t.falha = f;
        t.historico.push(e);
      },
    },
  };
}

test("D0 — o defeito, reproduzido: o efeito antigo fica em \"analisando\" para sempre quando uma foto chega a meio", async () => {
  // Réplica fiel do useEffect antigo (page.tsx, origin/main 1ca2bfda4): deps [fotosKey, …]; o corpo sai se
  // iaEstado === "analisando"; a limpeza põe alive = false; a execução antiga sai calada em "if (!alive) return".
  const a = analisador();
  let iaEstado: EstadoAnalise = "parada";
  let iaAnalisadas: string[] = [];
  let limpeza: (() => void) | null = null;
  const efeito = (fotosUrls: string[]) => {
    limpeza?.(); // o React limpa o efeito anterior antes de correr o novo
    if (iaEstado === "analisando") {
      limpeza = null;
      return;
    }
    if (!precisaReanalisar(iaAnalisadas, fotosUrls)) {
      limpeza = null;
      return;
    }
    let alive = true;
    void (async () => {
      iaEstado = "analisando";
      if (!alive) return;
      iaAnalisadas = fotosUrls;
      const r = await a.analisar(fotosUrls, new AbortController().signal);
      if (!alive) return;
      iaEstado = r.ok ? "feita" : "erro";
    })();
    limpeza = () => {
      alive = false;
    };
  };
  efeito(fotos(8)); // o envio terminou: 8 fotos, a análise começa
  await esperar();
  assert.equal(iaEstado, "analisando");
  efeito(fotos(9)); // a 9.ª foto termina de subir a meio da análise
  a.chamadas[0].resolver({ ok: true, sugestao: "s", escolhidas: fotos(6) }); // a resposta chega
  await esperar();
  assert.equal(a.chamadas.length, 1, "ninguém chamou a análise de novo");
  assert.equal(iaEstado, "analisando", "o DEFEITO: preso, sem erro e sem \"Tentar de novo\"");
});

test("C1 — a mesma sequência no controlo novo: termina em \"feita\", nunca presa", async () => {
  const a = analisador();
  const e = ecra();
  const c = criarControleAnalise({ ...e.ligacoes, analisar: a.analisar });
  c.pedir(fotos(8), LIBERADA);
  assert.equal(e.t.estado, "analisando");
  c.pedir(fotos(9), LIBERADA); // 1 foto nova: a análise em curso continua (a tolerância de sempre, até 3 trocas)
  assert.equal(a.chamadas.length, 1);
  a.chamadas[0].resolver({ ok: true, sugestao: "sugestão das 8", escolhidas: fotos(6) });
  await esperar();
  assert.equal(e.t.estado, "feita");
  assert.deepEqual(e.t.sugestoes, ["sugestão das 8"]);
  assert.deepEqual(e.t.analisadas, fotos(8));
  c.pedir(fotos(9), LIBERADA); // e depois não analisa de novo por 1 foto
  assert.equal(a.chamadas.length, 1);
});

test("C2 — o conjunto muda muito a meio: recomeça com o conjunto atual e termina; a resposta antiga não conta", async () => {
  const a = analisador();
  const e = ecra();
  const c = criarControleAnalise({ ...e.ligacoes, analisar: a.analisar });
  c.pedir(fotos(8), LIBERADA);
  const novas = fotos(8, 100); // 8 fotos outras
  c.pedir(novas, LIBERADA);
  assert.equal(a.chamadas.length, 2, "recomeçou com o conjunto atual");
  assert.deepEqual(a.chamadas[1].urls, novas);
  assert.equal(a.chamadas[0].sinal.aborted, true, "a análise antiga foi cancelada");
  a.chamadas[0].resolver({ ok: true, sugestao: "velha", escolhidas: [] });
  await esperar();
  assert.equal(e.t.estado, "analisando", "a resposta da análise substituída não muda o ecrã");
  a.chamadas[1].resolver({ ok: true, sugestao: "nova", escolhidas: [] });
  await esperar();
  assert.equal(e.t.estado, "feita");
  assert.deepEqual(e.t.sugestoes, ["nova"]);
  assert.deepEqual(e.t.analisadas, novas);
});

test("C3 — fotos retiradas a meio (abaixo do mínimo): a análise para e o ecrã sai de \"analisando\"", async () => {
  const a = analisador();
  const e = ecra();
  const c = criarControleAnalise({ ...e.ligacoes, analisar: a.analisar });
  c.pedir(fotos(8), LIBERADA);
  c.pedir(fotos(5), { liberada: false, ligada: true });
  assert.equal(e.t.estado, "parada", "fora de \"analisando\": o ecrã diz quantas fotos faltam");
  assert.equal(a.chamadas[0].sinal.aborted, true);
  a.chamadas[0].resolver({ ok: true, sugestao: "tarde", escolhidas: [] });
  await esperar();
  assert.equal(e.t.estado, "parada");
  assert.deepEqual(e.t.sugestoes, []);
  c.pedir(fotos(8), LIBERADA); // voltou ao mínimo: analisa de novo e termina
  a.chamadas[1].resolver({ ok: true, sugestao: "de novo", escolhidas: [] });
  await esperar();
  assert.equal(e.t.estado, "feita");
});

test("C4 — uma análise que falha mostra o erro com o motivo; \"Tentar de novo\" analisa outra vez e termina", async () => {
  const a = analisador();
  const e = ecra();
  e.t.analisadas = fotos(8, 90); // um conjunto analisado antes: a falha do conjunto novo não o pode deixar valer
  const c = criarControleAnalise({ ...e.ligacoes, analisar: a.analisar });
  c.pedir(fotos(8), LIBERADA);
  a.chamadas[0].resolver({ ok: false, motivo: "indisponivel", texto: "Leitura indisponível agora — tente de novo em alguns minutos." });
  await esperar();
  assert.equal(e.t.estado, "erro");
  assert.deepEqual(e.t.falha, { motivo: "indisponivel", texto: "Leitura indisponível agora — tente de novo em alguns minutos." });
  assert.deepEqual(e.t.analisadas, [], "a falha não dá as fotos por analisadas");
  c.tentarDeNovo(fotos(8), LIBERADA);
  assert.equal(e.t.estado, "analisando");
  a.chamadas[1].resolver({ ok: true, sugestao: "ok", escolhidas: [] });
  await esperar();
  assert.equal(e.t.estado, "feita");
  // Uma exceção (rede caiu) também termina em erro, nunca a girar.
  c.tentarDeNovo(fotos(8), LIBERADA);
  const c2 = criarControleAnalise({ ...e.ligacoes, analisar: () => Promise.reject(new Error("rede")) });
  c2.pedir(fotos(8, 50), LIBERADA);
  await esperar();
  assert.equal(e.t.estado, "erro");
  assert.equal(e.t.falha?.motivo, "indisponivel");
  // A IA desligada no servidor: erro "desligada", sem chamar a análise.
  const e3 = ecra();
  const a3 = analisador();
  criarControleAnalise({ ...e3.ligacoes, analisar: a3.analisar }).pedir(fotos(8), { liberada: true, ligada: false });
  assert.equal(e3.t.estado, "erro");
  assert.equal(e3.t.falha?.motivo, "desligada");
  assert.equal(a3.chamadas.length, 0);
});

test("C5 — uma análise que não responde: ao fim do tempo máximo, erro com saída, nunca a girar", async () => {
  const a = analisador();
  const e = ecra();
  const timers: { fn: () => void; ms: number; vivo: boolean }[] = [];
  const relogio = { definir: (fn: () => void, ms: number) => (timers.push({ fn, ms, vivo: true }), timers.length - 1), limpar: (id: unknown) => typeof id === "number" && timers[id] && (timers[id].vivo = false) };
  const c = criarControleAnalise({ ...e.ligacoes, analisar: a.analisar, relogio });
  c.pedir(fotos(8), LIBERADA);
  assert.equal(timers.length, 1);
  assert.equal(timers[0].ms, TEMPO_MAX_ANALISE_MS);
  assert.ok(TEMPO_MAX_ANALISE_MS <= 90_000, "o tempo máximo cabe numa espera razoável");
  timers[0].fn(); // o tempo acabou e a análise não respondeu
  await esperar();
  assert.equal(e.t.estado, "erro");
  assert.deepEqual(e.t.falha, { motivo: "indisponivel", texto: TEXTO_ANALISE_DEMOROU });
  assert.equal(a.chamadas[0].sinal.aborted, true, "o pedido pendurado é cancelado");
  a.chamadas[0].resolver({ ok: true, sugestao: "tarde demais", escolhidas: [] });
  await esperar();
  assert.equal(e.t.estado, "erro", "a resposta atrasada não muda o ecrã");
  // A análise que responde a tempo desliga o relógio.
  c.tentarDeNovo(fotos(8), LIBERADA);
  a.chamadas[1].resolver({ ok: true, sugestao: "ok", escolhidas: [] });
  await esperar();
  assert.equal(timers[1].vivo, false);
});

test("C6 — depois de sair da página, nada muda; e, em qualquer sequência, \"analisando\" termina sempre", async () => {
  const a = analisador();
  const e = ecra();
  const c = criarControleAnalise({ ...e.ligacoes, analisar: a.analisar });
  c.pedir(fotos(8), LIBERADA);
  c.desligar();
  assert.equal(a.chamadas[0].sinal.aborted, true);
  const antes = e.t.historico.length;
  a.chamadas[0].resolver({ ok: true, sugestao: "x", escolhidas: [] });
  await esperar();
  assert.equal(e.t.historico.length, antes);
  c.pedir(fotos(8, 10), LIBERADA);
  assert.equal(a.chamadas.length, 1, "desligado não analisa");

  // Varredura: sequências de trocas a meio; resolvendo as análises pendentes, o estado final nunca é "analisando".
  for (const passos of [[8, 9, 10], [8, 8, 5, 8], [8, 12, 4], [8, 16, 16, 9]]) {
    const a2 = analisador();
    const e2 = ecra();
    const c2 = criarControleAnalise({ ...e2.ligacoes, analisar: a2.analisar });
    passos.forEach((n, i) => c2.pedir(fotos(n, i % 2 ? 40 : 0), { liberada: n >= 8, ligada: true }));
    for (const ch of a2.chamadas) ch.resolver({ ok: true, sugestao: "s", escolhidas: [] });
    await esperar();
    assert.notEqual(e2.t.estado, "analisando", `passos ${passos.join(",")}`);
  }
});

test("C7 — a página usa o controlo, sem a guarda antiga; o ecrã de erro tem \"Tentar de novo\"", () => {
  const pagina = fonteSemComentarios(readFileSync("src/app/(dashboard)/dashboard/imoveis/novo/page.tsx", "utf8"));
  assert.doesNotMatch(pagina, /iaEstado === "analisando"\) return/, "a guarda que prendia saiu");
  assert.match(pagina, /criarControleAnalise</);
  assert.match(pagina, /controleIa\.current\?\.pedir\(fotosUrls, \{ liberada: iaFotosLiberada\(fotosUrls\.length\), ligada: iaLigada \}\)/);
  assert.match(pagina, /controleIa\.current\?\.tentarDeNovo\(fotosUrls, \{ liberada: iaFotosLiberada\(fotosUrls\.length\), ligada: iaLigada \}\)/);
  assert.match(pagina, /signal: sinal/, "o pedido à rota é cancelável");
  assert.match(pagina, /return \(\) => c\.desligar\(\);/);
  const etapa = fonteSemComentarios(readFileSync("src/app/(dashboard)/dashboard/imoveis/novo/etapa-fotos.tsx", "utf8"));
  assert.match(etapa, /iaEstado === "erro" && iaFalha \? \(\s*<FalhaIa falha=\{iaFalha\} onTentarDeNovo=\{onTentarDeNovo\} \/>/);
  assert.match(etapa, /data-testid="ia-fotos-tentar-de-novo"/);
});

test("C8 — os textos das falhas são os de sempre (MENSAGEM_FALHA_IA), sem puxar o SDK para o controlo", async () => {
  const { MENSAGEM_FALHA_IA } = await import("./falha-ia.ts");
  const { TEXTOS_FALHA_ANALISE } = await import("./analise-fotos-controle.ts");
  assert.deepEqual(TEXTOS_FALHA_ANALISE, MENSAGEM_FALHA_IA);
  assert.doesNotMatch(readFileSync("src/lib/ai/analise-fotos-controle.ts", "utf8"), /@anthropic-ai|from "\.\/falha-ia/);
});

// Mutantes do controle (Pista 3, #4569): três sobreviveram na 1.ª rodada. M7 e M9 ganham uma trava cada; M5 é equivalente
// (desligar() chama sempre cancelar(), que muda a vez: "minha !== vez" já cala a resposta de depois de sair).
test("C9 — a falha sem texto mostra o texto do motivo (o de MENSAGEM_FALHA_IA), nunca uma linha vazia", async () => {
  const { TEXTOS_FALHA_ANALISE } = await import("./analise-fotos-controle.ts");
  const a = analisador();
  const e = ecra();
  const c = criarControleAnalise({ ...e.ligacoes, analisar: a.analisar });
  c.pedir(fotos(8), LIBERADA);
  a.chamadas[0].resolver({ ok: false, motivo: "limite" });
  await esperar();
  assert.deepEqual(e.t.falha, { motivo: "limite", texto: TEXTOS_FALHA_ANALISE.limite });
  const e2 = ecra();
  criarControleAnalise({ ...e2.ligacoes, analisar: analisador().analisar }).pedir(fotos(8), { liberada: true, ligada: false });
  assert.deepEqual(e2.t.falha, { motivo: "desligada", texto: TEXTOS_FALHA_ANALISE.desligada });
});

test("C10 — \"Tentar de novo\" com as fotos abaixo do mínimo não analisa: cancela a em curso e o ecrã sai de \"analisando\"", async () => {
  const a = analisador();
  const e = ecra();
  const c = criarControleAnalise({ ...e.ligacoes, analisar: a.analisar });
  c.pedir(fotos(8), LIBERADA);
  c.tentarDeNovo(fotos(5), { liberada: false, ligada: true });
  assert.equal(a.chamadas.length, 1, "nenhuma análise nova abaixo do mínimo");
  assert.equal(a.chamadas[0].sinal.aborted, true, "a em curso é cancelada");
  assert.equal(e.t.estado, "parada");
});

test("C11 — o E2E t2431 usa os mesmos tempo máximo e texto do controlo (literais, para correr também sobre o código antigo)", () => {
  const spec = readFileSync(new URL("../../../tests/e2e/specs/t2431-e1431-analise-nao-prende.spec.ts", import.meta.url), "utf8");
  assert.match(spec, new RegExp(`const TEMPO_MAX_ANALISE_MS = ${String(TEMPO_MAX_ANALISE_MS).replace(/\B(?=(\d{3})+$)/g, "_")};`));
  assert.ok(spec.includes(`const TEXTO_ANALISE_DEMOROU = "${TEXTO_ANALISE_DEMOROU}";`));
  assert.doesNotMatch(spec, /from "[^"]*analise-fotos-controle"/, "a spec não importa o controlo novo");
  assert.match(spec, /return new Promise<void>\(\(\) => \{\}\); \/\/ nunca responde/, "o caso 3 retém a análise para sempre");
});
