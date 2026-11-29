import postgres from "postgres";
import { randomBytes } from "node:crypto";
import { FORMA_DE_ANTES as FORMA_DA_0372 } from "./prova-0372.ts";

/*
  E1261 PR 2 / 0373 (ESPEC-E1261 v18, secções 4.2 e 4.3; PRONTIDAO-E1261-PR2-v6, secções 3.3, 3.10 e 4; lote 31; regra da
  casa: a trava que afirma comportamento é EXECUTADA num banco descartável) — a prova executada da 0373, no desenho da 0372.
  A forma de antes é a da prova da 0372 com a PRÓPRIA 0372 aplicada por cima (a produção de hoje). Corre lá a 0373, o
  aplicar e o rollback de produção TAL COMO ESTÃO, e a função responder_descontos_caucao de verdade:
   - APLICA: sem erro; as linhas ficam iguais; as cinco colunas nascem vazias; o estado "retirado" e o terceiro motivo
     entram nas regras, com a coerência do retirado; reaplica sem efeito;
   - A FUNÇÃO: o envio igual grava tudo; o segundo envio é recusado (I23); a lista que perdeu itens grava os que restam e
     devolve os descartados (I24), a contestação fica (I36); todos retirados não grava nada (I37); outra diferença recusa
     tudo (I38); fora da janela recusa, com ou sem retirada (I39); sem a hora do aviso, o prazo não corre (I27); a resposta
     incoerente é 22023 (I9, I21); dois envios ao mesmo tempo dão um só; só o serviço a executa;
   - ROLLBACK: com dados nas colunas novas, ou com um item retirado, ou com o terceiro motivo, FALHA sem mudar nada;
     limpo, repõe as regras e as colunas de antes, tira a função e o registo; depois, aplica de novo.
*/
const VERSAO = "20261129000373";
export const COLUNAS_NOVAS_0373: [string, string][] = [
  ["caucao_desconto_itens", "retirado_em"],
  ["caucao_desconto_itens", "status_antes_retirada"],
  ["caucao_prazos", "respostas_em"],
  ["caucao_prazos", "lembrete_resposta_em"],
  ["caucao_prazos", "aviso_fim_janela_em"],
];
const TABELAS = ["caucao_prazos", "caucao_desconto_itens"];
const ASSINATURA = "public.responder_descontos_caucao(uuid, timestamptz, jsonb)";

const ids = {
  contrato: "11111111-1111-4111-8111-111111111111",
  outro: "11111111-1111-4111-8111-111111111112",
  dono: "22222222-2222-4222-8222-222222222222",
  entrada: "33333333-3333-4333-8333-333333333333",
  saida: "33333333-3333-4333-8333-333333333334",
  itemEntrada: "44444444-4444-4444-8444-444444444444",
  itemSaida: "44444444-4444-4444-8444-444444444445",
  d1: "55555555-5555-4555-8555-555555555551",
  d2: "55555555-5555-4555-8555-555555555552",
  d3: "55555555-5555-4555-8555-555555555553",
  doOutro: "55555555-5555-4555-8555-555555555559",
};
const FOTO = `${ids.dono}/1764000000000-sala.jpg`;
const COMPROVANTE = `${ids.dono}/7c9e6679-7425-40de-944b-e07fc1f90ae7.pdf`;
const AVISO = "2026-11-10T12:00:00.000Z";
const DENTRO = "2026-11-12T12:00:00.000Z";
const FORA = "2026-11-15T12:00:00.001Z";
/** H2 (ORDEM-DUET 1419): o instante exato do fim — a hora do aviso mais 120 horas. No fim, já terminou (M22 do E1248). */
const NO_FIM = "2026-11-15T12:00:00.000Z";

