/*
  A prova EXECUTADA da 0375 (E1261 PR 4; lote 36, 3; lote 37; lote 38, 1 e 5), no molde da t1817. Num banco descartável com a
  0372, a 0373 e o aplicar-0374 de produção (a semente é a da prova da 0374), corre a 0375, o aplicar-0375 e o rollback, TAL
  COMO ESTÃO:
   - o aceite fora dos limites deixa a proposta sem efeito e responde fora_dos_limites, com o piso e a caução;
   - as três funções da disputa recusam com 22023 um valor que não seja em centavos;
   - o aceite responde sem_efeito, separado de ja_respondida;
   - o rollback repõe as funções da 0374, letra a letra, e o aplicar corre de novo.
*/
import postgres from "postgres";
import { randomBytes } from "node:crypto";
import { DEPOIS, DOC, ids, noBanco, semear } from "./prova-0374.ts";

type R = { ok: boolean; motivo?: string; [k: string]: unknown };
const FUNCOES = {
  propor: "public.propor_acordo_caucao(uuid, text, uuid, numeric, timestamptz, uuid)",
  aceitar: "public.aceitar_acordo_caucao(uuid, uuid, text, uuid, timestamptz)",
  resultado: "public.registrar_resultado_caucao(uuid, text, numeric, text, text, uuid, timestamptz)",
};
export type ProvaDa0375 = {
  aplica: { erroMigracao: string | null; erro: string | null; reaplica: string | null; registos: number; nome: string | null };
  acesso: Record<string, { securityDefiner: boolean; searchPath: boolean; anon: boolean; authenticated: boolean; servico: boolean }>;
  casos: {
    erro?: string;
    foraDosLimites: { r: R; proposta: string | null; fim: string | null };
    depoisSemEfeito: R;
    recusada: R;
    aceiteNormal: R;
    centavos: { propor: string | null; resultado: string | null; proporCentavoCerto: boolean; resultadoCentavoCerto: boolean };
    /** L6 (mordida do PR 4): a caução desce abaixo do valor proposto (uma parte anulada depois da proposta). */
    tetoDepoisDaAnulacao: { proposta: R; r: R; status: string | null; fim: string | null };
    /** L7 (mordida do PR 4): a proposta exactamente igual ao piso é aceite. */
    pisoExacto: { proposta: R; r: R; status: string | null; saida: string | null; valor: number | null };
  };
  rollback: { erro: string | null; funcoesDa0374: boolean; registos: number; aplicaDeNovo: string | null };
};

export async function provarA0375(urlDoServidor: string, mig0372: string, mig0373: string, aplicar0374: string, mig0375: string, aplicar0375: string, rollback0375: string): Promise<ProvaDa0375> {
  const banco = `prova_0375_${randomBytes(4).toString("hex")}`;
  const adm = postgres(urlDoServidor, { max: 1, onnotice: () => undefined });
  try {
    await adm.unsafe(`create database ${banco}`);
    const db = postgres(noBanco(urlDoServidor, banco), { max: 1, onnotice: () => undefined });
    try {
      return await osCasos(db, mig0372, mig0373, aplicar0374, mig0375, aplicar0375, rollback0375);
    } finally {
      await db.end();
    }
  } finally {
    await adm.unsafe(`drop database if exists ${banco} with (force)`).catch(() => undefined);
    await adm.end();
  }
}

