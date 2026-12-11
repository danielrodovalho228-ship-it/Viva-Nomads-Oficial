import postgres from "postgres";
import { randomBytes } from "node:crypto";

/*
  E1419 / 0389 (ORDEM-DUET-2386; regra da casa: a trava que afirma comportamento é EXECUTADA num banco descartável) — a
  prova executada da 0389, no desenho das provas 0368/0377/0388. Cria um BANCO descartável com as tabelas que o fecho e
  a leitura das pendências leem, na forma de hoje, põe lá a pendencias_para_apagar_conta da 0385 TAL COMO ESTÁ, e corre a
  0389, o aplicar e o rollback TAL COMO ESTÃO. No fim, o banco é apagado.
   - a jornada do Z-058 (o estado lido na base de testes a 11/12/2026): contrato em acerto, ENC do pedido concluído,
     saída fechada, caução devolvida na íntegra e confirmada, a reserva "contrato" e a taxa "comissao" pendentes, um
     chamado aberto do morador. Antes (0385): a caução conta como pendência. Depois:
       negativa A — o contrato não conclui (a taxa está pendente) e o apagar lista a COBRANÇA, não a caução;
       positiva — paga a taxa (o último evento), o contrato conclui sozinho, com a hora e UM evento, mesmo com o chamado
       aberto; resolvido o chamado, o apagar passa para os dois (a reserva "contrato" não é cobrança);
   - negativa B: tudo fechado menos a confirmação do morador (acerto aguardando_confirmacao) — não conclui; confirmado,
     conclui;
   - o último evento, seja ele qual for: o ENC (do contrato, sem pedido), a saída fechada, a devolução nos prazos, a
     entrada em acerto, a taxa cancelada, o pedido de encerramento concluído;
   - repetir não muda nada (a segunda chamada devolve false e não há segundo evento);
   - não conclui: dois pedidos concluídos, ENC com a referência errada, desconto contestado, taxa vencida;
   - o seguro-fiança (sem caução) conclui sem acerto;
   - uma falha do fecho não derruba a escrita de origem (a taxa fica paga; o contrato fica em acerto);
   - reaplicar não muda nada e regista-se uma vez; o rollback devolve o concluído a "em acerto", apaga o evento e repõe
     a 0385 (a caução do Z-058 volta a contar).
*/

const uid = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;

const BASE = `
  create schema if not exists supabase_migrations;
  create table if not exists supabase_migrations.schema_migrations (version text primary key, name text);
  do $$ begin
    if not exists (select 1 from pg_roles where rolname = 'anon') then create role anon; end if;
    if not exists (select 1 from pg_roles where rolname = 'authenticated') then create role authenticated; end if;
    if not exists (select 1 from pg_roles where rolname = 'service_role') then create role service_role; end if;
  end $$;
  create table public.properties (id uuid primary key, owner_id uuid not null);
  create table public.leads (id uuid primary key, tenant_id uuid, owner_id uuid);
  create table public.contratos (
    id uuid primary key, tenant_id uuid, property_id uuid references public.properties(id), status text not null,
    garantia text default 'caucao', lead_id uuid, proposta_id uuid
  );
  create table public.contrato_eventos (
    id uuid primary key default gen_random_uuid(), contrato_id uuid not null references public.contratos(id),
    tipo text not null, autor_id uuid, dados jsonb not null default '{}', criado_em timestamptz not null default now()
  );
  alter table public.contrato_eventos add constraint contrato_eventos_tipo_check check (tipo in (
    'aditivo_proposto', 'aditivo_aceito', 'aditivo_recusado', 'aditivo_expirado', 'estadia_remarcada',
    'encerramento_pedido', 'contrato_encerrado', 'instrucoes_liberadas', 'ocupantes_apagados',
    'convidado_adicionado', 'convidado_removido', 'convidados_apagados', 'pagamento_anulado',
    'assinatura_aviso_entrada', 'contrato_cancelado', 'encerramento_sem_efeito', 'encerramento_arquivado', 'taxa_cancelada'));
  create table public.contrato_encerramento_pedidos (id uuid primary key, contrato_id uuid not null, status text not null);
  create table public.documentos_registro (
    id uuid primary key default gen_random_uuid(), prefixo text not null, status text not null, ref_tabela text, ref_id uuid
  );
  create table public.conferencias (
    id uuid primary key default gen_random_uuid(), contrato_id uuid not null, tipo text not null, fechada_em timestamptz
  );
  create table public.caucao_acertos (
    id uuid primary key default gen_random_uuid(), contrato_id uuid not null, status text not null,
    created_at timestamptz not null default now(), central_decidido_em timestamptz
  );
  create table public.caucao_prazos (
    contrato_id uuid primary key, saida_em date, devolvida_em timestamptz, liberacao_integral_em timestamptz,
    disputa_movimento_em timestamptz, disputa_saida text
  );
  create table public.cobrancas_fechamento (
    id uuid primary key default gen_random_uuid(), lead_id uuid not null, tipo text not null, status text not null default 'pendente',
    proposta_id uuid
  );
  create table public.cobranca_mensal_parcelas (contrato_id uuid, confirmado_em timestamptz, vence_em date);
  create table public.chamados (id uuid primary key, usuario_id uuid, status text not null);
`;

