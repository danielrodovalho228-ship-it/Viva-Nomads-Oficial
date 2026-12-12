/*
  E1431 — mordida da Pista 3 no #4569 (cabeça 08664bf20). Mata dois sobreviventes do controlo da análise:
   K8 — sem "emCurso = null" ao terminar, a análise acabada continuava "em curso": tirar fotos abaixo do mínimo depois
        de "feita" punha o ecrã em "parada" (e usava as fotos da análise acabada como base da comparação);
   K9 — sem a guarda "desligado" no "Tentar de novo", um clique depois de sair da página pedia uma análise nova.
  Roda: node --test src/lib/ai/e1431-controle-pista3.test.ts
*/
import assert from "node:assert/strict";
import { test } from "node:test";
import { criarControleAnalise, type EstadoAnalise, type ResultadoAnalise } from "./analise-fotos-controle.ts";

const fotos = (n: number, de = 0) => Array.from({ length: n }, (_, i) => `https://fotos/f${de + i}.jpg`);
const LIBERADA = { liberada: true, ligada: true };
const esperar = () => new Promise((r) => setImmediate(r));

function analisador() {
  const chamadas: { urls: string[]; sinal: AbortSignal; resolver: (r: ResultadoAnalise<string>) => void }[] = [];
  return { chamadas, analisar: (urls: string[], sinal: AbortSignal) => new Promise<ResultadoAnalise<string>>((resolver) => chamadas.push({ urls, sinal, resolver })) };
}

function ecra() {
  const t = { estado: "parada" as EstadoAnalise, analisadas: [] as string[], historico: [] as EstadoAnalise[] };
  return {
    t,
    ligacoes: {
      lerAnalisadas: () => t.analisadas,
      aoAnalisadas: (u: string[]) => (t.analisadas = u),
      aoSugestao: () => {},
      aoEstado: (e: EstadoAnalise) => {
        t.estado = e;
        t.historico.push(e);
      },
    },
  };
}

test("P3-K8 — análise acabada não fica \"em curso\": abaixo do mínimo depois de \"feita\", o ecrã continua em \"feita\"", async () => {
  const a = analisador();
  const e = ecra();
  const c = criarControleAnalise({ ...e.ligacoes, analisar: a.analisar });
  c.pedir(fotos(8), LIBERADA);
  a.chamadas[0].resolver({ ok: true, sugestao: "s", escolhidas: [] } as unknown as ResultadoAnalise<string>);
  await esperar();
  assert.equal(e.t.estado, "feita");
  c.pedir(fotos(5), { liberada: false, ligada: true });
  assert.equal(e.t.estado, "feita", "nada em curso: nada a parar");
  assert.deepEqual(e.t.historico, ["analisando", "feita"]);
});

test("P3-K8 — depois de \"feita\", a base da comparação são as fotos analisadas, não a análise acabada", async () => {
  const a = analisador();
  const e = ecra();
  const c = criarControleAnalise({ ...e.ligacoes, analisar: a.analisar });
  c.pedir(fotos(8), LIBERADA);
  a.chamadas[0].resolver({ ok: true, sugestao: "s", escolhidas: [] } as unknown as ResultadoAnalise<string>);
  await esperar();
  e.t.analisadas = fotos(8, 100); // o ecrã trocou as analisadas (ex.: rascunho recarregado)
  c.pedir(fotos(8), LIBERADA);
  assert.equal(a.chamadas.length, 2, "compara com o que o ecrã diz analisado");
});

test("P3-K9 — \"Tentar de novo\" depois de sair da página não pede análise nem muda o ecrã", () => {
  const a = analisador();
  const e = ecra();
  const c = criarControleAnalise({ ...e.ligacoes, analisar: a.analisar });
  c.desligar();
  c.tentarDeNovo(fotos(8), LIBERADA);
  c.tentarDeNovo(fotos(5), { liberada: false, ligada: true });
  assert.equal(a.chamadas.length, 0);
  assert.deepEqual(e.t.historico, []);
});
