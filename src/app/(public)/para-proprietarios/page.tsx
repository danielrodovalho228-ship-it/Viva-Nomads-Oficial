import type { Metadata } from "next";
import { DESTINO_PEDIR_AJUDA } from "@/lib/anuncio/pedir-ajuda";
import Link from "@/components/ui/link";
import { Check, ArrowRight } from "lucide-react";
import { ButtonLink } from "@/components/ui/button";
import { BrandImage } from "@/components/brand-image";
import { BannerTopo } from "@/components/institucional/banner-topo";
import { IlustracaoViva } from "@/components/ilustracoes/ilustracao-viva";
import { FotoCartao } from "@/components/institucional/foto-cartao";
import { CartoesValorProprietarios } from "@/components/institucional/cartoes-valor-proprietarios";
import { FotoSoNoComputador } from "@/components/institucional/foto-so-no-computador";
import { cartaoSecao } from "@/lib/cartoes-secao";
import { CAUCAO_FRASE, CAUCAO_REGRA_PUBLICA } from "@/lib/faixas";
import { REGRA_CAUCAO } from "@/lib/caucao-regra";
import { ComparativoPrecos } from "@/components/precos/comparativo-precos";
import { JsonLd } from "@/components/seo/json-ld";
import { servicoProprietarios } from "@/lib/seo/estruturados";
import { SITE_URL } from "@/lib/site";
import { CITIES } from "@/lib/constants";
import { TAXA_MAIOR_TEXTO, TAXA_MENOR_TEXTO } from "@/lib/cobranca/regra";
import { INTRO_ESCADA_TAXAS, escadaTaxasItens } from "@/lib/cobranca/regra";
import { TEXTO_CARTEIRAS } from "@/config/planos";
import { HREF_FALE_CARTEIRAS } from "@/config/plano-gestor-publico";
import { BOTAO_SIMULADOR_PUBLICO, NOTA_SIMULADOR_NA_CONTA, TEASER_SIMULADOR } from "@/lib/simulador-na-conta";
import { PRECOS_VISIVEL } from "@/config/precos-visivel";
import { AVISO_APROVACAO, PUBLICAMOS_PARA_VOCE_TEXTO } from "@/lib/ajuda-publicacao/ajuda";
import { NO_CELULAR } from "@/lib/fotos/sizes-no-celular";
import { JULIA_ATIVA } from "@/lib/flags";
import { JuliaSecao } from "@/components/julia/julia-secao";

// VOCAB-A: a taxa de serviço vem da fonte única (lib/cobranca/regra.ts), nunca digitada à mão.
// E805/078: a escada inteira e a linha das carteiras vêm da fonte única. H12 (ORDEM-DUET-1971): a escada em lista, uma faixa
// por linha (escadaTaxasItens), em vez da cadeia de pontos médios; os valores são os mesmos da FRASE_ESCADA_TAXAS.
const TAXA_MAIOR = TAXA_MAIOR_TEXTO;


export const metadata: Metadata = {
  alternates: { canonical: "/para-proprietarios" },
  title: "Para proprietários: estadias de 30 a 180 dias",
  // E1297 (a): o openGraph do segmento substitui o da raiz por inteiro — sem `images`, a página partilhava sem imagem.
  openGraph: {
    type: "website",
    locale: "pt_BR",
    siteName: "Viva Nomads",
    url: "/para-proprietarios",
    images: [{ url: "/opengraph-image", width: 1200, height: 630, alt: "Para proprietários: estadias de 30 a 180 dias" }],
  },
  description:
    "Anuncie seu imóvel mobiliado para estadias de 30 a 180 dias. Menos rotatividade, menos meses parado e custos repassáveis ao morador conforme o contrato.",
};

