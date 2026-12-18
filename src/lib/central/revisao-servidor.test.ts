/*
  Central, fatia 1b: o servidor REAL da revisão de anúncios (src/lib/central/revisao-servidor.ts), com um dublê do
  cliente Supabase que respeita a ordem pedida. Pista 3 (#4617, defeito 3: mutantes vivos):
   V1 revisoesDoDono: a ÚLTIMA revisão de cada anúncio ganha (devolvida antes, reenviada depois → "aguardando");
   V2 filaDeRevisao: da mais antiga para a mais nova (o mockup diz "do mais antigo");
   V3 decidirRevisao: as recusas do banco que a equipe lê como frase (P0002 e as 8 fotos), e sem id do registo não é ok.
  Roda: node --test src/lib/central/revisao-servidor.test.ts
*/
import { register } from "node:module";
import { test } from "node:test";
import assert from "node:assert/strict";

register("./revisao-harness/loader.mjs", import.meta.url);
const { revisoesDoDono, filaDeRevisao, decidirRevisao } = await import("./revisao-servidor.ts");

type Linha = Record<string, unknown>;
/** Dublê mínimo: cada tabela devolve as suas linhas, filtradas pelo .in/.eq e ordenadas pelo .order pedido. */
function cliente(tabelas: Record<string, Linha[]>, rpc: (nome: string, args: Linha) => { data: unknown; error: unknown } = () => ({ data: null, error: null })) {
  return {
    rpc: async (nome: string, args: Linha) => rpc(nome, args),
    from(tabela: string) {
      let linhas = [...(tabelas[tabela] ?? [])];
      const q: Record<string, unknown> = {};
      q.select = () => q;
      q.limit = () => q;
      q.eq = (c: string, v: unknown) => ((linhas = linhas.filter((l) => l[c] === v)), q);
      q.in = (c: string, vs: unknown[]) => ((linhas = linhas.filter((l) => vs.includes(l[c]))), q);
      q.order = (c: string, o: { ascending: boolean }) => {
        linhas.sort((a, b) => (String(a[c]) < String(b[c]) ? -1 : String(a[c]) > String(b[c]) ? 1 : 0) * (o.ascending ? 1 : -1));
        return q;
      };
      q.maybeSingle = () => Promise.resolve({ data: linhas[0] ?? null, error: null });
      q.then = (ok: (r: unknown) => unknown, ko?: (e: unknown) => unknown) => Promise.resolve({ data: linhas, error: null }).then(ok, ko);
      return q;
    },
  } as never;
}

const A = "aaaaaaaa-0000-4000-8000-000000000001";
const B = "bbbbbbbb-0000-4000-8000-000000000002";

test("V1 revisoesDoDono: a última revisão ganha (devolvida e depois reenviada → aguardando)", async () => {
  const sessao = cliente({
    revisoes_anuncio: [
      { id: 7, property_id: A, estado: "devolvido", motivo: "Faltam fotos da cozinha." },
      { id: 9, property_id: A, estado: "aguardando", motivo: null },
      { id: 8, property_id: B, estado: "devolvido", motivo: "O preço não bate." },
    ],
  });
  assert.deepEqual(await revisoesDoDono(sessao, [A, B]), {
    [A]: { estado: "aguardando", motivo: null },
    [B]: { estado: "devolvido", motivo: "O preço não bate." },
  });
});

test("V2 filaDeRevisao: da mais antiga para a mais nova", async () => {
  const servico = cliente(
    {
      revisoes_anuncio: [
        { id: 2, property_id: B, owner_id: "d2", enviado_em: "2026-12-12T15:00:00Z", estado: "aguardando" },
        { id: 1, property_id: A, owner_id: "d1", enviado_em: "2026-12-12T09:00:00Z", estado: "aguardando" },
      ],
      properties: [
        { id: A, title: "Casa A", city: "Uberlândia", address: "Centro", photo_count: 8 },
        { id: B, title: "Casa B", city: "Uberlândia", address: "Tibery", photo_count: 9 },
      ],
      profiles: [],
      imovel_nivel: [],
    },
    () => ({ data: "approved", error: null })
  );
  const fila = await filaDeRevisao(servico);
  assert.deepEqual(fila?.map((f) => f.property_id), [A, B]);
});

test("V3 decidirRevisao: as recusas do banco viram frase; sem o id do registo não é ok", async () => {
  const com = (error: unknown, data: unknown = null) => cliente({}, () => ({ data, error }));
  const d = { autorId: "x", propertyId: A, decisao: "aprovar" as const };
  assert.deepEqual(await decidirRevisao(com({ code: "P0002", message: "não há revisão à espera deste anúncio" }), d), {
    ok: false,
    // Asserção alterada (Gerente, 16/12, #4824: o verificador de português proíbe "à espera"; o texto diz "aguardando").
    erro: "Este anúncio já não está aguardando revisão (outra pessoa pode tê-lo decidido).",
  });
  assert.deepEqual(await decidirRevisao(com({ code: "P0001", message: "O anúncio precisa de pelo menos 8 fotos para ser publicado." }), d), {
    ok: false,
    erro: "O anúncio tem menos de 8 fotos: devolva com o motivo.",
  });
  assert.equal((await decidirRevisao(com(null, null), d)).ok, false, "sem erro e sem id: não é ok");
  assert.deepEqual(await decidirRevisao(com(null, 41), d), { ok: true, registo: 41 });
});
