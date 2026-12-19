/*
  Cache da /buscar (frente de desempenho, regras do §28): nunca afrouxar a segurança das linhas, nunca guardar HTML com
  sessão, fotos até ao dobro da largura mostrada. O que vai para a cache são só os ENRIQUECIMENTOS dos anúncios que a
  consulta fresca já mostrou (avaliações, comodidades, nível...). Quem decide que anúncio aparece, as fotos, a ocupação
  e tudo o que se lê com a chave de serviço ficam frescos a cada visita. Aqui prova-se a regra pura com dublês: uma
  cache em memória que passa o valor por JSON, como a do Next.
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  ETIQUETA_BUSCA_PUBLICA,
  SEGUNDOS_CACHE_BUSCA,
  comVigia,
  diferencas,
  digestoDaLista,
  enriquecerComCache,
  type Guardar,
} from "./cache-da-busca.ts";

type P = { id: string; preco: number; nota?: number; selo?: boolean };

/** Uma cache como a do Next: guarda por chave, devolve por JSON, e não guarda quando a função lança. */
function cacheEmMemoria() {
  const memoria = new Map<string, string>();
  const chamadas: { chave: string[]; opcoes: { tags: string[]; revalidate: number } }[] = [];
  const guardar: Guardar = (fn, chave, opcoes) => async () => {
    chamadas.push({ chave, opcoes });
    const k = JSON.stringify(chave);
    if (memoria.has(k)) return JSON.parse(memoria.get(k)!);
    const v = await fn();
    memoria.set(k, JSON.stringify(v));
    return JSON.parse(JSON.stringify(v));
  };
  return { guardar, memoria, chamadas };
}

/** Um cliente de dados de mentira, com o encadeamento do supabase-js (from → select → in → await). */
function clienteFalso(dados: Record<string, unknown[]>, erroEm: string[] = [], contagem = { n: 0 }) {
  return {
    from(tabela: string) {
      const q = {
        select() { return q; },
        in() { return q; },
        eq() { return q; },
        then(ok: (r: unknown) => unknown, falha?: (e: unknown) => unknown) {
          contagem.n++;
          const r = erroEm.includes(tabela) ? { data: null, error: { message: "falhou" } } : { data: dados[tabela] ?? [], error: null };
          return Promise.resolve(r).then(ok, falha);
        },
      };
      return q;
    },
  };
}
type Cliente = ReturnType<typeof clienteFalso>;

/** O enriquecimento de mentira: lê "notas" e "selos" e escreve nos anúncios, como os attach* de properties.ts. */
async function enriquecer(c: Cliente, lista: P[]): Promise<void> {
  const { data: notas } = (await c.from("notas").select().in()) as { data: { id: string; nota: number }[] | null };
  for (const p of lista) p.nota = notas?.find((n) => n.id === p.id)?.nota ?? p.nota;
  const { data: selos } = (await c.from("selos").select().in()) as { data: { id: string }[] | null };
  for (const p of lista) p.selo = !!selos?.some((s) => s.id === p.id);
}

const DADOS = { notas: [{ id: "a", nota: 4.8 }, { id: "b", nota: 4.1 }], selos: [{ id: "b" }] };

test("as constantes: a etiqueta e os 60 s da rede de segurança da página (F9)", () => {
  assert.equal(ETIQUETA_BUSCA_PUBLICA, "busca-publica");
  assert.equal(SEGUNDOS_CACHE_BUSCA, 60);
});

test("enriquece pela cache: a 2.ª visita não vai ao banco e chega ao mesmo resultado", async () => {
  const cache = cacheEmMemoria();
  const contagem = { n: 0 };
  const cliente = clienteFalso(DADOS, [], contagem);
  const l1: P[] = [{ id: "a", preco: 100 }, { id: "b", preco: 200 }];
  assert.equal(await enriquecerComCache(l1, { cliente, enriquecer, guardar: cache.guardar, versao: ["v"] }), "cache");
  assert.deepEqual(l1, [{ id: "a", preco: 100, nota: 4.8, selo: false }, { id: "b", preco: 200, nota: 4.1, selo: true }]);
  assert.equal(contagem.n, 2);
  const l2: P[] = [{ id: "a", preco: 100 }, { id: "b", preco: 200 }];
  await enriquecerComCache(l2, { cliente, enriquecer, guardar: cache.guardar, versao: ["v"] });
  assert.deepEqual(l2, l1);
  assert.equal(contagem.n, 2, "a 2.ª visita não consulta");
  assert.deepEqual(cache.chamadas[0].opcoes, { tags: ["busca-publica"], revalidate: 60 });
});

