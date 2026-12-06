import postgres from "postgres";
import { randomBytes } from "node:crypto";

/*
  Fecho da Pista 3 sobre o PR 4310 (E1260, 0380): as CORRIDAS da encerrar_contrato, em duas sessões reais num banco
  descartável (a prova-0380 corre tudo numa sessão só e não as vê).
    K1  dupla conclusão do mesmo pedido: a sessão A conclui e ainda não fez commit; a B conclui o mesmo pedido ao mesmo
        tempo. Depois do commit de A, B responde 'ja_resolvido' e o pedido fica CONCLUÍDO — nunca "sem efeito" sobre um
        contrato que este mesmo pedido encerrou (o mutante sem o for update do pedido sobrevivia à prova-0380).
    K2  a ordem dos bloqueios: o contrato sai de ativo por outro caminho (um update, como o ciclo diário, que segura a
        linha do contrato e depois dispara o gatilho sobre o pedido) enquanto a Central conclui o pedido. Nenhuma das duas
        sessões morre por deadlock; o pedido acaba sem efeito pelo outro caminho e a Central lê 'ja_resolvido'.
  Monta só as três tabelas que a 0380 toca (a forma de antes da 0198/0377) e corre a 0380 tal como está.
*/
const TIPOS = [
  "aditivo_proposto", "aditivo_aceito", "aditivo_recusado", "aditivo_expirado", "estadia_remarcada",
  "encerramento_pedido", "contrato_encerrado", "instrucoes_liberadas", "ocupantes_apagados",
  "convidado_adicionado", "convidado_removido", "convidados_apagados", "pagamento_anulado",
  "assinatura_aviso_entrada", "contrato_cancelado",
];
const FORMA = `
  do $r$ begin
    if not exists (select 1 from pg_roles where rolname = 'anon') then create role anon; end if;
    if not exists (select 1 from pg_roles where rolname = 'authenticated') then create role authenticated; end if;
    if not exists (select 1 from pg_roles where rolname = 'service_role') then create role service_role; end if;
  end $r$;
  create table public.contratos (
    id uuid primary key default gen_random_uuid(),
    status text not null default 'ativo' check (status in ('ativo','encerrado_em_acerto','concluido','encerrado_sem_renovacao','cancelado')),
    encerrado_em timestamptz,
    -- E1289 (P10): as duas assinaturas (assinadas por omissão), para a 0381 poder re-provar as corridas da 0380.
    assinado_proprietario_em timestamptz default now(),
    assinado_inquilino_em timestamptz default now()
  );
  create table public.contrato_eventos (
    id uuid primary key default gen_random_uuid(),
    contrato_id uuid not null references public.contratos(id) on delete cascade,
    tipo text not null, autor_id uuid, dados jsonb not null default '{}', criado_em timestamptz not null default now()
  );
  alter table public.contrato_eventos add constraint contrato_eventos_tipo_check check (tipo in (${TIPOS.map((t) => `'${t}'`).join(", ")}));
  create table public.contrato_encerramento_pedidos (
    id uuid primary key default gen_random_uuid(),
    contrato_id uuid not null references public.contratos(id) on delete cascade,
    pedido_por uuid not null, papel text not null, motivo text not null, texto text,
    status text not null default 'aberto' check (status in ('aberto', 'em_conducao', 'concluido')),
    criado_em timestamptz not null default now(), atualizado_em timestamptz not null default now()
  );
  create unique index contrato_encerramento_um_aberto on public.contrato_encerramento_pedidos (contrato_id) where status <> 'concluido';
`;

export type Corrida = { a: string; b: string; contrato: string; pedido: string };
export type CorridasDa0380 = { erroMigracao: string | null; k1: Corrida; k2: Corrida };

const espera = (ms: number) => new Promise((r) => setTimeout(r, ms));
const noBanco = (url: string, banco: string) => {
  const u = new URL(url);
  u.pathname = `/${banco}`;
  return u.toString();
};

