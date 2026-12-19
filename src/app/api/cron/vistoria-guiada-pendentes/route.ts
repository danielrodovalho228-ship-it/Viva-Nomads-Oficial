import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { BUCKET } from "@/lib/vistoria-guiada/servidor";

const LOTE = 200;

/**
 * E1387 F2, regra 1 do coordenador: a rotina que apaga o que não foi confirmado em 15 min. A cada 15 min (vercel.json),
 * as mídias da vistoria guiada ainda pendentes depois de `confirmar_ate` perdem o arquivo no bucket privado e a linha.
 * Até lá ninguém as lê (nem URL de leitura, nem linha na resposta). De passagem, as chaves de idempotência com mais de
 * 24 h, e os arquivos órfãos (sem mídia na base, mais de 15 min). Exige `Authorization: Bearer <CRON_SECRET>`. Nos registos, só contagens: nunca um caminho nem um link.
 */
export async function GET(request: Request) {
  const segredo = process.env.CRON_SECRET;
  if (!segredo) return NextResponse.json({ error: "CRON_SECRET não configurado." }, { status: 503 });
  if (request.headers.get("authorization") !== `Bearer ${segredo}`) return NextResponse.json({ error: "Não autorizado." }, { status: 401 });
  const admin = createAdminClient();
  if (!admin) return NextResponse.json({ error: "Serviço indisponível." }, { status: 503 });

  const agora = new Date().toISOString();
  let apagadas = 0;
  for (let volta = 0; volta < 10; volta++) {
    const { data, error } = await admin
      .from("vistoria_guiada_midias")
      .select("id, caminho")
      .is("confirmada_em", null)
      .lt("confirmar_ate", agora)
      .order("confirmar_ate")
      .limit(LOTE);
    if (error) return NextResponse.json({ error: "Falha ao ler as mídias pendentes." }, { status: 500 });
    const lote = (data ?? []) as { id: string; caminho: string }[];
    if (!lote.length) break;
    // O arquivo primeiro: se a remoção falhar, a linha fica e a próxima volta tenta de novo.
    const { error: eRem } = await admin.storage.from(BUCKET).remove(lote.map((m) => m.caminho));
    if (eRem) return NextResponse.json({ error: "Falha ao apagar arquivos.", apagadas }, { status: 500 });
    const { error: eDel } = await admin.from("vistoria_guiada_midias").delete().in("id", lote.map((m) => m.id)).is("confirmada_em", null);
    if (eDel) return NextResponse.json({ error: "Falha ao apagar as mídias pendentes.", apagadas }, { status: 500 });
    apagadas += lote.length;
    if (lote.length < LOTE) break;
  }

  // Os órfãos: arquivos sem mídia na base (chegaram pelo link depois de a mídia ser recusada ou apagada).
  const { data: orfaos, error: eOrf } = await admin.rpc("vistoria_guiada_orfaos", { p_limite: LOTE });
  if (eOrf) return NextResponse.json({ error: "Falha ao ler os arquivos órfãos.", apagadas }, { status: 500 });
  const nomes = ((orfaos ?? []) as string[]).filter(Boolean);
  if (nomes.length) {
    const { error: eRemO } = await admin.storage.from(BUCKET).remove(nomes);
    if (eRemO) return NextResponse.json({ error: "Falha ao apagar os arquivos órfãos.", apagadas }, { status: 500 });
  }

  const limiteDasChaves = new Date(Date.now() - 24 * 3600 * 1000).toISOString();
  const { count: chaves } = await admin.from("vistoria_guiada_idempotencia").delete({ count: "exact" }).lt("criado_em", limiteDasChaves);
  return NextResponse.json({ ok: true, apagadas, orfaos: nomes.length, chaves: chaves ?? 0 });
}
