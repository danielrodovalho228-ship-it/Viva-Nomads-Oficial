/*
  Reativação de anúncio pausado (defeito): reativar só avisava as buscas guardadas — os pedidos de moradia que o anúncio
  atende ficavam sem aviso, embora a publicação avise os dois. Agora a reativação dispara o MESMO caminho da publicação
  (avisarPedidosDoImovel e avisarBuscasDoImovel), e a fila dos proativos não avisa o mesmo morador do mesmo anúncio duas
  vezes em 30 dias, seja pelo pedido (pedido_imovel_novo), seja pela busca guardada (saved_search_match).
  Corre a fila REAL com um Supabase em memória (harness ../anuncio/adequacao-harness/loader.mjs).
  Roda: node --test src/lib/notifications/reativacao-aviso-30-dias.test.ts
*/
import { register } from "node:module";
import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

register("../anuncio/adequacao-harness/loader.mjs", import.meta.url);
(globalThis as Record<string, unknown>).__ADQ = { sb: null, avisos: [] };
const { enfileirarProativo } = await import("./proativos-servidor.ts");
const { JANELA_AVISO_IMOVEL_DIAS } = await import("./proativos.ts");

type Linha = Record<string, unknown>;
const MORADOR = "22222222-0000-4000-8000-000000000002";
const OUTRO = "33333333-0000-4000-8000-000000000003";
const IMOVEL = "44444444-0000-4000-8000-000000000004";
const OUTRO_IMOVEL = "55555555-0000-4000-8000-000000000005";
const dias = (n: number) => new Date(Date.now() - n * 86_400_000).toISOString();

let fila: Linha[];
let inseridos: Linha[];
let leituraFalha: boolean;
let leituras: number;

function admin(): never {
  return {
    from(tabela: string) {
      assert.equal(tabela, "emails_proativos");
      const filtros: ((r: Linha) => boolean)[] = [];
      const q: Record<string, unknown> = {};
      q.select = () => q;
      q.limit = () => q;
      q.eq = (c: string, v: unknown) => (filtros.push((r) => r[c] === v), q);
      q.in = (c: string, v: unknown[]) => (filtros.push((r) => v.includes(r[c])), q);
      q.gte = (c: string, v: string) => (filtros.push((r) => String(r[c]) >= v), q);
      q.is = (c: string, v: unknown) => (filtros.push((r) => (r[c] ?? null) === v), q);
      q.insert = async (l: Linha) => {
        if (fila.some((r) => r.chave === l.chave)) return { error: { code: "23505", message: "duplicado" } };
        inseridos.push(l);
        fila.push({ ...l, criado_em: new Date().toISOString(), descartado_em: null });
        return { error: null };
      };
      q.then = (ok: (r: unknown) => unknown) => {
        leituras++;
        return Promise.resolve(leituraFalha ? { data: null, error: { message: "fora do ar" } } : { data: fila.filter((r) => filtros.every((f) => f(r))), error: null }).then(ok);
      };
      return q;
    },
  } as never;
}

beforeEach(() => {
  fila = [];
  inseridos = [];
  leituraFalha = false;
  leituras = 0;
});

const pedido = (usuarioId = MORADOR, refId = IMOVEL) => enfileirarProativo(admin(), { usuarioId, evento: "pedido_imovel_novo", refId, extra: { pedido_id: "p1" } });
const busca = (usuarioId = MORADOR, refId = IMOVEL) => enfileirarProativo(admin(), { usuarioId, evento: "saved_search_match", refId, extra: { busca_id: "b1" } });
const jaNaFila = (evento: string, criado: string, extra: Linha = {}) =>
  fila.push({ usuario_id: MORADOR, evento, ref_id: IMOVEL, chave: `antigo:${evento}:${criado}`, criado_em: criado, descartado_em: null, ...extra });

test("RA-0 a janela é de 30 dias", () => {
  assert.equal(JANELA_AVISO_IMOVEL_DIAS, 30);
});