/** `depois` (E1289, P10): uma migração seguinte (a 0381) corrida a seguir à 0380 — as corridas K1 e K2 correm sobre ela. */
export async function provarCorridasDa0380(urlDoServidor: string, migracao: string, depois?: string): Promise<CorridasDa0380> {
  const banco = `fecho_4310_${randomBytes(4).toString("hex")}`;
  const adm = postgres(urlDoServidor, { max: 1, onnotice: () => undefined });
  await adm.unsafe(`create database ${banco}`);
  const a = postgres(noBanco(urlDoServidor, banco), { max: 1, onnotice: () => undefined });
  const b = postgres(noBanco(urlDoServidor, banco), { max: 1, onnotice: () => undefined });
  try {
    await a.unsafe(FORMA);
    let erroMigracao: string | null = null;
    await a.unsafe(migracao).catch((e: Error) => (erroMigracao = e.message));
    if (depois && !erroMigracao) await a.unsafe(depois).catch((e: Error) => (erroMigracao = e.message));
    for (const s of [a, b]) await s.unsafe(`set deadlock_timeout = '200ms'`);
    const novo = async () => {
      const [{ id: c }] = await a.unsafe(`insert into public.contratos (status) values ('ativo') returning id`);
      const [{ id: p }] = await a.unsafe(
        `insert into public.contrato_encerramento_pedidos (contrato_id, pedido_por, papel, motivo) values ($1, gen_random_uuid(), 'inquilino', 'acordo_entre_partes') returning id`,
        [c],
      );
      return { c: c as string, p: p as string };
    };
    const fim = async (c: string, p: string) => ({
      contrato: (await a.unsafe(`select status from public.contratos where id = $1`, [c]))[0].status as string,
      pedido: (await a.unsafe(`select status from public.contrato_encerramento_pedidos where id = $1`, [p]))[0].status as string,
    });
    const erro = (quem: string) => (e: Error) => `${quem} erro: ${e.message}`;

    // K1 — dupla conclusão do mesmo pedido.
    const k1 = await novo();
    const ra1 = a.begin(async (t) => {
      const r = (await t.unsafe(`select public.encerrar_contrato($1, $2) as r`, [k1.c, k1.p]))[0].r as string;
      await espera(600);
      return r;
    }).catch(erro("A"));
    await espera(150);
    const rb1 = b.unsafe(`select public.encerrar_contrato($1, $2) as r`, [k1.c, k1.p]).then((x) => x[0].r as string, erro("B"));
    const [a1, b1] = [String(await ra1), String(await rb1)];

    // K2 — o outro caminho segura o contrato e só depois o muda; a Central conclui entretanto.
    const k2 = await novo();
    const rb2 = b.begin(async (t) => {
      await t.unsafe(`select 1 from public.contratos where id = $1 for update`, [k2.c]);
      await espera(500);
      await t.unsafe(`update public.contratos set status = 'encerrado_sem_renovacao', encerrado_em = now() where id = $1`, [k2.c]);
      return "ok";
    }).catch(erro("B"));
    await espera(150);
    const ra2 = a.unsafe(`select public.encerrar_contrato($1, $2) as r`, [k2.c, k2.p]).then((x) => x[0].r as string, erro("A"));
    const [a2, b2] = [String(await ra2), String(await rb2)];

    return { erroMigracao, k1: { a: a1, b: b1, ...(await fim(k1.c, k1.p)) }, k2: { a: a2, b: b2, ...(await fim(k2.c, k2.p)) } };
  } finally {
    await a.end();
    await b.end();
    await adm.unsafe(`drop database if exists ${banco} with (force)`).catch(() => undefined);
    await adm.end();
  }
}

export function conferirCorridas(p: CorridasDa0380): [string, boolean][] {
  return [
    ["a 0380 aplica-se", p.erroMigracao === null],
    ["K1: a primeira conclusão encerra", p.k1.a === "encerrado"],
    ["K1: a segunda, ao mesmo tempo, lê 'ja_resolvido'", p.k1.b === "ja_resolvido"],
    ["K1: o pedido fica concluído (nunca sem efeito sobre o contrato que encerrou)", p.k1.pedido === "concluido"],
    ["K1: o contrato fica encerrado em acerto", p.k1.contrato === "encerrado_em_acerto"],
    ["K2: o outro caminho não morre por deadlock", p.k2.b === "ok"],
    ["K2: a Central não morre por deadlock e lê 'ja_resolvido'", p.k2.a === "ja_resolvido"],
    ["K2: o pedido fica sem efeito pelo outro caminho", p.k2.pedido === "sem_efeito"],
    ["K2: o contrato fica no estado do outro caminho", p.k2.contrato === "encerrado_sem_renovacao"],
  ];
}