/** A pendencias_para_apagar_conta da 0385, tirada do próprio ficheiro (a base que a 0389 refaz). */
function funcaoDa0385(sql0385: string): string {
  const i = sql0385.indexOf("create or replace function public.pendencias_para_apagar_conta");
  const fim = "grant execute on function public.pendencias_para_apagar_conta(uuid) to service_role;";
  const j = sql0385.indexOf(fim, i);
  if (i < 0 || j < 0) throw new Error("a 0385 não tem a pendencias_para_apagar_conta");
  return sql0385.slice(i, j + fim.length);
}

type Pend = { tipo: string; ref_id: string }[];

export interface ProvaDa0389 {
  antes: { moradorZ: Pend; donoZ: Pend };
  z: {
    statusAposMigracao: string;
    pendMoradorAposMigracao: Pend;
    statusAposPagar: string;
    concluidoEmPreenchido: boolean;
    eventos: number;
    repetir: boolean;
    eventosAposRepetir: number;
    /** Pista 3 (ORDEM-2396, item 2): o evento contrato_concluido leva a mesma data e hora do contrato. */
    eventoComHora: boolean;
    pendMoradorFinal: Pend;
    pendDonoFinal: Pend;
  };
  negativaB: { antes: string; depois: string };
  ultimoEvento: Record<string, { antes: string; depois: string }>;
  naoConclui: Record<string, string>;
  seguroFianca: string;
  emAcertoCaucaoAberta: Pend;
  /** Pista 3 (ORDEM-2396): a devolução por confirmar conta fora do acerto também (o ramo da 0385 que a 0389 reescreve). */
  acertoAbertoForaDoAcerto: Pend;
  falhaNaoDerruba: { taxa: string; contrato: string; erro: string | null };
  reaplicar: { erro: string | null; registos: number; statusZ: string };
  rollback: { erro: string | null; statusZ: string; eventos: number; pendMoradorZ: Pend; funcoes: number; colunas: number; registos: number };
}

const URL_DO_BANCO = (url: string, nome: string) => url.replace(/\/[^/]*$/, `/${nome}`);

export async function provarA0389(urlDoServidor: string, sql0385: string, mig: string, apl: string, rb: string): Promise<ProvaDa0389> {
  const nome = `prova_0389_${randomBytes(4).toString("hex")}`;
  const adm = postgres(urlDoServidor, { max: 1, onnotice: () => undefined });
  await adm.unsafe(`create database ${nome}`);
  try {
    const db = postgres(URL_DO_BANCO(urlDoServidor, nome), { max: 1, onnotice: () => undefined });
    try {
      return await osCasos(db, sql0385, mig, apl, rb);
    } finally {
      await db.end();
    }
  } finally {
    await adm.unsafe(`drop database if exists ${nome} with (force)`);
    await adm.end();
  }
}

