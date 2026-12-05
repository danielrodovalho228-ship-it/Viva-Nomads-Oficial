import type { Metadata } from "next";
import { DESTINO_PEDIR_AJUDA } from "@/lib/anuncio/pedir-ajuda";
import Link from "next/link";
import { Check, ArrowRight, MapPin } from "lucide-react";
import { ButtonLink } from "@/components/ui/button";
import { BrandImage } from "@/components/brand-image";
import { BannerTopo } from "@/components/institucional/banner-topo";
import { FotoCartao } from "@/components/institucional/foto-cartao";
import { cartaoSecao } from "@/lib/cartoes-secao";
import { CAUCAO_FRASE, CAUCAO_REGRA_PUBLICA } from "@/lib/faixas";
import { REGRA_CAUCAO } from "@/lib/caucao-regra";
import { ComparativoPrecos } from "@/components/precos/comparativo-precos";
import { JsonLd } from "@/components/seo/json-ld";
import { servicoProprietarios } from "@/lib/seo/estruturados";
import { SITE_URL } from "@/lib/site";
import { CITIES } from "@/lib/constants";
import { TAXA_MAIOR_TEXTO } from "@/lib/cobranca/regra";
import { INTRO_ESCADA_TAXAS, escadaTaxasItens } from "@/lib/cobranca/regra";
import { TEXTO_CARTEIRAS } from "@/config/planos";
import { BOTAO_SIMULADOR_PUBLICO, NOTA_SIMULADOR_NA_CONTA } from "@/lib/simulador-na-conta";
import { PRECOS_VISIVEL } from "@/config/precos-visivel";
import { AVISO_APROVACAO, PUBLICAMOS_PARA_VOCE_TEXTO } from "@/lib/ajuda-publicacao/ajuda";

// VOCAB-A: a taxa de serviço vem da fonte única (lib/cobranca/regra.ts), nunca digitada à mão.
// E805/078: a escada inteira e a linha das carteiras vêm da fonte única. H12 (ORDEM-DUET-1971): a escada em lista, uma faixa
// por linha (escadaTaxasItens), em vez da cadeia de pontos médios; os valores são os mesmos da FRASE_ESCADA_TAXAS.
const TAXA_MAIOR = TAXA_MAIOR_TEXTO;