async function osCasos(db: postgres.Sql, mig0372: string, mig0373: string, apl0374: string, mig: string, apl: string, rb: string): Promise<ProvaDa0375> {
  const tentar = async (texto: string): Promise<string | null> => {
    try {
      await db.unsafe(texto);
      return null;
    } catch (e) {
      await db.unsafe("rollback").catch(() => undefined);
      return e instanceof Error ? e.message : String(e);
    }
  };
  const definicoes = async () => JSON.stringify(await Promise.all(Object.values(FUNCOES).map(async (f) => (await db`select pg_get_functiondef(to_regprocedure(${f})) as d`)[0]?.d ?? null)));
  const registos = async () => db`select name from supabase_migrations.schema_migrations where version = '20261129000375'`;

  // A semente da 0374, com a caução de R$ 1.000 (d1 R$ 300 contestado, d2 R$ 200 aceito: o piso é R$ 500).
  await semear(db, mig0372, mig0373);
  await db.unsafe("create schema if not exists supabase_migrations; create table if not exists supabase_migrations.schema_migrations (version text primary key, name text, statements text[])");
  const e0374 = await tentar(apl0374);
  if (e0374) throw new Error(`o aplicar-0374 não correu: ${e0374}`);
  const antes = await definicoes();
  const erroMigracao = await tentar(mig);
  // De volta à 0374, para provar o aplicar de produção, que é o que corre.
  await tentar(apl0374);
  const erro = await tentar(apl);
  const reaplica = await tentar(apl);
  const reg = await registos();
  const aplica = { erroMigracao, erro, reaplica, registos: reg.length, nome: (reg[0]?.name as string | undefined) ?? null };

  const acesso: ProvaDa0375["acesso"] = {};
  for (const [nome, f] of Object.entries(FUNCOES)) {
    const [def] = await db`select prosecdef as d, coalesce(array_to_string(proconfig, ','), '') as c from pg_proc where oid = to_regprocedure(${f})`;
    const pode = async (papel: string) => (def ? Boolean((await db`select has_function_privilege(${papel}, ${f}, 'execute') as p`)[0].p) : false);
    acesso[nome] = { securityDefiner: !!def?.d, searchPath: String(def?.c ?? "").includes("search_path=public"), anon: await pode("anon"), authenticated: await pode("authenticated"), servico: await pode("service_role") };
  }

  const casos = await (async (): Promise<ProvaDa0375["casos"]> => {
    const repor = () => db.unsafe(`delete from public.caucao_propostas_acordo where contrato_id = '${ids.contrato}';
      update public.caucao_prazos set disputa_fim_em = null, disputa_saida = null, disputa_valor = null, disputa_documento_path = null, disputa_registrado_por = null, disputa_registrado_papel = null, disputa_proposta_id = null, disputa_movimento_em = null, aviso_arquivamento_em = null where contrato_id = '${ids.contrato}';
      update public.pagamentos_bloco set anulado_em = null where contrato_id = '${ids.contrato}' and tipo = 'caucao' and valor = 400;
      update public.caucao_desconto_itens set status = case when id = '${ids.d1}' then 'contestado' else 'aceito' end, retirado_em = null, status_antes_retirada = null where contrato_id = '${ids.contrato}';`);
    const propor = (papel: string, valor: number | string, recusar: string | null = null) =>
      db`select public.propor_acordo_caucao(${ids.contrato}::uuid, ${papel}, ${papel === "dono" ? ids.dono : ids.morador}::uuid, ${valor}::numeric, ${DEPOIS}::timestamptz, ${recusar}::uuid) as r`.then((x) => x[0].r as R);
    const aceitar = (proposta: string, papel = "morador") =>
      db`select public.aceitar_acordo_caucao(${ids.contrato}::uuid, ${proposta}::uuid, ${papel}, ${papel === "dono" ? ids.dono : ids.morador}::uuid, ${DEPOIS}::timestamptz) as r`.then((x) => x[0].r as R);
    const resultado = (valor: number | string) =>
      db`select public.registrar_resultado_caucao(${ids.contrato}::uuid, 'juizado', ${valor}::numeric, ${DOC}, 'morador', ${ids.morador}::uuid, ${DEPOIS}::timestamptz) as r`.then((x) => x[0].r as R);
    const direta = async (valor: number) => String((await db`insert into public.caucao_propostas_acordo (contrato_id, papel, autor_id, valor, criada_em) values (${ids.contrato}::uuid, 'dono', ${ids.dono}::uuid, ${valor}::numeric, ${DEPOIS}::timestamptz) returning id`)[0].id);
    const estado = async (id: string) => ((await db`select status from public.caucao_propostas_acordo where id = ${id}`)[0]?.status as string | undefined) ?? null;
    const fim = async () => ((await db`select disputa_fim_em from public.caucao_prazos where contrato_id = ${ids.contrato}`)[0]?.disputa_fim_em as string | null) ?? null;
    const codigo = async (f: () => Promise<unknown>) => {
      try {
        await f();
        return null;
      } catch (e) {
        return String((e as { code?: string }).code ?? e);
      }
    };

    // O aceite fora dos limites (a proposta de R$ 450, abaixo do piso de R$ 500): a proposta fica sem efeito, e nada fecha.
    await repor();
    const baixa = await direta(450);
    const r = await aceitar(baixa);
    const foraDosLimites = { r, proposta: await estado(baixa), fim: await fim() };
    // A sem efeito: o aceite responde sem_efeito (não ja_respondida).
    const depoisSemEfeito = await aceitar(baixa);
    // A recusada: ja_respondida.
    await repor();
    const primeira = await propor("dono", 700);
    await propor("morador", 800, primeira.proposta as string);
    const recusada = await aceitar(primeira.proposta as string);
    // O aceite dentro dos limites continua a fechar por acordo.
    await repor();
    const boa = await propor("dono", 700);
    const aceiteNormal = await aceitar(boa.proposta as string);
    // Os centavos: R$ 500,005 é 22023 na proposta e no resultado; R$ 500,00 entra.
    await repor();
    const centavos = {
      propor: await codigo(() => propor("dono", "500.005")),
      resultado: await codigo(() => resultado("500.005")),
      proporCentavoCerto: (await propor("dono", "500.00")).ok === true,
      resultadoCentavoCerto: false,
    };
    await repor();
    centavos.resultadoCentavoCerto = (await resultado("500.00")).ok === true;
    // L6: a proposta de R$ 900 (dentro dos limites: piso R$ 500, caução R$ 1.000); depois, a parte de R$ 400 da caução é
    // anulada — a caução desce a R$ 600, abaixo da proposta. O aceite responde fora_dos_limites e a proposta fica sem efeito.
    await repor();
    const alta = await propor("dono", 900);
    await db`update public.pagamentos_bloco set anulado_em = ${DEPOIS}::timestamptz where contrato_id = ${ids.contrato}::uuid and tipo = 'caucao' and valor = 400`;
    const rTeto = await aceitar(alta.proposta as string);
    const tetoDepoisDaAnulacao = { proposta: alta, r: rTeto, status: await estado(alta.proposta as string), fim: await fim() };
    // L7: a proposta exactamente igual ao piso (R$ 500) é aceite e fecha por acordo, com esse valor.
    await repor();
    const noPiso = await propor("dono", 500);
    const rPiso = await aceitar(noPiso.proposta as string);
    const [pz] = await db`select disputa_saida, disputa_valor from public.caucao_prazos where contrato_id = ${ids.contrato}`;
    const pisoExacto = { proposta: noPiso, r: rPiso, status: await estado(noPiso.proposta as string), saida: (pz?.disputa_saida as string | null) ?? null, valor: pz?.disputa_valor == null ? null : Number(pz.disputa_valor) };
    await repor();
    return { foraDosLimites, depoisSemEfeito, recusada, aceiteNormal, centavos, tetoDepoisDaAnulacao, pisoExacto };
  })().catch((e: unknown) => ({ erro: e instanceof Error ? e.message : String(e) }) as ProvaDa0375["casos"]);

  // O rollback: repõe as funções da 0374, letra a letra; tira o registo; e o aplicar corre de novo.
  const erroRb = await tentar(rb);
  const rollback = { erro: erroRb, funcoesDa0374: (await definicoes()) === antes, registos: (await registos()).length, aplicaDeNovo: await tentar(apl) };
  return { aplica, acesso, casos, rollback };
}