async function erroDe(f: () => Promise<unknown>): Promise<string | null> {
  try {
    await f();
    return null;
  } catch (e) {
    return e instanceof Error ? e.message : String(e);
  }
}

/** Um contrato com as suas partes, o lead e a proposta; `n` separa os ids. */
async function contrato(db: postgres.Sql, n: number, o: { status?: string; garantia?: string } = {}) {
  const ids = { contrato: uid(n), morador: uid(n + 1), dono: uid(n + 2), imovel: uid(n + 3), lead: uid(n + 4), proposta: uid(n + 5) };
  await db`insert into public.properties (id, owner_id) values (${ids.imovel}, ${ids.dono})`;
  await db`insert into public.leads (id, tenant_id, owner_id) values (${ids.lead}, ${ids.morador}, ${ids.dono})`;
  await db`insert into public.contratos (id, tenant_id, property_id, status, garantia, lead_id, proposta_id)
           values (${ids.contrato}, ${ids.morador}, ${ids.imovel}, ${o.status ?? "encerrado_em_acerto"}, ${o.garantia ?? "caucao"}, ${ids.lead}, ${ids.proposta})`;
  return ids;
}

type Ids = Awaited<ReturnType<typeof contrato>>;

/** Tudo pronto para concluir, menos o que `falta` disser (o último evento é o que o teste faz a seguir). */
async function quasePronto(db: postgres.Sql, ids: Ids, falta: "enc" | "saida" | "prazos" | "contrato" | "taxa" | "pedido" | "nada") {
  if (falta === "pedido") {
    await db`insert into public.contrato_encerramento_pedidos (id, contrato_id, status) values (${ids.contrato.replace(/.$/, "9")}, ${ids.contrato}, 'em_conducao')`;
    await db`insert into public.documentos_registro (prefixo, status, ref_tabela, ref_id) values ('ENC', 'valido', 'contrato_encerramento_pedidos', ${ids.contrato.replace(/.$/, "9")})`;
  } else if (falta !== "enc") {
    await db`insert into public.documentos_registro (prefixo, status, ref_tabela, ref_id) values ('ENC', 'valido', 'contratos', ${ids.contrato})`;
  }
  await db`insert into public.conferencias (contrato_id, tipo, fechada_em) values (${ids.contrato}, 'saida', ${falta === "saida" ? null : new Date()})`;
  if (falta === "prazos") await db`insert into public.caucao_prazos (contrato_id, saida_em, devolvida_em) values (${ids.contrato}, '2026-12-01', null)`;
  await db`insert into public.caucao_acertos (contrato_id, status) values (${ids.contrato}, 'devolvida_integral')`;
  await db`insert into public.cobrancas_fechamento (lead_id, tipo, status, proposta_id) values (${ids.lead}, 'comissao', ${falta === "taxa" ? "vencido" : "pago"}, ${ids.proposta})`;
}

const statusDe = async (db: postgres.Sql, id: string) => String((await db`select status from public.contratos where id = ${id}`)[0]?.status);
const pend = async (db: postgres.Sql, alvo: string): Promise<Pend> =>
  ((await db`select tipo, ref_id::text from public.pendencias_para_apagar_conta(${alvo}::uuid) order by tipo, ref_id`) as unknown as Pend).map((r) => ({ tipo: r.tipo, ref_id: r.ref_id }));