export const metadata: Metadata = {
  alternates: { canonical: "/para-proprietarios" },
  title: "Para proprietários: estadias de 1 a 6 meses",
  // E1297 (a): o openGraph do segmento substitui o da raiz por inteiro — sem `images`, a página partilhava sem imagem.
  openGraph: {
    type: "website",
    locale: "pt_BR",
    siteName: "Viva Nomads",
    url: "/para-proprietarios",
    images: [{ url: "/opengraph-image", width: 1200, height: 630, alt: "Para proprietários: estadias de 1 a 6 meses" }],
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
        titulo={
          <>
            Seu imóvel mobiliado ocupado por <span className="text-green-300">meses</span>, com contrato
          </>
        }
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
            <strong>Anuncie de graça.</strong> A taxa de serviço da Viva é de {TAXA_MAIOR} sobre o valor total do contrato fechado. {INTRO_ESCADA_TAXAS}
          </p>
          <ul className="mt-1 list-disc space-y-1 pl-4" data-testid="anunciar-taxa-faixas">
            {escadaTaxasItens().map((faixa) => (
              <li key={faixa}>{faixa}</li>
            ))}
          </ul>
          <p className="mt-1">
            {TEXTO_CARTEIRAS} {/* E563: o link para os preços só com a chave ligada. */}
            {PRECOS_VISIVEL ? (
              <>
                Sem mensalidade —{" "}
                <Link href="/precos" className="font-medium text-green-300 underline-offset-2 hover:underline">
                  ver os preços
                </Link>
                .
              </>
            ) : (
              "Sem mensalidade."
            )}
          </p>
        </div>
      </BannerTopo>

      {/* E718 (mockup publico-proprietarios): os três blocos que faltavam — pedidos da cidade, "Publicamos para você" e o simulador.
          Decisão do Daniel (08/11): completar. Texto só do que o produto faz; nenhum valor de exemplo (o simulador começa vazio, E294). */}
      <section className="container-page pt-12" data-testid="proprietarios-blocos-mockup">
        <div className="flex flex-col gap-4">
          <div className="flex flex-col gap-4 rounded-xl border border-line bg-white p-6 sm:flex-row sm:items-center sm:justify-between" data-testid="proprietarios-pedidos-cidade">
            <div className="flex items-start gap-4">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-sage-100 text-forest">
                <MapPin className="h-5 w-5" aria-hidden />
              </span>
              <div>
                <h2 className="font-title text-lg font-semibold text-ink sm:text-2xl">Pedidos de moradia da sua cidade chegam até você</h2>
                <p className="mt-1 text-base text-muted">Veja os pedidos de quem procura moradia perto do seu imóvel e responda pela plataforma.</p>
              </div>
            </div>
            <ButtonLink href="/dashboard/pedidos-cidade" variant="secondary" size="lg" className="w-full sm:w-auto" data-testid="proprietarios-ver-pedidos">
              Ver pedidos da cidade
            </ButtonLink>
          </div>

          <div className="flex flex-col gap-4 overflow-hidden rounded-xl border border-line bg-surface-2 sm:flex-row sm:items-center" data-testid="proprietarios-publicamos">
            <div className="flex-1 p-6">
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
            {/* Frente 3 (t112): sem foto — a única que havia era a do passo "Anuncie de graça" desta mesma página, e a regra das
                imagens únicas (ordens 19b8abf5/de7b27fd) proíbe repetir. Foto própria para este bloco: pedido em aberto no PR. */}
          </div>

          <div className="flex flex-col gap-4 rounded-xl bg-forest p-6 text-white sm:flex-row sm:items-center sm:justify-between" data-testid="proprietarios-simulador">
            <div>
              <h2 className="font-title text-lg font-semibold sm:text-2xl">Simulador de rentabilidade</h2>
              <p className="mt-1 text-base text-white/85">Estime quanto o seu imóvel pode render por mês com os números que você digitar. A Viva não preenche valor nenhum por você.</p>
              {/* E903: o simulador fica na conta; o visitante sabe disso antes do clique (antes: caía no login sem aviso). */}
              <p className="mt-1 text-sm text-white/85" data-testid="proprietarios-simulador-conta">{NOTA_SIMULADOR_NA_CONTA}</p>
            </div>
            <ButtonLink href="/dashboard/simulador" variant="inverse" size="lg" className="w-full sm:w-auto" data-testid="proprietarios-calcular">
              {BOTAO_SIMULADOR_PUBLICO}
            </ButtonLink>
          </div>
        </div>
      </section>

      {/* Quanto custa, em reais, contra o Airbnb (versão curta; a completa fica em /precos). */}
      <section className="container-page pt-12">
        <div className="mx-auto max-w-2xl">
          <ComparativoPrecos variante="curto" />
        </div>
      </section>

      {/* Como funciona para o proprietário — fluxo com imagens. */}
      <section className="bg-surface-2 section-y mt-12" data-testid="proprietarios-fluxo">
        <div className="container-page">
          <h2 className="text-center font-title text-2xl font-semibold text-ink">Do anúncio às chaves, em 3 passos</h2>
          {/* H18 (auditoria Hallmark, 05/12; julgamento do Gerente): uma linha numerada sem caixas — os números ligados por um
              traço (vertical no celular, horizontal no computador), com o título e o texto de cada passo. */}
          <ol className="mx-auto mt-12 grid max-w-5xl gap-8 md:grid-cols-3 md:gap-12" data-testid="proprietarios-passos-linha">
            {[
              { t: "Anuncie de graça", d: "Fotos, valor e regras da casa. A qualificação ajuda a ganhar o selo Pronto para Morar." },
              { t: "Converse e escolha", d: "Os interessados falam com você pela plataforma; telefone e e-mail nunca são trocados." },
              { t: "Feche com contrato", d: `Contrato digital de 30 a 180 dias, caução de ${REGRA_CAUCAO} e o valor mensal direto na sua conta.` },
            ].map((p, i) => (
              <li key={p.t} className="relative flex gap-4 md:flex-col">
                {/* O traço até ao número seguinte (o último passo não tem): acaba no círculo 3. Vertical no celular (o
                    intervalo da lista é gap-8), horizontal no computador (gap-12). */}
                {i < 2 && (
                  <span aria-hidden className="absolute left-4 top-8 -bottom-8 w-px bg-sage-200 md:left-8 md:-right-12 md:top-4 md:bottom-auto md:h-px md:w-auto" data-testid="proprietarios-passos-traco" />
                )}
                <span className="relative grid h-8 w-8 shrink-0 place-items-center rounded-full bg-forest text-sm font-semibold text-white">{i + 1}</span>
                <div>
                  <h3 className="font-title text-lg font-semibold text-ink">{p.t}</h3>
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
            sizes="(max-width: 768px) 100vw, 50vw"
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
