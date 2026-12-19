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
import { MapaZona } from "@/components/property/mapa-zona";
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
import { avaliacoesDoExemplo, FAIXA_ANUNCIO_EXEMPLO, proprietarioDoExemplo, respostaExemploLabel } from "@/config/exemplo-proprietarios";
import { linhaRespostaJuntoAoPreco } from "@/lib/anuncio/resposta-junto-preco";
import { tituloNivel } from "@/lib/niveis/exibicao";
import { RAZOES_DA_PAGINA } from "@/lib/anuncio/blocos-do-anuncio";
import { CabecaDoAnuncio } from "./cabeca";
import type { DadosDoAnuncio } from "@/lib/data/dados-do-anuncio";
import { BarraDoAnuncio, CalendarioDoAnuncio, ProprietarioDoAnuncio, ReservaDoAnuncio, TotalDaReserva } from "./reserva";
import { CandidaturaDoAnuncio, EnderecoExatoDoAnuncio, FavoritoDoAnuncio } from "./pessoal";

export function AnuncioNovo({ property, donoTeste, haReal, dados }: { property: Property; donoTeste: boolean; haReal: boolean; dados: DadosDoAnuncio }) {
  const exemplo = isExemplo(property);
  const avaliacoesExemplo = exemplo ? avaliacoesDoExemplo(property.id) : [];
  const nota = textoNotaPublica(property);
  const local = [property.neighborhood, property.city].filter(Boolean).join(", ");
  const fatos = [property.propertyType, quartosTexto(property.bedrooms), banheirosTexto(property.bathrooms), property.maxGuests != null ? `até ${property.maxGuests} ${property.maxGuests === 1 ? "pessoa" : "pessoas"}` : null].filter(Boolean);
  const donoExemplo = exemplo ? proprietarioDoExemplo(property.id) : null;
  const resposta = donoExemplo
    ? linhaRespostaJuntoAoPreco(donoExemplo.nome, respostaExemploLabel(donoExemplo.respostaHoras))
    : linhaRespostaJuntoAoPreco(dados.proprietario?.nome, dados.proprietario?.resposta?.tempo);
  const acoes = (
    <>
      <ShareButton icone title={property.title} text={`${property.title} — Viva Nomads`} />
      <FavoritoDoAnuncio propertyId={property.id} />
    </>
  );
  return (
    <main className={EA.moldura} data-testid="anuncio-novo">
      <div className={EA.topo}>
        {exemplo && (
          <p className={EA.faixa} data-testid="anuncio-novo-exemplo" data-bloco="faixa">
            {FAIXA_ANUNCIO_EXEMPLO}
          </p>
        )}
        <CabecaDoAnuncio
          titulo={property.title}
          linhaDaNota={[nota, local].filter(Boolean).join(" · ")}
          fatos={fatos.join(" · ")}
          prontoParaMorar={Boolean(property.readyToLiveBadge)}
          nivel={tituloNivel(dados.exibicao59?.nivel?.nivel, dados.exibicao59?.nivel?.vistoriado)}
          property={property}
          resposta={resposta}
        />
        <div className={EA.galeria} data-bloco="galeria" data-fidelidade="tapar" data-fidelidade-tipo={RAZOES_DA_PAGINA.fotos.tipo} data-fidelidade-razao={RAZOES_DA_PAGINA.fotos.razao}>
          <PropertyGallery photos={property.photos} title={property.title} acoes={acoes} />
        </div>
      </div>

      <ReservaDoAnuncio property={property} donoTeste={donoTeste}>
      <div className={EA.colunas}>
        <div>
          <section className={EA.cartao} id="sobre" data-bloco="sobre">
            <h2 className={EA.secao}>Sobre o imóvel</h2>
            <p className={EA.texto}>{property.description}</p>
          </section>

          <section className={EA.cartao} id="destaques" data-bloco="destaques">
            <h2 className={EA.secao}>Destaques</h2>
            <div className={EA.destaquesLista} data-fidelidade="tapar" data-fidelidade-tipo={RAZOES_DA_PAGINA.destaques.tipo} data-fidelidade-razao={RAZOES_DA_PAGINA.destaques.razao}>
              <DestaquesImovel property={property} />
            </div>
          </section>

          <section className={EA.cartao} id="localizacao" data-bloco="localizacao">
            <h2 className={EA.secao}>Localização</h2>
            <p className={EA.texto} data-fidelidade="tapar" data-fidelidade-tipo={RAZOES_DA_PAGINA.local.tipo} data-fidelidade-razao={RAZOES_DA_PAGINA.local.razao}>
              {local}
            </p>
            <div className={EA.mapa}>
              <MapaZona bairro={property.neighborhood} />
            </div>
            <p className={EA.nota}>{TEXTO_ENDERECO_EXATO}</p>
            <EnderecoExatoDoAnuncio propertyId={property.id} />
          </section>

          <section className={EA.cartao} id="perto" data-bloco="perto">
            <LocationNearby property={property} />
            <GoogleProximities property={property} />
          </section>

          <section className={EA.cartao} id="caminho" data-bloco="caminho">
            <div className={EA.caminho}>
              <CaminhoReserva aberto zona={RAZOES_DA_PAGINA.caminho} />
            </div>
          </section>

          <section className={EA.cartao} id="disponibilidade" data-bloco="disponibilidade">
            <CalendarioDoAnuncio haReal={haReal} />
          </section>

          <section className={EA.cartao} id="incluso" data-bloco="incluso">
            <div className={EA.incluso}>
              <AmenitiesGrid property={property} zona={RAZOES_DA_PAGINA.incluso} />
            </div>
          </section>

          <section className={EA.cartao} id="trabalho" data-bloco="trabalho">
            <div className={EA.trabalho}>
              <WorkspaceSection property={property} zona={RAZOES_DA_PAGINA.trabalho} />
            </div>
          </section>

          <section className={EA.cartao} id="regras" data-bloco="regras">
            <div className={EA.regras}>
              <StayRules property={property} zona={RAZOES_DA_PAGINA.regras} />
              <p className={EA.textoSeguinte}>{FRASE_VISTORIAS}</p>
            </div>
          </section>

          <section className={EA.cartao} id="bom-saber" data-bloco="bom-saber">
            <div className={EA.bomSaber}>
              <BomSaber property={property} zona={RAZOES_DA_PAGINA.bomSaber} />
            </div>
          </section>

          <section className={EA.cartao} id="nivel" data-bloco="nivel">
            <NivelImovel dados={dados.exibicao59?.nivel} comodidades={property.amenities} />
            <PadraoMinimoImovel confirmado={!!dados.exibicao59?.confortoConfirmado} />
          </section>

          <section className={EA.cartao} id="privacidade" data-bloco="privacidade">
            <div className={EA.privacidade}>
              <PrivacidadeAcesso privacidade={property.privacidade} tipoEntrada={property.chegadaEPedido?.tipoEntrada} zona={RAZOES_DA_PAGINA.privacidade} />
            </div>
          </section>

          <section className={EA.cartao} id="avaliacoes" data-bloco="avaliacoes">
            <div className={EA.avaliacoes}>
              {avaliacoesExemplo.length > 0 ? <AvaliacoesExemplo avaliacoes={avaliacoesExemplo} zona={RAZOES_DA_PAGINA.avaliacoes} zonaRegra={RAZOES_DA_PAGINA.avaliacoesExemplo} /> : <Reviews property={property} notaPublica={textoNotaPublica(property)} />}
            </div>
          </section>

          <section className={EA.cartao} id="proprietario" data-bloco="proprietario">
            <div className={EA.proprietario}>
              <ProprietarioDoAnuncio proprietario={dados.proprietario} documentoImovel={dados.documentoImovel} taxaManutencao={dados.exibicao59?.taxaManutencao ?? null} zona={RAZOES_DA_PAGINA.proprietario} zonaRegra={RAZOES_DA_PAGINA.proprietarioExemplo} />
            </div>
          </section>
        </div>

        <aside className={EA.precoColuna}>
          <div className={EA.preco} data-bloco="preco">
            <TotalDaReserva />
            <p className={EA.nota} data-testid="anuncio-novo-caucao">
              Caução: {REGRA_CAUCAO}.
            </p>
            <CandidaturaDoAnuncio exemplo={exemplo} className={EA.cta} />
          </div>
        </aside>
      </div>

      <section id="outros" data-bloco="outros" className={EA.outros}>
        <ImoveisParecidos imoveis={dados.similar} titulo={dados.tituloOutros} zona={RAZOES_DA_PAGINA.outros} />
      </section>
      <BarraDoAnuncio haReal={haReal} />
      </ReservaDoAnuncio>
    </main>
  );
}