type Resposta = { ok: boolean; motivo?: string; aceitos?: number; contestados?: number; descartados?: string[] };
export type ProvaDa0373 = {
  aplica: { erroMigracao: string | null; erro: string | null; iguais: boolean; vazias: boolean; tipos: Record<string, string | null> };
  reaplica: { erroMigracao: string | null; erro: string | null; mesmoRetrato: boolean; registos: number; nome: string | null };
  regras: { aceites: Record<string, string | null>; recusadas: Record<string, string | null> };
  funcao: {
    erro?: string;
    acesso: { securityDefiner: boolean; searchPath: boolean; anon: boolean; authenticated: boolean; servico: boolean };
    igual: { resposta: Resposta; estados: Record<string, string>; contestacao: string | null; contestadoEm: boolean; respostasEm: boolean };
    segundo: { resposta: Resposta };
    perdeuUm: { resposta: Resposta; estados: Record<string, string>; contestadoEm: boolean };
    todosRetirados: { resposta: Resposta; respostasEm: boolean; mudou: boolean };
    outraDiferenca: { faltaUm: Resposta; deOutroContrato: Resposta; mudou: boolean };
    fora: { noFimExato: Resposta; semRetirada: Resposta; comRetirada: Resposta; mudou: boolean };
    semAviso: { resposta: Resposta };
    /** Cada item que resta tem de estar por responder (3.3): um já respondido, sem a hora do envio, recusa tudo. */
    jaRespondidoSemHora: { resposta: Resposta; mudou: boolean };
    incoerentes: { respostaEstranha: string | null; motivoCurto: string | null; motivoLongo: string | null; mudou: boolean };
    simultaneos: { esperou: boolean; oks: number; jaRespondidos: number; erros: string[] };
  };
  rollbackComDados: Record<string, { erro: string | null; colunas: number; registo: number; nadaMudou: boolean }>;
  rollback: { erro: string | null; colunasIguais: boolean; regrasIguais: boolean; registo: number; funcaoSai: boolean };
  aplicaDeNovo: { erro: string | null; colunas: number };
};

const noBanco = (url: string, banco: string): string => {
  const u = new URL(url);
  u.pathname = `/${banco}`;
  return u.toString();
};

/** Corre a 0373, o aplicar e o rollback (os arquivos de produção, sem mudar um carácter) num banco descartável. */
export async function provarA0373(urlDoServidor: string, mig0372: string, migracao: string, aplicar: string, rollback: string): Promise<ProvaDa0373> {
  const banco = `prova_0373_${randomBytes(4).toString("hex")}`;
  const adm = postgres(urlDoServidor, { max: 1, onnotice: () => undefined });
  try {
    await adm.unsafe(`create database ${banco}`);
    const url = noBanco(urlDoServidor, banco);
    const db = postgres(url, { max: 1, onnotice: () => undefined });
    try {
      return await osCasos(db, url, mig0372, migracao, aplicar, rollback);
    } finally {
      await db.end();
    }
  } finally {
    await adm.unsafe(`drop database if exists ${banco} with (force)`).catch(() => undefined);
    await adm.end();
  }
}

async function semear(db: postgres.Sql, mig0372: string) {
  await db.unsafe(FORMA_DA_0372);
  await db.unsafe(`do $r$ begin if not exists (select 1 from pg_roles where rolname = 'service_role') then create role service_role nologin; end if; end $r$;`);
  await db.unsafe(mig0372);
  await db.unsafe(`insert into auth.users (id) values ('${ids.dono}');
    insert into public.contratos (id) values ('${ids.contrato}'), ('${ids.outro}');
    insert into public.conferencias (id, contrato_id, tipo) values ('${ids.entrada}', '${ids.contrato}', 'entrada'), ('${ids.saida}', '${ids.contrato}', 'saida');
    insert into public.conferencia_itens (id, conferencia_id, parte, comodo, descricao, foto_path) values
      ('${ids.itemEntrada}', '${ids.entrada}', 'proprietario', 'Sala', 'Sofá inteiro', '${FOTO}'),
      ('${ids.itemSaida}', '${ids.saida}', 'proprietario', 'Sala', 'Sofá rasgado', '${FOTO}');
    insert into public.caucao_prazos (contrato_id, saida_em, parecer_em, aviso_parecer_em) values ('${ids.contrato}', '2026-11-08', '${AVISO}', '${AVISO}'), ('${ids.outro}', '2026-11-08', '${AVISO}', '${AVISO}');`);
  const item = (id: string, contrato: string, valor: number) =>
    `('${id}', '${contrato}', 'dano', 'Sala', 'Sofá rasgado', ${valor}, '${FOTO}', '${FOTO}', '${COMPROVANTE}', '${ids.itemSaida}', '${ids.itemEntrada}')`;
  await db.unsafe(`insert into public.caucao_desconto_itens (id, contrato_id, categoria, comodo, descricao, valor, foto_entrada_path, foto_saida_path, comprovante_path, item_saida_id, item_entrada_id) values
    ${item(ids.d1, ids.contrato, 300)}, ${item(ids.d2, ids.contrato, 200)}, ${item(ids.d3, ids.contrato, 100)}, ${item(ids.doOutro, ids.outro, 50)}`);
}

