import "server-only";
/*
  E1467, fatia 2: os números do cartão de Meus imóveis — interessados (candidaturas à espera de resposta), estadias em
  andamento (contratos ativos), favoritos e o que falta para o próximo nível. Lidos para os imóveis do dono (a lista
  já veio filtrada pelo dono: listMyProperties). Cada número que não foi lido fica null (o cartão mostra "—"); a lista
  nunca cai por causa deles.
*/
import { createAdminClient } from "@/lib/supabase/admin";
import { entradaDoNivel } from "@/lib/niveis/servidor";
import { nivelAgoraEFalta } from "@/lib/niveis/exibicao";
import type { CartaoDoImovel } from "@/lib/painel/imoveis-e-interessados";

const contarPor = (linhas: { property_id: string | null }[] | null) => {
  const m = new Map<string, number>();
  for (const l of linhas ?? []) if (l.property_id) m.set(l.property_id, (m.get(l.property_id) ?? 0) + 1);
  return m;
};

export async function cartoesDosMeusImoveis(donoId: string, imoveis: { id: string; status: string }[]): Promise<Record<string, CartaoDoImovel>> {
  const admin = createAdminClient();
  const publicados = imoveis.filter((i) => i.status !== "draft");
  const out: Record<string, CartaoDoImovel> = {};
  if (!admin || !publicados.length) return out;
  const ids = publicados.map((i) => i.id);
  const [leads, contratos, favoritos] = await Promise.all([
    admin.from("leads").select("property_id").eq("owner_id", donoId).eq("status", "new").in("property_id", ids),
    admin.from("contratos").select("property_id").eq("status", "ativo").in("property_id", ids),
    admin.from("favorites").select("property_id").in("property_id", ids),
  ]);
  const nInteressados = leads.error ? null : contarPor(leads.data as { property_id: string | null }[]);
  const nEstadias = contratos.error ? null : contarPor(contratos.data as { property_id: string | null }[]);
  const nFavoritos = favoritos.error ? null : contarPor(favoritos.data as { property_id: string | null }[]);
  const agora = new Date();
  const niveis = await Promise.all(
    ids.map(async (id) => {
      try {
        const r = nivelAgoraEFalta(await entradaDoNivel(admin, id, agora));
        return { atual: r.nivel, proximo: r.proximo, falta: r.falta.flatMap((g) => g.itens.map((i) => i.rotulo)) };
      } catch {
        return null;
      }
    }),
  );
  ids.forEach((id, i) => {
    out[id] = {
      numeros: {
        interessados: nInteressados ? (nInteressados.get(id) ?? 0) : null,
        estadias: nEstadias ? (nEstadias.get(id) ?? 0) : null,
        favoritos: nFavoritos ? (nFavoritos.get(id) ?? 0) : null,
      },
      nivel: niveis[i],
    };
  });
  return out;
}