export default function ForLandlordsPage() {
  return (
    <>
      <JsonLd dados={servicoProprietarios(SITE_URL, CITIES)} />
      <BannerTopo
        foto="/media/hero-proprietarios.webp"
        alt="Proprietária segurando as chaves em uma sala mobiliada e iluminada"
        eyebrow="Para proprietários"
        // H7 (decisão do Daniel, 05/12): o título fica de uma só cor — sem o destaque verde-lima na palavra "meses".
        titulo={<>Seu imóvel mobiliado ocupado por meses, com contrato</>}
        subtitulo={
          <>
            <p className="max-sm:text-base">
              {/* Corte de textos (coordenador, 04/12): 42 → 19 palavras; os custos transferíveis têm o bloco próprio abaixo. */}
              Estadias de 30 a 180 dias, com contrato digital e a negociação registrada na plataforma. Menos meses com o imóvel parado.
            </p>
          </>
        }
      >
        <ButtonLink href="/dashboard/imoveis/novo" variant="inverse" size="lg">
          Anunciar meu imóvel <ArrowRight className="h-4 w-4" />
        </ButtonLink>
        {/* E555: o destaque do topo de /anunciar leva a /planos (a página de planos e taxas). */}
        {/* E563: suspenso enquanto a chave PRECOS_VISIVEL estiver desligada. */}
        {PRECOS_VISIVEL && (
        <ButtonLink href="/planos" variant="inverseSecondary" size="lg" data-testid="anunciar-planos">
          Planos e taxas
        </ButtonLink>
        )}
        {/* C7: a frase da taxa (texto igual) desce para depois do botão — no celular a ação principal fica na dobra. */}
        <div className="w-full max-w-2xl scroll-mt-24 text-base text-white/90" id="taxa" data-testid="anunciar-taxa">
          <p>
            <strong>Anuncie de graça.</strong> A taxa de serviço da Viva vai de {TAXA_MAIOR} a {TAXA_MENOR_TEXTO} sobre o valor mensal × os meses do período, conforme os imóveis ativos do proprietário, uma vez por contrato e uma vez por renovação; a partir de 20 imóveis, a condição é negociada. {INTRO_ESCADA_TAXAS}
          </p>
          <ul className="mt-1 list-disc space-y-1 pl-4" data-testid="anunciar-taxa-faixas">
            {escadaTaxasItens().map((faixa) => (
              <li key={faixa}>{faixa}</li>
            ))}
          </ul>
          {/* Condição do coordenador ao #4489 (10/12): a frase da mensalidade vem logo depois da escada, com esta redação.
              E563: o link para os preços só com a chave ligada. */}
          <p className="mt-1">
            {PRECOS_VISIVEL ? (
              <>
                Sem mensalidade: o cadastro é grátis e a taxa só é cobrada quando você aluga.{" "}
                <Link href="/precos" className="font-medium text-green-300 underline-offset-2 hover:underline">
                  Ver os preços
                </Link>
              </>
            ) : (
              "Sem mensalidade: o cadastro é grátis e a taxa só é cobrada quando você aluga."
            )}
          </p>
          {/* E1375 (coordenador, 10/12): a linha das carteiras fica NUA, num parágrafo só seu; a frase leva ao canal geral de
              contacto (o chamado da categoria "carteira", #4486), nunca ao formulário estacionado das carteiras.
              Fecha o bloco: é o último parágrafo (condição do coordenador ao #4489, 10/12). */}
          <p className="mt-1" data-testid="anunciar-carteiras">
            <Link href={HREF_FALE_CARTEIRAS} className="font-medium text-white underline underline-offset-2 hover:text-green-300">
              {TEXTO_CARTEIRAS}
            </Link>
          </p>
        </div>
      </BannerTopo>

      {/* §77 (mockup docs/mockups/julia-para-proprietarios.html): a seção «Fale com a Viva» com a Júlia, atrás da JULIA_ATIVA
          (desligada em produção, ligada na prévia) ou da conta de teste. Desligada, a página fica como estava. */}
      <JuliaSecao ligadaNoAmbiente={JULIA_ATIVA} agenteId={process.env.NEXT_PUBLIC_JULIA_AGENTE_ID ?? null} />

      {/* E718 (mockup publico-proprietarios): os três blocos que faltavam — pedidos da cidade, "Publicamos para você" e o simulador.
          Decisão do Daniel (08/11): completar. Texto só do que o produto faz; nenhum valor de exemplo (o simulador começa vazio, E294). */}
      <section className="container-page pt-12" data-testid="proprietarios-blocos-mockup">
        {/* H17 (auditoria Hallmark, 05/12): três tratamentos diferentes, como no mockup — cartões pequenos com borda, faixa
            cinzenta sem borda com foto, faixa verde — em vez de 4 caixas largas iguais. */}
        <div className="flex flex-col gap-4">
          <CartoesValorProprietarios />

          <div className="flex flex-col overflow-hidden rounded-xl bg-surface-2 md:flex-row md:items-stretch" data-testid="proprietarios-publicamos">
            <div className="flex-1 p-6 md:p-8">
              <span className="inline-flex rounded-full bg-sage-100 px-3 py-1 text-xs font-semibold text-forest">Serviço</span>
              <h2 className="mt-3 font-title text-lg font-semibold text-ink sm:text-2xl">Publicamos para você</h2>
              {/* E806: a ação (colar o link do anúncio em outro site, ou texto e fotos) e o efeito (a equipe monta o rascunho). */}
              <p className="mt-1 text-base text-muted" data-testid="proprietarios-publicamos-texto">
                {PUBLICAMOS_PARA_VOCE_TEXTO} {AVISO_APROVACAO}
              </p>
              <ButtonLink href={DESTINO_PEDIR_AJUDA} variant="secondary" size="lg" className="mt-4 w-full sm:w-auto" data-testid="proprietarios-pedir-ajuda">
                Pedir ajuda para publicar
              </ButtonLink>
            </div>
            {/* H17: foto de imóvel mobiliado da biblioteca (nada de fotógrafo: o E718 tirou a promessa de fotos profissionais).
                No celular fica sem foto, como no mockup. */}
            <FotoSoNoComputador
              src="/images/imoveis/placeholder-imovel-sala.webp"
              alt="Sala de um imóvel mobiliado, com sofá, cozinha aberta e um canto de trabalho"
              sizes="40vw"
              className="relative hidden md:block md:w-2/5"
              testid="proprietarios-publicamos-foto"
            />
          </div>

          <div className="flex flex-col gap-4 rounded-xl bg-forest p-6 text-white sm:flex-row sm:items-center sm:justify-between" data-testid="proprietarios-simulador">
            <div>
              <h2 className="font-title text-lg font-semibold sm:text-2xl">Simulador de rentabilidade</h2>
              <p className="mt-1 text-base text-white/85">{TEASER_SIMULADOR}</p>
              {/* E903: o simulador fica na conta; o visitante sabe disso antes do clique (antes: caía no login sem aviso). */}
              <p className="mt-1 text-sm text-white/85" data-testid="proprietarios-simulador-conta">{NOTA_SIMULADOR_NA_CONTA}</p>
            </div>
            <ButtonLink href="/dashboard/simulador" variant="inverse" size="lg" className="w-full sm:w-auto" data-testid="proprietarios-calcular">
              {BOTAO_SIMULADOR_PUBLICO}
            </ButtonLink>
          </div>
        </div>
      </section>

      {/* Quanto custa, em reais, contra o Airbnb (versão curta; a completa fica em /precos).
          H17: sai da sequência de caixas — depois do simulador, em largura total e sem moldura; o conteúdo não muda. */}
      <section className="container-page section-y" data-testid="proprietarios-quanto-paga">
        <ComparativoPrecos variante="curto" semMoldura />
      </section>

      {/* Como funciona para o proprietário — fluxo com imagens. */}
      <section className="bg-surface-2 section-y" data-testid="proprietarios-fluxo">
        <div className="container-page">
          <h2 className="text-center font-title text-2xl font-semibold text-ink">Do anúncio às chaves, em 3 passos</h2>
          {/* E1370 (decisão do Daniel, 09/12; mockup amostras-ilustracoes-viva.html, amostra 3): cada passo com o seu desenho
              da Viva ao lado (em cima, no computador) e o número no título — no lugar do círculo numerado e do traço da H18.
              O título e o texto de cada passo não mudam. */}
          <ol className="mx-auto mt-12 grid max-w-5xl gap-8 md:grid-cols-3 md:gap-12" data-testid="proprietarios-passos-linha">
            {[
              { t: "Anuncie de graça", d: "Fotos, valor e regras da casa.", ilustracao: "anunciar" as const },
              { t: "Converse e escolha", d: "Os interessados falam com você pela plataforma; telefone e e-mail nunca são trocados.", ilustracao: "conversa" as const },
              { t: "Feche com contrato", d: `Contrato digital de 30 a 180 dias, caução de ${REGRA_CAUCAO} e o valor mensal direto na sua conta.`, ilustracao: "chaves" as const },
            ].map((p, i) => (
              <li key={p.t} className="flex items-center gap-4 md:flex-col md:items-start">
                <IlustracaoViva nome={p.ilustracao} className="h-17 w-22 shrink-0" />
                <div>
                  <h3 className="font-title text-lg font-semibold text-ink">{i + 1}. {p.t}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-muted">{p.d}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Por que rende mais */}
      <section className="container-page section-y">
        <div className="mx-auto max-w-2xl text-center">
          <h2 className="font-title text-2xl font-semibold text-ink">
            Como o modelo de média duração reduz seus custos
          </h2>
        </div>
        {/* H18: os três cartões curtos numa fileira com altura natural (sem os vazios); a caução, longa, numa faixa larga à
            parte. O texto da caução não muda. */}
        <div className="mt-12 grid items-start gap-6 md:grid-cols-3" data-testid="proprietarios-custos-fileira">
          <Benefit id="custos" title="Custos que podem ser transferidos" text="Água, luz, condomínio e IPTU podem ser do morador durante a estadia, conforme o contrato." />
          <Benefit id="ocupacao" title="Menos imóvel parado" text="Um morador por uma estadia inteira, inclusive nos meses fracos do turismo." />
          <Benefit id="contrato" title="Contrato com validade jurídica" text="Contrato de 30 a 180 dias gerado e assinado digitalmente, com validade jurídica." />
        </div>
        <div className="mt-6">
          <Benefit id="caucao" largo title="Caução" text={`Caução documentada. ${CAUCAO_FRASE} ${CAUCAO_REGRA_PUBLICA} A plataforma organiza e documenta; não é a garantidora.`} />
        </div>
      </section>

      {/* O que oferecemos */}
      <section className="bg-surface-2 section-y">
        <div className="container-page grid items-center gap-12 md:grid-cols-2">
          <BrandImage
            src="/images/unicas/prop-sala-preparada.webp"
            alt="Sala de imóvel mobiliado preparada para anúncio"
            sizes={`(max-width: 640px) ${NO_CELULAR.larguraToda40}, (max-width: 768px) 100vw, 50vw`}
            className="aspect-square w-full rounded-xl"
          />
          <div>
            <h2 className="font-title text-2xl font-semibold text-ink">
              A plataforma cuida do trabalho chato
            </h2>
            <ul className="mt-6 space-y-4">
              {[
                "Checklist de qualificação que ajuda a declarar a regularidade da locação.",
                "Selo Pronto para Morar para seu anúncio se destacar na busca.",
                "Pagamento mensal direto na sua conta.",
              ].map((item) => (
                <li key={item} className="flex items-start gap-3">
                  <Check className="mt-1 h-5 w-5 shrink-0 text-sage" />
                  <span className="text-ink">{item}</span>
                </li>
              ))}
            </ul>
            <ButtonLink href="/dashboard/imoveis/novo" variant="primary" className="mt-8">
              Começar pela qualificação
            </ButtonLink>
          </div>
        </div>
      </section>
    </>
  );
}

function Benefit({
  id,
  title,
  text,
  largo = false,
}: {
  id: string;
  title: string;
  text: string;
  /** H18: o cartão largo (a caução) põe a foto ao lado do texto a partir do tablet. */
  largo?: boolean;
}) {
  return (
    <div className={largo ? "flex flex-col overflow-hidden rounded-xl border border-sage-200 bg-white md:flex-row" : "flex flex-col overflow-hidden rounded-xl border border-sage-200 bg-white"} data-testid={`proprietarios-custo-${id}`}>
      <div className={largo ? "md:w-2/5 md:shrink-0" : undefined}>
        <FotoCartao cartao={cartaoSecao("para-proprietarios", id)} />
      </div>
      <div className={largo ? "p-6 md:self-center md:p-8" : "p-6"}>
        <h3 className="line-clamp-2 font-title text-lg font-semibold text-ink">{title}</h3>
        <p className="mt-2 text-sm text-muted">{text}</p>
      </div>
    </div>
  );
}