async function osCasos(db: postgres.Sql, sql0385: string, mig: string, apl: string, rb: string): Promise<ProvaDa0389> {
  await db.unsafe(BASE);
  await db.unsafe(funcaoDa0385(sql0385));

  // O Z-058, como a base de testes o tinha a 11/12/2026.
  const z = await contrato(db, 100);
  const pedidoZ = uid(190);
  await db`insert into public.contrato_encerramento_pedidos (id, contrato_id, status) values (${pedidoZ}, ${z.contrato}, 'concluido')`;
  await db`insert into public.documentos_registro (prefixo, status, ref_tabela, ref_id) values ('ENC', 'valido', 'contrato_encerramento_pedidos', ${pedidoZ})`;
  await db`insert into public.conferencias (contrato_id, tipo, fechada_em) values (${z.contrato}, 'saida', now())`;
  await db`insert into public.caucao_acertos (contrato_id, status) values (${z.contrato}, 'devolvida_integral')`;
  await db`insert into public.cobrancas_fechamento (lead_id, tipo, status, proposta_id) values (${z.lead}, 'contrato', 'pendente', ${z.proposta}), (${z.lead}, 'comissao', 'pendente', ${z.proposta})`;
  const chamadoZ = uid(191);
  await db`insert into public.chamados (id, usuario_id, status) values (${chamadoZ}, ${z.morador}, 'aberto')`;
  const antes = { moradorZ: await pend(db, z.morador), donoZ: await pend(db, z.dono) };

  // Os outros casos, montados ANTES da migração (a migração passa por todos os contratos em acerto).
  const negB = await contrato(db, 200);
  await db`insert into public.documentos_registro (prefixo, status, ref_tabela, ref_id) values ('ENC', 'valido', 'contratos', ${negB.contrato})`;
  await db`insert into public.conferencias (contrato_id, tipo, fechada_em) values (${negB.contrato}, 'saida', now())`;
  const acertoB = (await db`insert into public.caucao_acertos (contrato_id, status) values (${negB.contrato}, 'aguardando_confirmacao') returning id`)[0].id as string;
  await db`insert into public.cobrancas_fechamento (lead_id, tipo, status, proposta_id) values (${negB.lead}, 'comissao', 'pago', ${negB.proposta})`;

  const ult: Record<string, Ids> = {
    enc: await contrato(db, 300),
    saida: await contrato(db, 310),
    prazos: await contrato(db, 320),
    contrato: await contrato(db, 330, { status: "ativo" }),
    taxa: await contrato(db, 340),
    pedido: await contrato(db, 350),
  };
  for (const [k, ids] of Object.entries(ult)) await quasePronto(db, ids, k as "enc");

  const nao: Record<string, Ids> = {
    dois_pedidos: await contrato(db, 400),
    enc_errado: await contrato(db, 410),
    contestado: await contrato(db, 420),
    taxa_vencida: await contrato(db, 430),
  };
  await quasePronto(db, nao.dois_pedidos, "nada");
  await db`insert into public.contrato_encerramento_pedidos (id, contrato_id, status) values (${uid(401 + 90)}, ${nao.dois_pedidos.contrato}, 'concluido'), (${uid(402 + 90)}, ${nao.dois_pedidos.contrato}, 'concluido')`;
  // Os dois pedidos com ENC: só a regra "um pedido concluído, no máximo" segura este contrato.
  await db`insert into public.documentos_registro (prefixo, status, ref_tabela, ref_id) values ('ENC', 'valido', 'contrato_encerramento_pedidos', ${uid(401 + 90)}), ('ENC', 'valido', 'contrato_encerramento_pedidos', ${uid(402 + 90)})`;
  await quasePronto(db, nao.enc_errado, "nada");
  await db`insert into public.contrato_encerramento_pedidos (id, contrato_id, status) values (${uid(411 + 90)}, ${nao.enc_errado.contrato}, 'concluido')`;
  await quasePronto(db, nao.contestado, "nada");
  await db`insert into public.caucao_acertos (contrato_id, status, created_at) values (${nao.contestado.contrato}, 'desconto_contestado', now() + interval '1 minute')`;
  await quasePronto(db, nao.taxa_vencida, "taxa");

  const seguro = await contrato(db, 500, { garantia: "seguro_fianca" });
  await db`insert into public.documentos_registro (prefixo, status, ref_tabela, ref_id) values ('ENC', 'valido', 'contratos', ${seguro.contrato})`;
  await db`insert into public.conferencias (contrato_id, tipo, fechada_em) values (${seguro.contrato}, 'saida', now())`;

  const aberta = await contrato(db, 600);
  await db`insert into public.caucao_acertos (contrato_id, status) values (${aberta.contrato}, 'devolvida_integral')`;
  await db`insert into public.caucao_acertos (contrato_id, status, created_at) values (${aberta.contrato}, 'aguardando_confirmacao', now() + interval '1 minute')`;

  // Pista 3 (ORDEM-2396): um contrato já concluído com uma devolução por confirmar — só o ramo do acerto aberto o apanha.
  const foraDoAcerto = await contrato(db, 800, { status: "concluido" });
  await db`insert into public.caucao_acertos (contrato_id, status) values (${foraDoAcerto.contrato}, 'aguardando_confirmacao')`;

  const falha = await contrato(db, 700);
  await quasePronto(db, falha, "taxa");

  // A migração (com a correção dos contratos já presos).
  await db.unsafe(mig);

  const statusAposMigracao = await statusDe(db, z.contrato);
  // O contrato já pronto antes da migração (o seguro-fiança) conclui pela correção dos presos, na própria migração.
  const seguroFianca = await statusDe(db, seguro.contrato);
  const pendMoradorAposMigracao = await pend(db, z.morador);
  // O último evento do Z-058: a taxa paga (o webhook do Asaas escreve isto).
  await db`update public.cobrancas_fechamento set status = 'pago' where lead_id = ${z.lead} and tipo = 'comissao'`;
  const statusAposPagar = await statusDe(db, z.contrato);
  const concluidoEmPreenchido = (await db`select concluido_em is not null as ok from public.contratos where id = ${z.contrato}`)[0].ok as boolean;
  const eventos = Number((await db`select count(*)::int as n from public.contrato_eventos where contrato_id = ${z.contrato} and tipo = 'contrato_concluido'`)[0].n);
  const eventoComHora = (await db`select (e.dados ->> 'concluido_em')::timestamptz = c.concluido_em as ok
    from public.contrato_eventos e join public.contratos c on c.id = e.contrato_id
    where e.contrato_id = ${z.contrato} and e.tipo = 'contrato_concluido'`)[0]?.ok === true;
  const repetir = (await db`select public.concluir_contrato_se_pronto(${z.contrato}::uuid) as r`)[0].r as boolean;
  const eventosAposRepetir = Number((await db`select count(*)::int as n from public.contrato_eventos where contrato_id = ${z.contrato} and tipo = 'contrato_concluido'`)[0].n);
  await db`update public.chamados set status = 'resolvido' where id = ${chamadoZ}`;

  const negativaB = { antes: await statusDe(db, negB.contrato), depois: "" };
  await db`update public.caucao_acertos set status = 'devolvida_integral' where id = ${acertoB}`;
  negativaB.depois = await statusDe(db, negB.contrato);

  const ultimoEvento: ProvaDa0389["ultimoEvento"] = {};
  for (const [k, ids] of Object.entries(ult)) {
    const a = await statusDe(db, ids.contrato);
    if (k === "enc") await db`insert into public.documentos_registro (prefixo, status, ref_tabela, ref_id) values ('ENC', 'valido', 'contratos', ${ids.contrato})`;
    if (k === "saida") await db`update public.conferencias set fechada_em = now() where contrato_id = ${ids.contrato}`;
    if (k === "prazos") await db`update public.caucao_prazos set devolvida_em = now() where contrato_id = ${ids.contrato}`;
    if (k === "contrato") await db`update public.contratos set status = 'encerrado_em_acerto' where id = ${ids.contrato}`;
    if (k === "taxa") await db`update public.cobrancas_fechamento set status = 'cancelado' where lead_id = ${ids.lead}`;
    if (k === "pedido") await db`update public.contrato_encerramento_pedidos set status = 'concluido' where contrato_id = ${ids.contrato}`;
    ultimoEvento[k] = { antes: a, depois: await statusDe(db, ids.contrato) };
  }

  const naoConclui: Record<string, string> = {};
  for (const [k, ids] of Object.entries(nao)) {
    await db`select public.concluir_contrato_se_pronto(${ids.contrato}::uuid)`;
    naoConclui[k] = await statusDe(db, ids.contrato);
  }

  // A falha do fecho não derruba a escrita de origem: o evento "contrato_concluido" passa a ser recusado.
  await db.unsafe(`alter table public.contrato_eventos add constraint e1419_prova_recusa check (tipo <> 'contrato_concluido') not valid`);
  const erroFalha = await erroDe(() => db`update public.cobrancas_fechamento set status = 'pago' where lead_id = ${falha.lead}`);
  const falhaNaoDerruba = {
    taxa: String((await db`select status from public.cobrancas_fechamento where lead_id = ${falha.lead}`)[0].status),
    contrato: await statusDe(db, falha.contrato),
    erro: erroFalha,
  };
  await db.unsafe(`alter table public.contrato_eventos drop constraint e1419_prova_recusa`);

  const reaplicarErro = await erroDe(() => db.unsafe(apl));
  const reaplicar = {
    erro: reaplicarErro,
    registos: Number((await db`select count(*)::int as n from supabase_migrations.schema_migrations where name = '0389_fecho_do_contrato_e1419'`)[0].n),
    statusZ: await statusDe(db, z.contrato),
  };

  const z_ = {
    statusAposMigracao, pendMoradorAposMigracao, statusAposPagar, concluidoEmPreenchido, eventos, repetir, eventosAposRepetir, eventoComHora,
    pendMoradorFinal: await pend(db, z.morador), pendDonoFinal: await pend(db, z.dono),
  };
  const emAcertoCaucaoAberta = await pend(db, aberta.morador);
  const acertoAbertoForaDoAcerto = await pend(db, foraDoAcerto.morador);

  const rbErro = await erroDe(() => db.unsafe(rb));
  const rollback = {
    erro: rbErro,
    statusZ: await statusDe(db, z.contrato),
    eventos: Number((await db`select count(*)::int as n from public.contrato_eventos where tipo = 'contrato_concluido'`.catch(() => [{ n: -1 }]))[0].n),
    pendMoradorZ: await pend(db, z.morador),
    funcoes: Number((await db`select count(*)::int as n from pg_proc where proname in ('caucao_fechada', 'contrato_pronto_para_concluir', 'concluir_contrato_se_pronto', 'concluir_contrato_pelo_evento')`)[0].n),
    colunas: Number((await db`select count(*)::int as n from information_schema.columns where (table_name, column_name) in (('contratos', 'concluido_em'), ('conferencias', 'chaves_entregues_em'))`)[0].n),
    registos: Number((await db`select count(*)::int as n from supabase_migrations.schema_migrations where name = '0389_fecho_do_contrato_e1419'`)[0].n),
  };

  return { antes, z: z_, negativaB, ultimoEvento, naoConclui, seguroFianca, emAcertoCaucaoAberta, acertoAbertoForaDoAcerto, falhaNaoDerruba, reaplicar, rollback };
}

