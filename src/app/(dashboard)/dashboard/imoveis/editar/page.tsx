import { redirect } from "next/navigation";
import { listMyProperties } from "@/lib/data/properties";
import { createClient } from "@/lib/supabase/server";
import { prontidaoDosImoveis } from "@/lib/anuncio/prontidao-servidor";
import type { Prontidao } from "@/lib/anuncio/prontidao";
import { pendenciasParaPublicar } from "@/lib/anuncio/pendencias-para-publicar";
import { hrefContinuarRascunho } from "@/lib/anuncio/cartao-rascunho";
import { hrefPassoDoRascunho } from "@/lib/anuncio/destino-pendencia";
import { precoDoImovel } from "@/lib/precos";
import { destinoDoEditar, linhasDaEscolha, HREF_ANUNCIAR_OUTRA, TEXTO_ESCOLHER_CASA, type CasaDoDono } from "@/lib/menu-unico/escolher-casa";
import { TelaDoFim, CartaoDoFim, LinhaDoFim } from "@/components/menu-unico/tela-do-fim";
import { ButtonLink } from "@/components/ui/button";
import { BrandImage } from "@/components/brand-image";

export const metadata = { title: "Editar anúncio", robots: { index: false } };

/**
 * E1427 produção — "Editar anúncio" do menu, a tela 6 do mapa. Resposta do Gerente às dúvidas 7–11 (12/12/2026): com um
 * anúncio só, vai direto à edição dele; com mais de um, a escolha da casa (mockup menu-destinos-celular, tela 6); sem
 * anúncios, Meus imóveis. A decisão e as linhas são do módulo puro (lib/menu-unico/escolher-casa); a leitura é a de Meus
 * imóveis (a lista do dono e a prontidão de cada rascunho, E498).
 */
export default async function EditarAnuncioPage() {
  const [imoveis, supabase] = await Promise.all([listMyProperties({ exigir: true }), createClient()]);
  const prontidao = new Map<string, Prontidao>();
  if (supabase && imoveis.some((p) => p.status === "draft")) {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (user) {
      const mapa = await prontidaoDosImoveis(supabase, user.id, imoveis.map((p) => p.id), { qualificacaoDoRascunho: true }).catch(() => null);
      for (const [id, pr] of mapa ?? []) prontidao.set(id, pr);
    }
  }
  const casas: CasaDoDono[] = imoveis.map((p) => {
    const comp = prontidao.get(p.id);
    const pend = comp ? pendenciasParaPublicar(comp) : null;
    return {
      id: p.id,
      title: p.title,
      status: p.status,
      city: p.city,
      neighborhood: p.neighborhood,
      bedrooms: p.bedrooms,
      mensal: precoDoImovel(p).mensal,
      foto: p.photos[0] ?? null,
      faltam: pend ? pend.total : null,
      continuar: pend ? hrefContinuarRascunho(pend, p.id) : hrefPassoDoRascunho(p.id),
    };
  });
  const destino = destinoDoEditar(casas);
  if (destino) redirect(destino);
  return (
    <TelaDoFim titulo="Editar anúncio" testId="tela-escolher-casa">
      <p className="text-base text-muted">{TEXTO_ESCOLHER_CASA}</p>
      {linhasDaEscolha(casas).map((l) => (
        <CartaoDoFim key={l.id} testId="escolher-casa-cartao">
          {l.foto && <BrandImage src={l.foto} alt={l.rotulo} sizes="(min-width: 512px) 480px, 100vw" className="mt-1 aspect-[16/7] w-full rounded-lg" />}
          <LinhaDoFim href={l.href} rotulo={l.rotulo} apoio={l.apoio} valor={l.valor} testId="escolher-casa" />
        </CartaoDoFim>
      ))}
      <ButtonLink href={HREF_ANUNCIAR_OUTRA} className="w-full" data-testid="escolher-casa-anunciar">
        Anunciar outra casa
      </ButtonLink>
    </TelaDoFim>
  );
}