test("SEGURANÇA DAS LINHAS: um anúncio que saiu da consulta fresca (pausado) não volta pela cache", async () => {
  const cache = cacheEmMemoria();
  const cliente = clienteFalso(DADOS);
  await enriquecerComCache([{ id: "a", preco: 100 }, { id: "b", preco: 200 }], { cliente, enriquecer, guardar: cache.guardar, versao: ["v"] });
  // "b" foi pausado: a consulta fresca já não o traz. A cache só enriquece o que lhe chega; nunca acrescenta anúncio.
  const fresca: P[] = [{ id: "a", preco: 100 }];
  await enriquecerComCache(fresca, { cliente, enriquecer, guardar: cache.guardar, versao: ["v"] });
  assert.deepEqual(fresca.map((p) => p.id), ["a"]);
  assert.equal(fresca.length, 1);
});

test("a chave muda com a lista fresca e com a versão (gravação na linha → updated_at novo → enriquecimento fresco)", async () => {
  const cache = cacheEmMemoria();
  const contagem = { n: 0 };
  const cliente = clienteFalso(DADOS, [], contagem);
  await enriquecerComCache([{ id: "a", preco: 100 }], { cliente, enriquecer, guardar: cache.guardar, versao: ["a@t1"] });
  await enriquecerComCache([{ id: "a", preco: 100 }], { cliente, enriquecer, guardar: cache.guardar, versao: ["a@t2"] });
  assert.equal(contagem.n, 4, "versão nova (updated_at) não reaproveita");
  await enriquecerComCache([{ id: "a", preco: 150 }], { cliente, enriquecer, guardar: cache.guardar, versao: ["a@t2"] });
  assert.equal(contagem.n, 6, "lista nova (preço) não reaproveita");
  assert.notEqual(digestoDaLista([{ id: "a" }], ["x"]), digestoDaLista([{ id: "a" }], ["y"]));
  assert.notEqual(digestoDaLista([{ id: "a" }], ["x"]), digestoDaLista([{ id: "b" }], ["x"]));
  assert.equal(digestoDaLista([{ id: "a" }], ["x"]), digestoDaLista([{ id: "a" }], ["x"]));
  assert.match(digestoDaLista([{ id: "a" }], ["x"]), /^[0-9a-f]{64}$/, "a chave guardada é um resumo curto, não a lista");
});

test("FALHA NÃO VAI PARA A CACHE: leitura com erro → resultado fresco desta visita, e a próxima tenta de novo", async () => {
  const cache = cacheEmMemoria();
  const contagem = { n: 0 };
  const comErro = clienteFalso(DADOS, ["selos"], contagem);
  const l1: P[] = [{ id: "a", preco: 100 }, { id: "b", preco: 200 }];
  assert.equal(await enriquecerComCache(l1, { cliente: comErro, enriquecer, guardar: cache.guardar, versao: ["v"] }), "fresco");
  assert.equal(cache.memoria.size, 0, "nada guardado");
  assert.equal(l1[0].nota, 4.8, "a visita com falha fica como hoje (o que leu, leu)");
  const bom = clienteFalso(DADOS, [], contagem);
  const l2: P[] = [{ id: "a", preco: 100 }, { id: "b", preco: 200 }];
  assert.equal(await enriquecerComCache(l2, { cliente: bom, enriquecer, guardar: cache.guardar, versao: ["v"] }), "cache");
  assert.equal(l2[1].selo, true, "a seguinte já vem certa");
  assert.equal(cache.memoria.size, 1);
});

test("FALHA NÃO VAI PARA A CACHE: leitura que rejeita também conta como falha", async () => {
  const cache = cacheEmMemoria();
  const cliente = {
    from() {
      const q = { select: () => q, in: () => q, then: (_ok: unknown, falha?: (e: unknown) => unknown) => Promise.reject(new Error("rede")).then(undefined, falha) };
      return q;
    },
  } as unknown as Cliente;
  const engolir = async (c: Cliente, l: P[]) => { try { await enriquecer(c, l); } catch { /* best-effort, como os attach* */ } };
  await enriquecerComCache([{ id: "a", preco: 1 }], { cliente, enriquecer: engolir, guardar: cache.guardar, versao: ["v"] });
  assert.equal(cache.memoria.size, 0);
});

