/*
  E1243 reaberto (ORDEM-DUET 1462 e 1466): a forma /ajuda/chamado-VN-… (o "link do e-mail" do registo da passagem de
  27/11, com 404 nas três condições) não é um tema da ajuda — /ajuda/[tema] tem dynamicParams = false e dava 404 antes
  de qualquer código. O next.config passa-a para a rota que existe, com o número; o resto de /ajuda/* não muda.
  Usa o casador de rotas do próprio Next (o molde de www-well-known.test.ts).
  Roda: node --test src/config/e1243-chamado-forma-antiga.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { getPathMatch } = require("next/dist/shared/lib/router/utils/path-match");

type Redirect = { source: string; destination: string; has?: unknown[]; missing?: unknown[]; permanent?: boolean };

async function destino(caminho: string): Promise<{ para: string; permanente: boolean | undefined } | null> {
  const m = await import("../../next.config.ts");
  const lista: Redirect[] = await m.default.redirects!();
  for (const r of lista.filter((x) => !x.has && !x.missing)) {
    const p = getPathMatch(r.source, { strict: true, removeUnnamedParams: true, regexModifier: (s: string) => s })(caminho) as Record<string, string> | false;
    if (p) return { para: r.destination.replace(/:(\w+)/g, (_, k: string) => p[k] ?? `:${k}`), permanente: r.permanent };
  }
  return null;
}

test("/ajuda/chamado-VN-000110 vai à rota que existe, com o número (308)", async () => {
  assert.deepEqual(await destino("/ajuda/chamado-VN-000110"), { para: "/ajuda/fale-com-a-viva?chamado=VN-000110", permanente: true });
  assert.deepEqual(await destino("/ajuda/chamado-VN-1"), { para: "/ajuda/fale-com-a-viva?chamado=VN-1", permanente: true });
});

test("o resto de /ajuda/* não muda: os temas, o atendimento, e o que não é um número de chamado", async () => {
  for (const c of ["/ajuda/fale-com-a-viva", "/ajuda/conta", "/ajuda/chamado-", "/ajuda/chamado-VN-", "/ajuda/chamado-abc", "/ajuda/chamado-VN-12x"]) assert.equal(await destino(c), null, c);
});
