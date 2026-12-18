/*
  Página nova do anúncio — fatia 1 (mockup pagina-anuncio-ube003-completa-*-17-12, ramo mockups 61b432542; ordem do
  coordenador, 17/12). Componente de SERVIDOR, igual para todos: vai para cache (revalidate da rota). O pessoal
  (favorito, candidatura, endereço exato) entra pelas peças de ./pessoal, que carregam no navegador.
  As regras decididas ganham ao mockup: A21 (TEXTO_ENDERECO_EXATO), A20 (CaixaDoTotal), caução (REGRA_CAUCAO), média só a
  partir de 5 (textoNotaPublica) e a frase das Vistorias de entrada e de saída.
  Fica atrás da sinalização ANUNCIO_NOVO_ATIVO (lib/anuncio/pagina-nova); a página de hoje continua a ser a servida.
  Fatia 3: as outras secções, na ordem do mockup, pelas peças da página de hoje (há uma versão só); os dados vêm da
  mesma função das duas páginas (lib/data/dados-do-anuncio, sem sessão).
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
import { DestaquesImovel } from "@/components/property/destaques-imovel";
import { LocationNearby } from "@/components/property/location-nearby";
import { GoogleProximities } from "@/components/property/google-proximities";
import { CaminhoReserva } from "@/components/property/caminho-reserva";
import { AmenitiesGrid } from "@/components/property/amenities-grid";
import { WorkspaceSection } from "@/components/property/workspace-section";
import { StayRules } from "@/components/property/stay-rules";
import { BomSaber } from "@/components/property/bom-saber";
import { NivelImovel } from "@/components/niveis/nivel-imovel";
import { PadraoMinimoImovel } from "@/components/conforto/padrao-minimo-imovel";
import { PrivacidadeAcesso } from "@/components/property/privacidade-acesso";
import { Reviews } from "@/components/property/reviews";
import { AvaliacoesExemplo } from "@/components/property/avaliacoes-exemplo";
import { ImoveisParecidos } from "@/components/property/imoveis-parecidos";
import { avaliacoesDoExemplo, FAIXA_ANUNCIO_EXEMPLO } from "@/config/exemplo-proprietarios";
import type { DadosDoAnuncio } from "@/lib/data/dados-do-anuncio";
import { BarraDoAnuncio, CalendarioDoAnuncio, ProprietarioDoAnuncio, ReservaDoAnuncio, TotalDaReserva } from "./reserva";
import { CandidaturaDoAnuncio, EnderecoExatoDoAnuncio, FavoritoDoAnuncio } from "./pessoal";

export function AnuncioNovo({ property, donoTeste, haReal, dados }: { property: Property; donoTeste: boolean; haReal: boolean; dados: DadosDoAnuncio }) {
  const exemplo = isExemplo(property);
  const avaliacoesExemplo = exemplo ? avaliacoesDoExemplo(property.id) : [];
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
      {exemplo && (
        <p className={EA.nota} data-testid="anuncio-novo-exemplo" data-bloco="faixa">
          {FAIXA_ANUNCIO_EXEMPLO}
        </p>
      )}
      <h1 className={EA.titulo} data-bloco="cabeca">{property.title}</h1>
      <p className={EA.meta} data-testid="anuncio-novo-meta" data-bloco="cabeca">
        {nota && <span data-testid="anuncio-novo-nota">{nota} · </span>}
        {local}
      </p>
      <p className={EA.fatos} data-bloco="cabeca">{fatos.join(" · ")}</p>

      <div className={EA.galeria} data-bloco="galeria">
        <PropertyGallery photos={property.photos} title={property.title} readyToLive={property.readyToLiveBadge} acoes={acoes} />
      </div>

      <ReservaDoAnuncio property={property} donoTeste={donoTeste}>
      <div className={EA.colunas}>
        <div>
          <section className={EA.cartao} id="sobre" data-bloco="sobre">
            <h2 className={EA.secao}>Sobre o imóvel</h2>
            <p className={EA.texto}>{property.description}</p>
          </section>

          <section className={EA.cartao} id="destaques" data-bloco="destaques">
            <DestaquesImovel property={property} />
          </section>

          <section className={EA.cartao} id="localizacao" data-bloco="localizacao">
            <h2 className={EA.secao}>Localização</h2>
            <p className={EA.texto}>{local}</p>
            <p className={EA.nota}>{TEXTO_ENDERECO_EXATO}</p>
            <EnderecoExatoDoAnuncio propertyId={property.id} />
          </section>

          <section className={EA.cartao} id="perto" data-bloco="perto">
            <LocationNearby property={property} />
            <GoogleProximities property={property} />
          </section>

          <section className={EA.cartao} id="caminho" data-bloco="caminho">
            <CaminhoReserva />
          </section>

          <section className={EA.cartao} id="disponibilidade" data-bloco="disponibilidade">
            <CalendarioDoAnuncio haReal={haReal} />
          </section>

          <section className={EA.cartao} id="incluso" data-bloco="incluso">
            <AmenitiesGrid property={property} />
          </section>

          <section className={EA.cartao} id="trabalho" data-bloco="trabalho">
            <WorkspaceSection property={property} />
          </section>

          <section className={EA.cartao} id="regras" data-bloco="regras">
            <StayRules property={property} />
            <p className={EA.textoSeguinte}>{FRASE_VISTORIAS}</p>
          </section>

          <section className={EA.cartao} id="bom-saber" data-bloco="bom-saber">
            <BomSaber property={property} />
          </section>

          <section className={EA.cartao} id="nivel" data-bloco="nivel">
            <NivelImovel dados={dados.exibicao59?.nivel} comodidades={property.amenities} />
            <PadraoMinimoImovel confirmado={!!dados.exibicao59?.confortoConfirmado} />
          </section>

          <section className={EA.cartao} id="privacidade" data-bloco="privacidade">
            <PrivacidadeAcesso privacidade={property.privacidade} tipoEntrada={property.chegadaEPedido?.tipoEntrada} />
          </section>

          <section className={EA.cartao} id="avaliacoes" data-bloco="avaliacoes">
            {avaliacoesExemplo.length > 0 ? <AvaliacoesExemplo avaliacoes={avaliacoesExemplo} /> : <Reviews property={property} notaPublica={textoNotaPublica(property)} />}
          </section>

          <section className={EA.cartao} id="proprietario" data-bloco="proprietario">
            <ProprietarioDoAnuncio proprietario={dados.proprietario} documentoImovel={dados.documentoImovel} taxaManutencao={dados.exibicao59?.taxaManutencao ?? null} />
          </section>
        </div>

        <aside>
          <div className={EA.preco} data-bloco="preco">
            <TotalDaReserva />
            <p className={EA.nota} data-testid="anuncio-novo-caucao">
              Caução: {REGRA_CAUCAO}.
            </p>
            <CandidaturaDoAnuncio exemplo={exemplo} className={EA.cta} />
          </div>
        </aside>
      </div>

      <section id="outros" data-bloco="outros">
        <ImoveisParecidos imoveis={dados.similar} titulo={dados.tituloOutros} />
      </section>
      <BarraDoAnuncio haReal={haReal} />
      </ReservaDoAnuncio>
    </main>
  );
}