test("RA-1 a reativação dispara o mesmo caminho da publicação: pedidos e buscas guardadas, depois de voltar ao ar", () => {
  const f = readFileSync(new URL("../data/actions.ts", import.meta.url), "utf8");
  const fn = f.slice(f.indexOf("export async function reativarAnuncio"), f.indexOf("revalidarPausa(id);", f.indexOf("export async function reativarAnuncio")));
  const voltou = fn.indexOf('.update({ status: "active" })');
  const pedidos = fn.indexOf("await avisarPedidosDoImovel(id).catch(() => null);");
  const buscas = fn.indexOf("await avisarBuscasDoImovel(id).catch(() => null);");
  assert.ok(voltou > 0 && pedidos > voltou, "avisa os pedidos depois de voltar ao ar");
  assert.ok(buscas > voltou, "e as buscas guardadas");
  assert.ok(fn.indexOf("if (error || !data?.length) return") < pedidos, "só se a reativação gravou");
  // A publicação faz o mesmo par (é o caminho de referência).
  assert.match(f, /await avisarPedidosDoImovel\(id\);\s*await avisarBuscasDoImovel\(id\);/);
});

test("RA-2 o morador avisado do anúncio pela busca há 10 dias não é avisado de novo pelo pedido (nem o contrário)", async () => {
  jaNaFila("saved_search_match", dias(10));
  assert.equal(await pedido(), false);
  assert.deepEqual(inseridos, [], "nada na fila");
  fila = [];
  jaNaFila("pedido_imovel_novo", dias(29));
  assert.equal(await busca(), false);
  assert.deepEqual(inseridos, []);
});

test("RA-3 passado o prazo de 30 dias, o aviso volta a poder sair", async () => {
  jaNaFila("saved_search_match", dias(31));
  assert.equal(await pedido(), true);
  assert.equal(inseridos.length, 1);
});

test("RA-4 o aviso descartado (o anúncio saiu do ar antes do envio) não conta: ninguém foi avisado", async () => {
  jaNaFila("saved_search_match", dias(5), { descartado_em: dias(4) });
  assert.equal(await pedido(), true);
});

test("RA-5 outro morador ou outro anúncio não são afetados", async () => {
  jaNaFila("saved_search_match", dias(5));
  assert.equal(await pedido(OUTRO, IMOVEL), true);
  assert.equal(await busca(MORADOR, OUTRO_IMOVEL), true);
  assert.equal(inseridos.length, 2);
});

test("RA-6 sem ler a fila não se sabe se já foi avisado: não avisa (nunca duas vezes)", async () => {
  leituraFalha = true;
  assert.equal(await pedido(), false);
  assert.deepEqual(inseridos, []);
});

test("RA-7 os avisos que não são de imóvel (pedido compatível, expirando) não passam pela janela", async () => {
  const r = await enfileirarProativo(admin(), { usuarioId: MORADOR, evento: "pedido_compativel", refId: IMOVEL });
  assert.equal(r, true);
  assert.equal(leituras, 0, "sem leitura da janela");
});

test("RA-8 o alerta que a fila não aceita fica descartado na origem (o disparo diário não o manda depois do prazo)", () => {
  const f = readFileSync(new URL("../data/alerta-busca-servidor.ts", import.meta.url), "utf8");
  const publicar = f.slice(f.indexOf("export async function avisarBuscasDoImovel"), f.indexOf("export async function enviarResumosAlertaBusca"));
  assert.match(publicar, /if \(!\(await enfileirarProativo\(admin, \{ usuarioId: busca\.usuario_id, [^\n]*\)\)\) \{\s*await descartarOrigem\(admin, busca\.id, imovelId\);\s*continue;/);
  const diario = f.slice(f.indexOf("export async function enviarResumosAlertaBusca"));
  assert.match(diario, /if \(!\(await enfileirarProativo\(admin, \{ usuarioId: b\.usuario_id, [^\n]*\)\)\) \{\s*await descartarOrigem\(admin, l\.busca_id, l\.imovel_id\);/);
  assert.match(f, /from\("alertas_busca_envios"\)\.update\(\{ enviado_em: new Date\(\)\.toISOString\(\) \}\)\.eq\("busca_id", buscaId\)\.eq\("imovel_id", imovelId\)\.is\("enviado_em", null\)/);
});
