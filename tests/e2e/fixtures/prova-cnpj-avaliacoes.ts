/*
  A prova EXECUTADA da t1825 (E1276 fechado "sem efeito"; lote 53, ORDEM-DUET 1506). Num banco descartável com a forma
  das tabelas que as avaliações e o chat tocam, as funções TAL COMO a ÚLTIMA migração do repositório as deixa (a
  contem_contato, a contem_documento, a cpf_valido, a contem_ofensa, o mask_contact, os três gatilhos das avaliações e o
  trg_mask_body do chat). Cada superfície recebe o mesmo texto e devolve o que fez com ele: o estado e o motivo (as
  avaliações), "gravada" ou o erro com o código e a mensagem (a resposta e o chat).
  Não há migração nova: a trava prende o comportamento de hoje, para que uma mudança da regra de contato, ou da regra do
  RG, seja uma decisão e não um efeito colateral.
*/
import postgres from "postgres";
import { randomBytes } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";
import { noBanco } from "./prova-0374.ts";

export const TEXTOS = {
  cnpjDigitos: "o CNPJ da empresa é 12345678000195, pode conferir",
  cnpjPontuado: "o CNPJ da empresa é 12.345.678/0001-95, pode conferir",
  cpf: "meu CPF é 529.982.247-25",
  limpo: "Fiquei no apto 302, nota 10 para a estadia.",
  telefone: "me chama no 11 98765-4321 depois",
} as const;
export type Rotulo = keyof typeof TEXTOS;
export type Resultados = Record<"avaliacao" | "parceiro" | "resposta" | "chat", Record<Rotulo, string>> & {
  /** O corpo que o chat grava (o gatilho mascara o contato com a mask_contact), ou null se recusou. */
  chatCorpo: Record<Rotulo, string | null>;
};

/** As funções que as superfícies usam, cada uma na sua ÚLTIMA definição nas migrações do repositório. */
export const FUNCOES = ["cpf_valido", "contem_contato", "contem_ofensa", "mask_contact", "contem_documento", "trg_mask_body", "avaliacao_valida", "parceiro_avaliacao_valida", "avaliacao_resposta_valida"];

/** A última definição de uma função nas migrações do repositório, TAL COMO ESTÁ (o bloco create or replace … $$;). */
export function ultimaDefinicao(nome: string): string {
  let achada: string | null = null;
  for (const f of readdirSync("supabase/migrations").filter((x) => x.endsWith(".sql")).sort()) {
    const re = new RegExp(`create or replace function public\\.${nome}\\([\\s\\S]*?\\n\\$\\$;`, "g");
    for (const m of readFileSync(`supabase/migrations/${f}`, "utf8").matchAll(re)) achada = m[0];
  }
  if (!achada) throw new Error(`sem definição de ${nome} nas migrações`);
  return achada;
}

const ids = {
  dono: "61111111-1111-4111-8111-111111111111",
  morador: "61111111-1111-4111-8111-111111111112",
  imovel: "62222222-2222-4222-8222-222222222222",
  contrato: "63333333-3333-4333-8333-333333333333",
  parceiroUser: "64444444-4444-4444-8444-444444444444",
  parceiro: "65555555-5555-4555-8555-555555555555",
  pedido: "66666666-6666-4666-8666-666666666666",
  publicada: "67777777-7777-4777-8777-777777777777",
};

/** `funcoes` pode substituir uma definição (é por aqui que a mordida injeta os mutantes). */
export async function provarCnpjNasAvaliacoes(urlDoServidor: string, funcoes: string[] = FUNCOES.map(ultimaDefinicao)): Promise<Resultados> {
  const banco = `prova_t1825_${randomBytes(4).toString("hex")}`;
  const adm = postgres(urlDoServidor, { max: 1, onnotice: () => undefined });
  try {
    await adm.unsafe(`create database ${banco}`);
    const db = postgres(noBanco(urlDoServidor, banco), { max: 1, onnotice: () => undefined });
    try {
      return await osCasos(db, funcoes);
    } finally {
      await db.end();
    }
  } finally {
    await adm.unsafe(`drop database if exists ${banco} with (force)`).catch(() => undefined);
    await adm.end();
  }
}