const tipos = (p: Pend) => p.map((x) => x.tipo).sort().join(",");

/** O que falha na prova (vazio = passa). */
export function falhasDa0389(p: ProvaDa0389): string[] {
  const f: string[] = [];
  const se = (cond: boolean, msg: string) => cond || f.push(msg);
  se(tipos(p.antes.moradorZ) === "caucao,chamado,pagamento,pagamento", `antes (0385): o morador do Z-058 tinha caução, chamado e as duas linhas de cobrança (deu ${tipos(p.antes.moradorZ)})`);
  se(p.antes.donoZ.some((x) => x.tipo === "caucao"), "antes (0385): o dono do Z-058 tinha a caução por pendência");
  se(p.z.statusAposMigracao === "encerrado_em_acerto", `negativa A: com a taxa pendente o contrato não conclui (ficou ${p.z.statusAposMigracao})`);
  se(tipos(p.z.pendMoradorAposMigracao) === "chamado,pagamento", `negativa A: a lista mostra a cobrança (uma) e o chamado, não a caução (deu ${tipos(p.z.pendMoradorAposMigracao)})`);
  se(p.z.statusAposPagar === "concluido", `positiva: paga a taxa, o contrato conclui sozinho, com o chamado aberto (ficou ${p.z.statusAposPagar})`);
  se(p.z.concluidoEmPreenchido, "a conclusão fica com data e hora (concluido_em)");
  se(p.z.eventos === 1, `a conclusão regista UM evento contrato_concluido (deu ${p.z.eventos})`);
  se(p.z.repetir === false && p.z.eventosAposRepetir === 1, "repetir não muda nada (sem segundo evento)");
  se(p.z.eventoComHora, "o evento contrato_concluido leva a data e hora da conclusão (dados.concluido_em = contratos.concluido_em)");
  se(p.z.pendMoradorFinal.length === 0, `positiva: resolvido o chamado, o apagar passa para o morador (deu ${tipos(p.z.pendMoradorFinal)})`);
  se(p.z.pendDonoFinal.length === 0, `positiva: o apagar passa para o dono — a reserva "contrato" não é cobrança (deu ${tipos(p.z.pendDonoFinal)})`);
  se(p.negativaB.antes === "encerrado_em_acerto", `negativa B: sem a confirmação do morador não conclui (ficou ${p.negativaB.antes})`);
  se(p.negativaB.depois === "concluido", `negativa B: confirmada a devolução (o último evento), conclui (ficou ${p.negativaB.depois})`);
  for (const [k, v] of Object.entries(p.ultimoEvento)) {
    se(v.antes !== "concluido", `último evento ${k}: antes dele não conclui (ficou ${v.antes})`);
    se(v.depois === "concluido", `último evento ${k}: conclui (ficou ${v.depois})`);
  }
  for (const [k, v] of Object.entries(p.naoConclui)) se(v === "encerrado_em_acerto", `não conclui com ${k} (ficou ${v})`);
  se(p.seguroFianca === "concluido", `o seguro-fiança conclui sem acerto de caução (ficou ${p.seguroFianca})`);
  se(tipos(p.acertoAbertoForaDoAcerto) === "caucao", `fora do acerto, a devolução por confirmar continua pendência de caução (deu ${tipos(p.acertoAbertoForaDoAcerto)})`);
  se(tipos(p.emAcertoCaucaoAberta) === "caucao", `em acerto com a caução por confirmar, a caução continua pendência (deu ${tipos(p.emAcertoCaucaoAberta)})`);
  se(p.falhaNaoDerruba.erro === null && p.falhaNaoDerruba.taxa === "pago", `uma falha do fecho não derruba a escrita de origem (erro ${p.falhaNaoDerruba.erro}; taxa ${p.falhaNaoDerruba.taxa})`);
  se(p.falhaNaoDerruba.contrato === "encerrado_em_acerto", `com o fecho a falhar, o contrato fica em acerto (ficou ${p.falhaNaoDerruba.contrato})`);
  se(p.reaplicar.erro === null && p.reaplicar.registos === 1 && p.reaplicar.statusZ === "concluido", `reaplicar não muda nada e regista uma vez (${JSON.stringify(p.reaplicar)})`);
  se(p.rollback.erro === null, `o rollback corre (${p.rollback.erro})`);
  se(p.rollback.statusZ === "encerrado_em_acerto", `o rollback devolve o concluído a em acerto (ficou ${p.rollback.statusZ})`);
  se(p.rollback.eventos === 0, `o rollback apaga os eventos contrato_concluido (ficaram ${p.rollback.eventos})`);
  se(p.rollback.pendMoradorZ.some((x) => x.tipo === "caucao"), "o rollback repõe a 0385 (a caução do Z-058 volta a contar)");
  se(p.rollback.funcoes === 0 && p.rollback.colunas === 0 && p.rollback.registos === 0, `o rollback tira funções, colunas e o registo (${JSON.stringify(p.rollback)})`);
  return f;
}
