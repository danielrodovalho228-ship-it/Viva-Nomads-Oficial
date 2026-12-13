import { listMyProperties } from "@/lib/data/properties";
import { createClient } from "@/lib/supabase/server";
import { prontidaoDosImoveis } from "@/lib/anuncio/prontidao-servidor";
import { pendenciasParaPublicar } from "@/lib/anuncio/pendencias-para-publicar";
import { precoDoImovel } from "@/lib/precos";
import { linhasDaEscolha, type PendenciaDaEscolha } from "@/lib/painel/escolher-casa";
import { EscolherCasa } from "@/components/painel/escolher-casa";

/**
 * E1425, destinos do menu (mockup menu-destinos-celular, tela 6): "Editar anúncio" → escolher a casa. As mesmas fontes de
 * Meus imóveis (imoveis/page.tsx): a lista real do dono e a prontidão de cada rascunho. Falhou a prontidão → o rascunho
 * fica sem a contagem e o assistente decide pelo que está gravado (nunca um passo inventado).
 */
export default async function EscolherCasaPage() {
  const [properties, supabase] = await Promise.all([listMyProperties({ exigir: true }), createClient()]);
  const pendencias: Record<string, PendenciaDaEscolha> = {};
  const rascunhos = properties.filter((p) => p.status === "draft").map((p) => p.id);
  if (supabase && rascunhos.length) {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (user) {
      try {
        // E498: rascunho conta a qualificação, como a lista de Meus imóveis e o Início.
        const mapa = await prontidaoDosImoveis(supabase, user.id, rascunhos, { qualificacaoDoRascunho: true });
        for (const [id, pr] of mapa) {
          const p = pendenciasParaPublicar(pr);
          pendencias[id] = { total: p.total, primeiraEtapa: p.primeiraEtapa };
        }
      } catch {
        /* sem a prontidão, sem a contagem */
      }
    }
  }
  const linhas = linhasDaEscolha(
    properties.map((p) => ({
      id: p.id,
      title: p.title,
      status: p.status,
      totalPorMes: precoDoImovel(p).totalPorMes,
      city: p.city,
      neighborhood: p.neighborhood,
      bedrooms: p.bedrooms,
      foto: p.photos?.[0] ?? null,
    })),
    pendencias,
  );
  return <EscolherCasa linhas={linhas} />;
}