async function osCasos(db: postgres.Sql, funcoes: string[]): Promise<Resultados> {
  // A forma das tabelas que os três gatilhos e o chat leem (as colunas das migrações 0057, 0089, 0129, 0322 e 0323).
  await db.unsafe(`
    do $$ begin
      if not exists (select 1 from pg_roles where rolname = 'anon') then create role anon; end if;
      if not exists (select 1 from pg_roles where rolname = 'authenticated') then create role authenticated; end if;
      if not exists (select 1 from pg_roles where rolname = 'service_role') then create role service_role; end if;
    end $$;
    create schema if not exists auth;
    create or replace function auth.role() returns text language sql stable as $f$ select 'service_role'::text $f$;
    create or replace function auth.uid() returns uuid language sql stable as $f$ select null::uuid $f$;
    create table public.properties (id uuid primary key, owner_id uuid not null);
    create table public.contratos (id uuid primary key, property_id uuid not null, tenant_id uuid not null, status text not null, encerrado_em timestamptz);
    create table public.avaliacoes (id uuid primary key default gen_random_uuid(), contrato_id uuid not null, autor_id uuid, alvo_id uuid not null,
      imovel_id uuid, papel_autor text, status text not null default 'rascunho', notas_categorias jsonb not null default '{}'::jsonb,
      recomendaria boolean, etiquetas text[] not null default '{}', comentario_publico text, nota_privada_parte text,
      enviada_em timestamptz, publicada_em timestamptz, moderacao_motivo text);
    create table public.parceiros (id uuid primary key, user_id uuid not null);
    create table public.parceiro_pedidos (id uuid primary key, parceiro_id uuid not null, cliente_id uuid not null, status text not null, concluido_em timestamptz);
    create table public.parceiro_avaliacoes (id uuid primary key default gen_random_uuid(), pedido_id uuid not null, autor_id uuid not null,
      papel_autor text, nota int, texto text, notas_categorias jsonb not null default '{}'::jsonb, etiquetas text[] not null default '{}',
      recomendaria boolean, nota_privada_parte text, nota_privada_viva text, status text not null default 'enviada',
      enviada_em timestamptz, publicada_em timestamptz, moderacao_motivo text);
    create table public.avaliacao_respostas (id uuid primary key default gen_random_uuid(), avaliacao_id uuid, parceiro_avaliacao_id uuid,
      autor_id uuid, texto text not null);
    create table public.messages (id uuid primary key default gen_random_uuid(), body text not null);
  `);
  for (const f of funcoes) await db.unsafe(f);
  await db.unsafe(`
    create trigger avaliacao_valida before insert or update on public.avaliacoes for each row execute function public.avaliacao_valida();
    create trigger avaliacao_resposta_valida before insert on public.avaliacao_respostas for each row execute function public.avaliacao_resposta_valida();
    create trigger parceiro_avaliacao_valida before insert or update on public.parceiro_avaliacoes for each row execute function public.parceiro_avaliacao_valida();
    create trigger messages_mask_contact before insert or update of body on public.messages for each row execute function public.trg_mask_body();
    insert into public.properties (id, owner_id) values ('${ids.imovel}', '${ids.dono}');
    insert into public.contratos (id, property_id, tenant_id, status, encerrado_em) values ('${ids.contrato}', '${ids.imovel}', '${ids.morador}', 'concluido', now() - interval '1 day');
    insert into public.parceiros (id, user_id) values ('${ids.parceiro}', '${ids.parceiroUser}');
    insert into public.parceiro_pedidos (id, parceiro_id, cliente_id, status, concluido_em) values ('${ids.pedido}', '${ids.parceiro}', '${ids.morador}', 'concluido', now() - interval '1 day');
    alter table public.avaliacoes disable trigger avaliacao_valida;
    insert into public.avaliacoes (id, contrato_id, autor_id, alvo_id, status) values ('${ids.publicada}', '${ids.contrato}', '${ids.dono}', '${ids.morador}', 'publicada');
    alter table public.avaliacoes enable trigger avaliacao_valida;
  `);

  const corpos: Record<string, string> = {};
  const erro = (e: unknown) => `erro ${(e as { code?: string }).code} · ${(e as Error).message}`;
  const superficies: Record<Exclude<keyof Resultados, "chatCorpo">, (texto: string) => Promise<string>> = {
    avaliacao: async (texto) => {
      try {
        const [r] = await db`insert into public.avaliacoes (contrato_id, autor_id, alvo_id, status, notas_categorias, recomendaria, comentario_publico)
          values (${ids.contrato}, ${ids.morador}, ${ids.dono}, 'enviada', '{"imovel_como_anuncio":5,"limpeza_chegada":5,"comunicacao":5}'::jsonb, true, ${texto})
          returning status, moderacao_motivo`;
        await db`delete from public.avaliacoes where id <> ${ids.publicada}`;
        return `${r.status}${r.moderacao_motivo ? ` · ${r.moderacao_motivo}` : ""}`;
      } catch (e) {
        return erro(e);
      }
    },
    parceiro: async (texto) => {
      try {
        const [r] = await db`insert into public.parceiro_avaliacoes (pedido_id, autor_id, nota, texto, notas_categorias, recomendaria)
          values (${ids.pedido}, ${ids.morador}, 5, ${texto}, '{"qualidade":5,"pontualidade":5,"cuidado_imovel":5}'::jsonb, true)
          returning status, moderacao_motivo`;
        await db`delete from public.parceiro_avaliacoes`;
        return `${r.status}${r.moderacao_motivo ? ` · ${r.moderacao_motivo}` : ""}`;
      } catch (e) {
        return erro(e);
      }
    },
    resposta: async (texto) => {
      try {
        await db`insert into public.avaliacao_respostas (avaliacao_id, texto) values (${ids.publicada}, ${texto})`;
        await db`delete from public.avaliacao_respostas`;
        return "gravada";
      } catch (e) {
        return erro(e);
      }
    },
    chat: async (texto) => {
      try {
        const [m] = await db`insert into public.messages (body) values (${texto}) returning body`;
        corpos[texto] = m.body as string;
        await db`delete from public.messages`;
        return "gravada";
      } catch (e) {
        return erro(e);
      }
    },
  };
  const out = {} as Resultados;
  for (const [nome, fn] of Object.entries(superficies) as [Exclude<keyof Resultados, "chatCorpo">, (t: string) => Promise<string>][]) {
    out[nome] = {} as Record<Rotulo, string>;
    for (const [rotulo, texto] of Object.entries(TEXTOS) as [Rotulo, string][]) out[nome][rotulo] = await fn(texto);
  }
  out.chatCorpo = Object.fromEntries((Object.entries(TEXTOS) as [Rotulo, string][]).map(([r, t]) => [r, corpos[t] ?? null])) as Record<Rotulo, string | null>;
  return out;
}
