/*
  Fecho da Pista 3 (mordida do PR 4296, E1273, cabeça 7c3b668f2): três fugas (F-V, F-D, F-C).
  F-V: a varredura dos prazos corre na resolução (depois de o estado mudar).
  F-D: o evento grava o estado REAL de onde o chamado sai (um chamado reaberto, em_andamento, não vira "aguardando").
  (O F-N da denúncia de nota é reescrito pela Pista 3 na cabeça nova, com a correção da ORDEM-DUET 1579.)
  F-C: resolverChamadoPelaDecisao só é chamada pelas três decisões — nenhum outro caminho (a resposta da pessoa, a resposta
       normal da equipe) resolve o chamado por ela.
  Roda: node --test src/lib/atendimento/fecho-4296.test.ts
*/
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { criarBanco } from "../testes/banco-falso.ts";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";
import { resolverChamadoPelaDecisao } from "./resolver-chamado.ts";

const CH = "11111111-1111-4111-8111-111111111111";
const EQUIPE = "22222222-2222-4222-8222-222222222222";

test("F-V: a resolução corre a varredura dos prazos, uma vez, depois de o chamado ficar resolvido", async () => {
  const db = criarBanco({ chamados: [{ id: CH, status: "aguardando_usuario", resolvido_em: null }], chamado_eventos: [] });
  const vistas: string[] = [];
  const admin = { ...db.admin, rpc: (nome: string, args?: Record<string, unknown>) => (vistas.push(`${nome}:${db.banco.chamados[0].status}`), db.admin.rpc(nome, args)) };
  await resolverChamadoPelaDecisao(admin, { chamadoId: CH, autorId: EQUIPE, detalhe: "x" });
  // ASSERÇÃO ALTERADA (Central, fatia 2a): a resolução passa pela função resolver_atendimento (0411, o registo de acções
  // e a mudança na mesma transação); a varredura dos prazos continua uma vez só, depois de o chamado ficar resolvido.
  assert.deepEqual(vistas, ["resolver_atendimento:aguardando_usuario", "atendimento_varrer_prazos:resolvido"]);
});

test("F-D: o evento grava de onde o chamado sai (em_andamento → resolvido)", async () => {
  const db = criarBanco({ chamados: [{ id: CH, status: "em_andamento", resolvido_em: null }], chamado_eventos: [] });
  await resolverChamadoPelaDecisao(db.admin, { chamadoId: CH, autorId: EQUIPE, detalhe: "x" });
  assert.deepEqual(db.banco.chamado_eventos.map((e) => [e.de, e.para]), [["em_andamento", "resolvido"]]);
});

const fonte = (f: string) => fonteSemComentarios(readFileSync(f, "utf8"));

test("F-C: resolverChamadoPelaDecisao só é chamada nos ficheiros das três decisões (anulação, devolução, denúncia de nota)", () => {
  const achadas: string[] = [];
  const anda = (d: string) => {
    for (const f of readdirSync(d)) {
      const p = join(d, f);
      if (statSync(p).isDirectory()) anda(p);
      else if (/\.(ts|tsx|js|mjs)$/.test(f) && !/\.test\.tsx?$/.test(f) && p !== join("src", "lib", "atendimento", "resolver-chamado.ts"))
        for (const m of fonte(p).matchAll(/\bresolverChamadoPelaDecisao\s*\(/g)) achadas.push(`${p}:${m.index}`.replace(/:\d+$/, ""));
    }
  };
  anda("src");
  // Por ficheiro (a denúncia pode chamá-la em mais de um ramo da mesma decisão — ORDEM-DUET 1579).
  assert.deepEqual([...new Set(achadas)].sort(), ["src/lib/data/anulacao-actions.ts", "src/lib/data/devolucao-caucao-actions.ts", "src/lib/parceiros/admin-actions.ts"]);
});