const retratoLinhas = async (db: postgres.Sql) =>
  JSON.stringify([
    await db`select contrato_id, saida_em, parecer_em, liberacao_integral_em, liberacao_motivo, devolvida_em, aviso_parecer_em from public.caucao_prazos order by contrato_id`,
    await db`select id, status, valor, contestacao_texto, contestado_em from public.caucao_desconto_itens order by id`,
  ]);
const colunas = async (db: postgres.Sql) =>
  JSON.stringify(await db`select table_name, column_name, data_type, is_nullable, column_default from information_schema.columns where table_schema = 'public' and table_name = any(${TABELAS}) order by table_name, column_name`);
const regras = async (db: postgres.Sql) =>
  JSON.stringify(await db`select conrelid::regclass::text as t, conname, pg_get_constraintdef(oid) as def from pg_constraint where conrelid = any(array['public.caucao_prazos'::regclass, 'public.caucao_desconto_itens'::regclass]) order by 1, 2`);
const quantasNovas = async (db: postgres.Sql) => {
  let n = 0;
  for (const [t, c] of COLUNAS_NOVAS_0373) n += Number((await db`select count(*)::int as n from information_schema.columns where table_schema = 'public' and table_name = ${t} and column_name = ${c}`)[0].n);
  return n;
};
const registos = async (db: postgres.Sql) => db<{ name: string }[]>`select name from supabase_migrations.schema_migrations where version = ${VERSAO}`;

