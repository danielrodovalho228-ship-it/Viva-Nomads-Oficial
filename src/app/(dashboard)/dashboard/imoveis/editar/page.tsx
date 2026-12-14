import { listMyProperties } from "@/lib/data/properties";
import { createClient } from "@/lib/supabase/server";
import { prontidaoDosImoveis } from "@/lib/anuncio/prontidao-servidor";
import type { Prontidao } from "@/lib/anuncio/prontidao";
import { pendenciasParaPublicar } from "@/lib/anuncio/pendencias-para-publicar";
import { hrefContinuarRascunho, oQueFaltaNoRascunho } from "@/lib/anuncio/cartao-rascunho";
import { hrefPassoDoRascunho } from "@/lib/anuncio/destino-pendencia";
import { precoDoImovel } from "@/lib/precos";
import { linhasDaEscolha, HREF_ANUNCIAR_OUTRA, TEXTO_ESCOLHER_CASA, type CasaDoDono } from "@/lib/menu-unico/escolher-casa";
import { CartaoDoFim, COR_DO_FIM, LETRA_DO_FIM, LinhaDoFim, TelaDoFim } from "@/components/menu-unico/tela-do-fim";
import { cn } from "@/lib/utils";
import { ButtonLink } from "@/components/ui/button";
import { BrandImage } from "@/components/brand-image";

export const metadata = { title: "Editar anúncio", robots: { index: false } };

/**
 * E1427 produção — "Editar anúncio" do menu, a tela 6 do mapa. Decisão do Gerente de 21:40 CST (12/12/2026, colisão
 * #4618 × #4687): a lista de escolha do mockup aprovado aparece sempre, mesmo com um só anúncio; sem anúncios, a mesma tela
 * diz que ainda não há casa. Na junção com o #4687 (decisão do Gerente, opção B, 13/12/2026) ficou esta página e este
 * módulo; os testids são os do #4687. As linhas são do módulo puro (lib/menu-unico/escolher-casa); a leitura é a de Meus imóveis (E498).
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
      falta: pend ? oQueFaltaNoRascunho(pend) : null,
      continuar: pend ? hrefContinuarRascunho(pend, p.id) : hrefPassoDoRascunho(p.id),
      criado: p.createdAt ?? null,
    };
  });
  const linhas = linhasDaEscolha(casas);
  return (
    <TelaDoFim titulo="Editar anúncio" testId="escolher-casa">
      {linhas.length === 0 ? (
        <p className={cn(COR_DO_FIM.apoio, LETRA_DO_FIM.intro)} data-testid="escolher-casa-vazio">
          Você ainda não tem casa anunciada.
        </p>
      ) : (
        <p className={cn(COR_DO_FIM.apoio, LETRA_DO_FIM.intro)}>{TEXTO_ESCOLHER_CASA}</p>
      )}
      {linhas.map((l) => (
        <CartaoDoFim key={l.id} testId="escolher-casa-cartao">
          {l.foto && <BrandImage src={l.foto} alt={l.rotulo} sizes="(min-width: 512px) 480px, 100vw" className="mt-1 aspect-[16/7] w-full rounded-lg" />}
          <LinhaDoFim href={l.href} rotulo={l.rotulo} apoio={l.apoio} valor={l.valor} testId="escolher-casa-linha" imovel={l.id} />
        </CartaoDoFim>
      ))}
      <ButtonLink href={HREF_ANUNCIAR_OUTRA} variant="fim" className="w-full" data-testid="escolher-casa-anunciar">
        {linhas.length === 0 ? "Anunciar uma casa" : "Anunciar outra casa"}
      </ButtonLink>
    </TelaDoFim>
  );
}