test("a cache guarda só o que o enriquecimento mudou, e por JSON (sem Date, Map nem função)", () => {
  // Asserção alterada (cura do N6 da Pista 3 no #4902, 19/12): um campo-lista IGUAL nos dois lados (fotos, cópias
  // distintas, como a base e a cópia JSON da cache) não é «mudou» e não vai para a cache.
  const antes = [{ id: "a", preco: 1, x: [1], fotos: ["c.jpg"] }, { id: "b", preco: 2, fotos: [{ url: "d.jpg" }] }];
  const depois = [{ id: "a", preco: 1, x: [1, 2], nota: 5, fotos: ["c.jpg"] }, { id: "b", preco: 2, fotos: [{ url: "d.jpg" }] }];
  assert.notEqual(antes[0].fotos, depois[0].fotos, "cópias distintas");
  const d = diferencas(antes, depois);
  assert.deepEqual(d, { a: { x: [1, 2], nota: 5 } });
  assert.ok(!("fotos" in (d.a ?? {})), "as fotos iguais não aparecem em diferencas");
  assert.ok(!("b" in d), "o anúncio sem mudança nenhuma não aparece em diferencas");
  assert.deepEqual(JSON.parse(JSON.stringify(d)), d);
  assert.throws(() => diferencas([{ id: "a" }], [{ id: "a", quando: new Date() }]), /JSON/);
});

test("as fotos da lista fresca nunca entram na entrada guardada (só o que o enriquecimento mudou)", async () => {
  const cache = cacheEmMemoria();
  const cliente = clienteFalso(DADOS);
  type PF = P & { fotos: string[] };
  const lista: PF[] = [{ id: "a", preco: 100, fotos: ["a1.jpg", "a2.jpg"] }, { id: "b", preco: 200, fotos: ["b1.jpg"] }];
  await enriquecerComCache(lista, { cliente, enriquecer: enriquecer as unknown as (c: Cliente, l: PF[]) => Promise<void>, guardar: cache.guardar, versao: ["v"] });
  assert.equal(cache.memoria.size, 1);
  const guardada = JSON.parse([...cache.memoria.values()][0]) as Record<string, Record<string, unknown>>;
  assert.deepEqual(guardada, { a: { nota: 4.8, selo: false }, b: { nota: 4.1, selo: true } });
  for (const [id, campos] of Object.entries(guardada)) assert.ok(!("fotos" in campos), `fotos de ${id} na cache`);
  assert.deepEqual(lista.map((p) => p.fotos), [["a1.jpg", "a2.jpg"], ["b1.jpg"]], "as fotos frescas ficam na lista");
});

test("sem cliente (modo demonstração), nada muda e nada vai para a cache", async () => {
  const cache = cacheEmMemoria();
  const l: P[] = [{ id: "a", preco: 1 }];
  assert.equal(await enriquecerComCache(l, { cliente: null, enriquecer, guardar: cache.guardar, versao: ["v"] }), "sem-cliente");
  assert.deepEqual(l, [{ id: "a", preco: 1 }]);
  assert.equal(cache.chamadas.length, 0);
});

test("o vigia só observa: o resultado da consulta chega igual a quem a fez", async () => {
  const vigia = { falhou: false };
  const c = comVigia(clienteFalso(DADOS), vigia);
  const r = (await c.from("notas").select().in()) as { data: unknown[] };
  assert.deepEqual(r.data, DADOS.notas);
  assert.equal(vigia.falhou, false);
  await c.from("x").select();
  const e = comVigia(clienteFalso(DADOS, ["x"]), vigia);
  await e.from("x").select();
  assert.equal(vigia.falhou, true);
});

test("o módulo é puro: não lê cookies, cabeçalhos, sessão nem a chave de serviço", () => {
  const fonte = readFileSync(new URL("./cache-da-busca.ts", import.meta.url), "utf8");
  for (const proibido of [/next\/headers/, /cookies\(/, /headers\(/, /createAdminClient/, /createClient\(/, /service_role|SERVICE_ROLE/]) {
    assert.doesNotMatch(fonte, proibido, String(proibido));
  }
});