async function casosDaFuncao(db: postgres.Sql, url: string): Promise<ProvaDa0373["funcao"]> {
  const repor = async () => {
    await db.unsafe(`update public.caucao_desconto_itens set status = 'proposto', contestacao_texto = null, contestado_em = null, retirado_em = null, status_antes_retirada = null`);
    await db.unsafe(`update public.caucao_prazos set respostas_em = null, aviso_parecer_em = '${AVISO}'`);
  };
  const retirar = (id: string) => db.unsafe(`update public.caucao_desconto_itens set status_antes_retirada = status, status = 'retirado', retirado_em = '${DENTRO}' where id = '${id}'`);
  const estados = async () => Object.fromEntries((await db`select id, status from public.caucao_desconto_itens where contrato_id = ${ids.contrato}`).map((r) => [String(r.id).slice(-1), String(r.status)]));
  const respostasEm = async () => !!(await db`select respostas_em from public.caucao_prazos where contrato_id = ${ids.contrato}`)[0].respostas_em;
  const enviar = (sql: postgres.Sql, agora: string, lista: unknown[]) =>
    sql`select public.responder_descontos_caucao(${ids.contrato}::uuid, ${agora}::timestamptz, ${sql.json(lista as postgres.JSONValue)}) as r`.then((r) => r[0].r as Resposta);
  const erroDe = async (agora: string, lista: unknown[]): Promise<string | null> => {
    try {
      await enviar(db, agora, lista);
      return null;
    } catch (e) {
      return (e as { code?: string }).code ?? "sem código";
    }
  };
  const tres = (r2: "aceito" | "contestado" = "contestado") => [
    { id: ids.d1, resposta: "aceito" },
    { id: ids.d2, resposta: r2, motivo: "O sofá já estava rasgado na entrada." },
    { id: ids.d3, resposta: "aceito" },
  ];

  const [def] = await db`select prosecdef as d, coalesce(array_to_string(proconfig, ','), '') as c from pg_proc where oid = to_regprocedure(${ASSINATURA})`;
  const pode = async (papel: string) => (def ? Boolean((await db`select has_function_privilege(${papel}, ${ASSINATURA}, 'execute') as p`)[0].p) : false);
  const acesso = { securityDefiner: !!def?.d, searchPath: String(def?.c ?? "").includes("search_path=public"), anon: await pode("anon"), authenticated: await pode("authenticated"), servico: await pode("service_role") };

  await repor();
  const r1 = await enviar(db, DENTRO, tres());
  const [contestado] = await db`select contestacao_texto, contestado_em from public.caucao_desconto_itens where id = ${ids.d2}`;
  const igual = { resposta: r1, estados: await estados(), contestacao: (contestado?.contestacao_texto as string | null) ?? null, contestadoEm: new Date(contestado?.contestado_em as string).toISOString() === DENTRO, respostasEm: await respostasEm() };
  const segundo = { resposta: await enviar(db, DENTRO, tres()) };

  // I24 e I36: o d3 retirado enquanto o morador respondia; a contestação do d2 fica.
  await repor();
  await retirar(ids.d3);
  const r3 = await enviar(db, DENTRO, tres());
  const [c3] = await db`select contestado_em from public.caucao_desconto_itens where id = ${ids.d2}`;
  const perdeuUm = { resposta: r3, estados: await estados(), contestadoEm: new Date(c3?.contestado_em as string).toISOString() === DENTRO };

  // I37: todos retirados.
  await repor();
  for (const i of [ids.d1, ids.d2, ids.d3]) await retirar(i);
  const antes37 = await retratoLinhas(db);
  const r37 = await enviar(db, DENTRO, tres());
  const todosRetirados = { resposta: r37, respostasEm: await respostasEm(), mudou: (await retratoLinhas(db)) !== antes37 };

  // I38: falta um item que resta; ou vem um item de outro contrato.
  await repor();
  const antes38 = await retratoLinhas(db);
  const faltaUm = await enviar(db, DENTRO, tres().slice(0, 2));
  const deOutroContrato = await enviar(db, DENTRO, [...tres(), { id: ids.doOutro, resposta: "aceito" }]);
  const outraDiferenca = { faltaUm, deOutroContrato, mudou: (await retratoLinhas(db)) !== antes38 };

  // I8 e I39: um milissegundo depois do fim; e com um item retirado entretanto.
  await repor();
  const noFimExato = await enviar(db, NO_FIM, tres());
  const semRetirada = await enviar(db, FORA, tres());
  await retirar(ids.d3);
  const antes39 = await retratoLinhas(db);
  const comRetirada = await enviar(db, FORA, tres());
  const fora = { noFimExato, semRetirada, comRetirada, mudou: (await retratoLinhas(db)) !== antes39 };

  // I27: sem a hora do aviso, o prazo não corre.
  await repor();
  await db.unsafe(`update public.caucao_prazos set aviso_parecer_em = null where contrato_id = '${ids.contrato}'`);
  const semAviso = { resposta: await enviar(db, "2027-01-01T00:00:00.000Z", tres("aceito")) };

  // Um item já respondido sem a hora do envio (dado incoerente): a função recusa a lista inteira, e nada muda.
  await repor();
  await db.unsafe(`update public.caucao_desconto_itens set status = 'aceito' where id = '${ids.d1}'`);
  const antesJr = await retratoLinhas(db);
  const rJr = await enviar(db, DENTRO, tres());
  const jaRespondidoSemHora = { resposta: rJr, mudou: (await retratoLinhas(db)) !== antesJr };

  // I9 e I21: a resposta que não é uma das duas; o motivo com 4 e com 501 letras.
  await repor();
  const antesInc = await retratoLinhas(db);
  const incoerentes = {
    respostaEstranha: await erroDe(DENTRO, [{ id: ids.d1, resposta: "talvez" }, ...tres().slice(1)]),
    motivoCurto: await erroDe(DENTRO, [tres()[0], { id: ids.d2, resposta: "contestado", motivo: "abcd" }, tres()[2]]),
    motivoLongo: await erroDe(DENTRO, [tres()[0], { id: ids.d2, resposta: "contestado", motivo: "x".repeat(501) }, tres()[2]]),
    mudou: false,
  };
  incoerentes.mudou = (await retratoLinhas(db)) !== antesInc;

  // Dois envios ao mesmo tempo, por duas ligações: o segundo espera pela linha e responde "já respondido".
  await repor();
  const a = postgres(url, { max: 1, onnotice: () => undefined });
  const b = postgres(url, { max: 1, onnotice: () => undefined });
  const respostas: Resposta[] = [];
  const erros: string[] = [];
  let esperouMs = 0;
  try {
    const primeiro = a.begin(async (sql) => {
      respostas.push(await enviar(sql as unknown as postgres.Sql, DENTRO, tres()));
      await sql`select pg_sleep(0.4)`;
    });
    await new Promise((r) => setTimeout(r, 100));
    const t0 = Date.now();
    const segundoEnvio = enviar(b, DENTRO, tres("aceito")).then((r) => void (respostas.push(r), (esperouMs = Date.now() - t0)));
    for (const x of await Promise.allSettled([primeiro, segundoEnvio])) if (x.status === "rejected") erros.push(String(x.reason));
  } finally {
    await a.end();
    await b.end();
  }
  const simultaneos = { esperou: esperouMs >= 200, oks: respostas.filter((r) => r.ok).length, jaRespondidos: respostas.filter((r) => !r.ok && r.motivo === "ja_respondido").length, erros };
  await repor();
  return { acesso, igual, segundo, perdeuUm, todosRetirados, outraDiferenca, fora, semAviso, jaRespondidoSemHora, incoerentes, simultaneos };
}

