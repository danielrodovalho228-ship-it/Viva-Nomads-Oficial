/*
  Página nova do anúncio — fatia 1 (mockup pagina-anuncio-ube003-completa-*-17-12, ramo mockups 61b432542; ordem do
  coordenador, 17/12). Componente de SERVIDOR, igual para todos: vai para cache (revalidate da rota). O pessoal
  (favorito, candidatura, endereço exato) entra pelas peças de ./pessoal, que carregam no navegador.
  As regras decididas ganham ao mockup: A21 (TEXTO_ENDERECO_EXATO), A20 (CaixaDoTotal), caução (REGRA_CAUCAO), média só a
  partir de 5 (textoNotaPublica) e a frase das Vistorias de entrada e de saída.
  Fica atrás da sinalização ANUNCIO_NOVO_ATIVO (lib/anuncio/pagina-nova); a página de hoje continua a ser a servida.
*/
import type { Property } from "@/lib/types";
import { PropertyGallery } from "@/components/property-gallery";
import { ShareButton } from "@/components/share-button";
import { TEXTO_ENDERECO_EXATO } from "@/lib/visitas/endereco-visita";
import { REGRA_CAUCAO } from "@/lib/caucao-regra";
import { FRASE_VISTORIAS, textoNotaPublica } from "@/lib/anuncio/pagina-nova";
import { quartosTexto, banheirosTexto } from "@/lib/anuncio/plural";
import { isExemplo } from "@/lib/demo-listing";
import { EA } from "@/lib/anuncio/anuncio-novo-estilo";
import { CalendarioDoAnuncio, ReservaDoAnuncio, TotalDaReserva } from "./reserva";
import { CandidaturaDoAnuncio, EnderecoExatoDoAnuncio, FavoritoDoAnuncio } from "./pessoal";

export function AnuncioNovo({ property, donoTeste, haReal }: { property: Property; donoTeste: boolean; haReal: boolean }) {
  const exemplo = isExemplo(property);
  const nota = textoNotaPublica(property);
  const local = [property.neighborhood, property.city].filter(Boolean).join(", ");
  const fatos = [property.propertyType, quartosTexto(property.bedrooms), banheirosTexto(property.bathrooms), property.maxGuests != null ? `até ${property.maxGuests} ${property.maxGuests === 1 ? "pessoa" : "pessoas"}` : null].filter(Boolean);
  const acoes = (
    <>
      <ShareButton icone title={property.title} text={`${property.title} — Viva Nomads`} />
      <FavoritoDoAnuncio propertyId={property.id} />
    </>
  );
  return (
    <main className={EA.moldura} data-testid="anuncio-novo">
      <h1 className={EA.titulo}>{property.title}</h1>
      <p className={EA.meta} data-testid="anuncio-novo-meta">
        {nota && <span data-testid="anuncio-novo-nota">{nota} · </span>}
        {local}
      </p>
      <p className={EA.fatos}>{fatos.join(" · ")}</p>

      <div className={EA.galeria}>
        <PropertyGallery photos={property.photos} title={property.title} readyToLive={property.readyToLiveBadge} acoes={acoes} />
      </div>

      <ReservaDoAnuncio property={property} donoTeste={donoTeste}>
      <div className={EA.colunas}>
        <div>
          <section className={EA.cartao}>
            <h2 className={EA.secao}>Sobre o imóvel</h2>
            <p className={EA.texto}>{property.description}</p>
          </section>

          <section className={EA.cartao} id="localizacao">
            <h2 className={EA.secao}>Localização</h2>
            <p className={EA.texto}>{local}</p>
            <p className={EA.nota}>{TEXTO_ENDERECO_EXATO}</p>
            <EnderecoExatoDoAnuncio propertyId={property.id} />
          </section>

          <section className={EA.cartao} id="disponibilidade">
            <h2 className={EA.secao}>Disponibilidade</h2>
            <CalendarioDoAnuncio haReal={haReal} />
          </section>

          <section className={EA.cartao} id="regras">
            <h2 className={EA.secao}>Regras da estadia</h2>
            <p className={EA.textoSeguinte}>{FRASE_VISTORIAS}</p>
          </section>
        </div>

        <aside>
          <div className={EA.preco}>
            <TotalDaReserva />
            <p className={EA.nota} data-testid="anuncio-novo-caucao">
              Caução: {REGRA_CAUCAO}.
            </p>
            <CandidaturaDoAnuncio exemplo={exemplo} className={EA.cta} />
          </div>
        </aside>
      </div>
      </ReservaDoAnuncio>
    </main>
  );
}
