/*
  E1368 (i) — ORDEM-DUET-2175 (09/12): nas páginas públicas de parceiros fica pública a versão de AVALIADOR; a versão de SERVIÇOS
  (limpeza, lavanderia, manutenção, montagem, mudança, fotografia) fica escondida por flag, sem apagar nada, pronta a voltar.
  Flag: NEXT_PUBLIC_PARCEIROS_SERVICOS_PUBLICO — desligada por omissão (só "on" liga). Com ela desligada:
    - /parceiros (a porta de serviços) leva à página do avaliador (redireccionamento temporário: a porta volta com a flag);
    - /parceiros/buscar, /parceiros/fotografos e /parceiros/[slug] (página pública de um parceiro de serviços) dão 404 — os dados
      seguem a flag (nem nome nem descrição nos metadados);
    - /parceiros/avaliadores continua pública e sem guarda.
  Roda: node --test src/lib/e1368-para-parceiros-avaliador.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { servicosPublicosLigados } from "./flags.ts";
import { saidaSemServicos } from "./parceiros/servicos-publicos-regra.ts";
import { ROTA_RECRUTAMENTO } from "./vistoria/entrada.ts";

const ler = (p: string) => readFileSync(new URL(`../../${p}`, import.meta.url), "utf8");
const PAGINAS_SERVICOS = {
  porta: "src/app/(public)/parceiros/page.tsx",
  buscar: "src/app/(public)/parceiros/buscar/page.tsx",
  fotografos: "src/app/(public)/parceiros/fotografos/page.tsx",
  parceiro: "src/app/(public)/parceiros/[slug]/page.tsx",
} as const;

test("F1: a flag só liga com \"on\" — por omissão, a versão de serviços está escondida", () => {
  for (const v of [undefined, "", "off", "ON", "1", "true", " on"]) assert.equal(servicosPublicosLigados(v), false, String(v));
  assert.equal(servicosPublicosLigados("on"), true);
  assert.match(ler("src/lib/flags.ts"), /servicosPublicosLigados\(valor: string \| undefined = process\.env\.NEXT_PUBLIC_PARCEIROS_SERVICOS_PUBLICO\)/);
});

test("F2: sem a flag, a porta de serviços leva ao avaliador e as outras páginas de serviços não existem", () => {
  assert.equal(ROTA_RECRUTAMENTO, "/parceiros/avaliadores");
  assert.deepEqual(saidaSemServicos("porta"), { tipo: "redirecionar", para: ROTA_RECRUTAMENTO });
  for (const p of ["buscar", "fotografos", "parceiro"] as const) assert.deepEqual(saidaSemServicos(p), { tipo: "nao-existe" }, p);
});

test("G1: cada página de serviços chama a guarda ANTES de ler dados ou desenhar (no topo do componente)", () => {
  for (const [nome, arq] of Object.entries(PAGINAS_SERVICOS)) {
    const src = ler(arq);
    const corpo = src.slice(src.indexOf("export default async function"));
    const primeiraLinha = corpo.split("\n")[1] ?? "";
    assert.match(primeiraLinha, new RegExp(`^\\s+exigirServicosPublicos\\("${nome}"\\);`), `${arq}: a guarda é a 1ª instrução`);
  }
});

test("G2: a página pública do parceiro também não vaza nos metadados (generateMetadata guarda primeiro)", () => {
  const src = ler(PAGINAS_SERVICOS.parceiro);
  const meta = src.slice(src.indexOf("export async function generateMetadata"));
  assert.match(meta.split("\n")[1] ?? "", /^\s+exigirServicosPublicos\("parceiro"\);/);
});

test("G3: a guarda decide pela flag e usa a regra (redirect temporário, nunca permanente; 404 pelo notFound)", () => {
  const src = ler("src/lib/parceiros/servicos-publicos.ts");
  assert.match(src, /if \(servicosPublicosLigados\(\)\) return;/);
  assert.match(src, /saidaSemServicos\(pagina\)/);
  assert.match(src, /redirect\(saida\.para\)/);
  assert.match(src, /notFound\(\)/);
  assert.doesNotMatch(src, /permanentRedirect/);
});

test("A1: a versão de avaliador fica pública — sem guarda e com o pedido de credenciamento", () => {
  const src = ler("src/app/(public)/parceiros/avaliadores/page.tsx");
  assert.doesNotMatch(src, /exigirServicosPublicos|servicosPublicosLigados|PARCEIROS_SERVICOS_PUBLICO/);
  assert.match(src, /const PEDIR = "\/dashboard\/parceiro\/avaliacao";/);
});

test("N1: nada se apaga — as páginas de serviços continuam no código, prontas a voltar com a flag", () => {
  for (const arq of Object.values(PAGINAS_SERVICOS)) assert.ok(ler(arq).length > 200, arq);
  assert.match(ler(PAGINAS_SERVICOS.porta), /<SejaParceiroForm/);
});