async function osCasos(db: postgres.Sql, url: string, mig0372: string, mig: string, apl: string, rb: string): Promise<ProvaDa0373> {
  const tentar = async (texto: string): Promise<string | null> => {
    try {
      await db.unsafe(texto);
      return null;
    } catch (e) {
      await db.unsafe("rollback").catch(() => undefined);
      return e instanceof Error ? e.message : String(e);
    }
  };

  await semear(db, mig0372);
  const erroMig1 = await tentar(mig);
  const erroMig2 = await tentar(mig);

  await semear(db, mig0372);
  const linhasAntes = await retratoLinhas(db);
  const colunasAntes = await colunas(db);
  const regrasAntes = await regras(db);
  const erro1 = await tentar(apl);
  const tipos: Record<string, string | null> = {};
  for (const [t, c] of COLUNAS_NOVAS_0373) tipos[`${t}.${c}`] = (await db`select data_type as d from information_schema.columns where table_schema = 'public' and table_name = ${t} and column_name = ${c}`)[0]?.d ?? null;
  let vazias = false;
  try {
    const [x] = await db.unsafe("select count(*)::int as n from public.caucao_desconto_itens where retirado_em is not null or status_antes_retirada is not null");
    const [y] = await db.unsafe("select count(*)::int as n from public.caucao_prazos where respostas_em is not null or lembrete_resposta_em is not null or aviso_fim_janela_em is not null");
    vazias = Number(x.n) + Number(y.n) === 0;
  } catch {
    vazias = false;
  }
  const aplica = { erroMigracao: erroMig1, erro: erro1, iguais: (await retratoLinhas(db)) === linhasAntes, vazias, tipos };
  const retratoDepois = JSON.stringify([await colunas(db), await regras(db)]);
  const erro2 = await tentar(apl);
  const reg = await registos(db);
  const reaplica = { erroMigracao: erroMig2, erro: erro2, mesmoRetrato: JSON.stringify([await colunas(db), await regras(db)]) === retratoDepois, registos: reg.length, nome: reg[0]?.name ?? null };

  // As regras (cada uma numa escrita; o erro de cada uma, ou null), sempre desfeitas a seguir.
  const desfaz = async (texto: string) => {
    const e = await tentar(`begin; ${texto}; rollback;`);
    return e;
  };
  const regrasR = {
    aceites: {
      "o item retirado, com a hora e a resposta anterior": await desfaz(`update public.caucao_desconto_itens set status_antes_retirada = 'aceito', status = 'retirado', retirado_em = now() where id = '${ids.d1}'`),
      "o item retirado de um proposto, sem resposta anterior": await desfaz(`update public.caucao_desconto_itens set status = 'retirado', retirado_em = now() where id = '${ids.d1}'`),
      "o terceiro motivo da liberação": await desfaz(`update public.caucao_prazos set liberacao_integral_em = now(), liberacao_motivo = 'descontos_retirados' where contrato_id = '${ids.contrato}'`),
      "os dois motivos de antes": (await desfaz(`update public.caucao_prazos set liberacao_integral_em = now(), liberacao_motivo = 'silencio' where contrato_id = '${ids.contrato}'`)) ?? (await desfaz(`update public.caucao_prazos set liberacao_integral_em = now(), liberacao_motivo = 'parecer_sem_desconto' where contrato_id = '${ids.contrato}'`)),
    },
    recusadas: {
      "o retirado sem a hora": await desfaz(`update public.caucao_desconto_itens set status = 'retirado' where id = '${ids.d1}'`),
      "a hora sem o retirado": await desfaz(`update public.caucao_desconto_itens set retirado_em = now() where id = '${ids.d1}'`),
      "a resposta anterior num item que não foi retirado": await desfaz(`update public.caucao_desconto_itens set status_antes_retirada = 'aceito' where id = '${ids.d1}'`),
      "a resposta anterior \"retirado\"": await desfaz(`update public.caucao_desconto_itens set status_antes_retirada = 'retirado', status = 'retirado', retirado_em = now() where id = '${ids.d1}'`),
      "um estado fora dos quatro": await desfaz(`update public.caucao_desconto_itens set status = 'apagado' where id = '${ids.d1}'`),
      "um motivo fora dos três": await desfaz(`update public.caucao_prazos set liberacao_integral_em = now(), liberacao_motivo = 'outro' where contrato_id = '${ids.contrato}'`),
    },
  };

  const funcao = await casosDaFuncao(db, url).catch((e: unknown) => ({ erro: e instanceof Error ? e.message : String(e) }) as ProvaDa0373["funcao"]);

  // Rollback com dado novo, um de cada vez: falha, e nada muda.
  const rollbackComDados: ProvaDa0373["rollbackComDados"] = {};
  const comDado: Record<string, string> = {
    "uma hora dos prazos (o lembrete ao morador)": `update public.caucao_prazos set lembrete_resposta_em = now() where contrato_id = '${ids.contrato}'`,
    "um item retirado": `update public.caucao_desconto_itens set status = 'retirado', retirado_em = now() where id = '${ids.d1}'`,
    "o terceiro motivo": `update public.caucao_prazos set liberacao_integral_em = now(), liberacao_motivo = 'descontos_retirados' where contrato_id = '${ids.contrato}'`,
  };
  for (const [nome, escrita] of Object.entries(comDado)) {
    await tentar(escrita);
    const antes = JSON.stringify([await colunas(db), await regras(db), await retratoLinhas(db)]);
    const erro = await tentar(rb);
    rollbackComDados[nome] = { erro, colunas: await quantasNovas(db), registo: (await registos(db)).length, nadaMudou: JSON.stringify([await colunas(db), await regras(db), await retratoLinhas(db)]) === antes };
    await tentar(`update public.caucao_desconto_itens set status = 'proposto', retirado_em = null, status_antes_retirada = null; update public.caucao_prazos set lembrete_resposta_em = null, liberacao_integral_em = null, liberacao_motivo = null`);
  }

  // Rollback limpo: repõe as regras e as colunas de antes, tira a função e o registo.
  const erroRb = await tentar(rb);
  const rollback = {
    erro: erroRb,
    colunasIguais: (await colunas(db)) === colunasAntes,
    regrasIguais: (await regras(db)) === regrasAntes,
    registo: (await registos(db)).length,
    funcaoSai: Number((await db`select count(*)::int as n from pg_proc where proname = 'responder_descontos_caucao'`)[0].n) === 0,
  };
  const erroDeNovo = await tentar(apl);
  const aplicaDeNovo = { erro: erroDeNovo, colunas: await quantasNovas(db) };
  return { aplica, reaplica, regras: regrasR, funcao, rollbackComDados, rollback, aplicaDeNovo };
}
