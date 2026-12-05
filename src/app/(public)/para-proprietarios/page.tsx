import type { Metadata } from "next";
import { DESTINO_PEDIR_AJUDA } from "@/lib/anuncio/pedir-ajuda";
import Link from "next/link";
import { Check, ArrowRight, MapPin, MapPinned, FileText, Landmark, type LucideIcon } from "lucide-react";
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
import { FRASE_ESCADA_TAXAS } from "@/config/textos-regulados";
import { BOTAO_SIMULADOR_PUBLICO, NOTA_SIMULADOR_NA_CONTA } from "@/lib/simulador-na-conta";
import { PRECOS_VISIVEL } from "@/config/precos-visivel";
import { AVISO_APROVACAO, PUBLICAMOS_PARA_VOCE_TEXTO } from "@/lib/ajuda-publicacao/ajuda";

// VOCAB-A: a taxa de serviço vem da fonte única (lib/cobranca/regra.ts), nunca digitada à mão.
// E805/078: a escada inteira e a linha das carteiras vêm da fonte única (FRASE_ESCADA_TAXAS).
const TAXA_MAIOR = TAXA_MAIOR_TEXTO;

/*
  H17 (decisão do Gerente, 05/12, seguindo o mockup publico-proprietarios de 24/10): a fileira de 4 cartões de valor, com os
  textos do mockup. O cartão da identidade do mockup não entra (o coordenador manteve o corte de 04/12: nada de promessa
  de verificação); o quarto é "Endereço protegido", com a frase aprovada pelo coordenador, que segue o comportamento real
  (o endereço exato é liberado após o aceite da candidatura, como no cartão do preço e no mapa). O dos
  pedidos mantém a porta do E718 (/dashboard/pedidos-cidade).
*/
const CARTOES_VALOR: { id: string; icone: LucideIcon; titulo: string; texto?: string }[] = [
  { id: "pedidos", icone: MapPin, titulo: "Pedidos de moradia da sua cidade chegam até você", texto: "Receba solicitações compatíveis perto do seu imóvel" },
  { id: "contrato", icone: FileText, titulo: "Contrato digital e recibos automáticos", texto: "Assine e envie tudo digitalmente, sem burocracia" },
  { id: "recebe", icone: Landmark, titulo: "Você recebe direto, sem a Viva segurar o pagamento", texto: "Transferência direto para sua conta, de forma segura" },
  { id: "endereco", icone: MapPinned, titulo: "Endereço protegido", texto: "O endereço exato só aparece depois que a candidatura é aceita." },
];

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
        <p className="w-full max-w-2xl scroll-mt-24 text-base text-white/90" id="taxa" data-testid="anunciar-taxa">
          <strong>Anuncie de graça.</strong> A taxa de serviço da Viva é de {TAXA_MAIOR} sobre o valor total do contrato fechado. {FRASE_ESCADA_TAXAS} {/* E563: o link para os preços só com a chave ligada. */}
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
      </BannerTopo>

      {/* E718 (mockup publico-proprietarios): os três blocos que faltavam — pedidos da cidade, "Publicamos para você" e o simulador.
          Decisão do Daniel (08/11): completar. Texto só do que o produto faz; nenhum valor de exemplo (o simulador começa vazio, E294). */}
      <section className="container-page pt-12" data-testid="proprietarios-blocos-mockup">
        {/* H17 (auditoria Hallmark, 05/12): três tratamentos diferentes, como no mockup — cartões pequenos com borda, faixa
            cinzenta sem borda com foto, faixa verde — em vez de 4 caixas largas iguais. */}
        <div className="flex flex-col gap-4">
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4" data-testid="proprietarios-cartoes-valor">
            {CARTOES_VALOR.map((c) => {
              const Icone = c.icone;
              return (
                <li key={c.id} className="flex gap-4 rounded-xl border border-line bg-white p-6 sm:flex-col" data-testid={`proprietarios-valor-${c.id}`}>
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-sage-100 text-forest">
                    <Icone className="h-5 w-5" aria-hidden />
                  </span>
                  <div className="flex flex-1 flex-col">
                    <h2 className="font-title text-lg font-semibold text-forest">{c.titulo}</h2>
                    {c.texto && <p className="mt-1 text-base text-muted">{c.texto}</p>}
                    {c.id === "pedidos" && (
                      <Link href="/dashboard/pedidos-cidade" className="alvo-toque mt-auto inline-flex items-center gap-1 pt-3 font-medium text-forest underline-offset-2 hover:underline" data-testid="proprietarios-ver-pedidos">
                        Ver pedidos da cidade <ArrowRight className="h-4 w-4" aria-hidden />
                      </Link>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>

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
            <div className="relative hidden md:block md:w-2/5" data-testid="proprietarios-publicamos-foto">
              <BrandImage
                src="/images/imoveis/placeholder-imovel-sala.webp"
                alt="Sala de um imóvel mobiliado, com sofá, cozinha aberta e um canto de trabalho"
                rounded="rounded-none"
                sizes="(max-width: 768px) 0px, 40vw"
                className="h-full min-h-56 w-full"
              />
            </div>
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

      {/* Quanto custa, em reais, contra o Airbnb (versão curta; a completa fica em /precos).
          H17: sai da sequência de caixas — depois do simulador, em largura total e sem moldura; o conteúdo não muda. */}
      <section className="container-page section-y" data-testid="proprietarios-quanto-paga">
        <ComparativoPrecos variante="curto" semMoldura />
      </section>

      {/* Como funciona para o proprietário — fluxo com imagens. */}
      <section className="bg-surface-2 section-y" data-testid="proprietarios-fluxo">
        <div className="container-page">
          <h2 className="text-center font-title text-2xl font-semibold text-ink">Do anúncio às chaves, em 3 passos</h2>
          <ol className="mt-12 grid gap-6 md:grid-cols-3">
            {[
              { foto: "/images/unicas/prop-passo-anuncie.webp", alt: "Proprietário fotografando a sala para o anúncio", t: "Anuncie de graça", d: "Fotos, valor e regras da casa. A qualificação ajuda a ganhar o selo Pronto para Morar." },
              { foto: "/images/unicas/prop-passo-converse.webp", alt: "Conversa com o morador pelo celular", t: "Converse e escolha", d: "Os interessados falam com você pela plataforma; telefone e e-mail nunca são trocados." },
              { foto: "/images/unicas/prop-passo-feche.webp", alt: "Entrega das chaves ao morador", t: "Feche com contrato", d: `Contrato digital de 30 a 180 dias, caução de ${REGRA_CAUCAO} e o valor mensal direto na sua conta.` },
            ].map((p, i) => (
              <li key={p.t} className="overflow-hidden rounded-xl border border-line bg-white ">
                <BrandImage src={p.foto} alt={p.alt} rounded="rounded-none" sizes="(max-width: 768px) 100vw, 33vw" className="aspect-[16/10] w-full" />
                <div className="p-6">
                  <span className="grid h-8 w-8 place-items-center rounded-full bg-forest text-sm font-semibold text-white">{i + 1}</span>
                  <h3 className="mt-3 font-title text-lg font-semibold text-ink">{p.t}</h3>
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
        <div className="mt-12 grid gap-6 md:grid-cols-2 lg:grid-cols-4">
          <Benefit id="custos" title="Custos que podem ser transferidos" text="Água, luz, condomínio e IPTU podem ser do morador durante a estadia, conforme o contrato." />
          <Benefit id="ocupacao" title="Menos imóvel parado" text="Um morador por uma estadia inteira, inclusive nos meses fracos do turismo." />
          <Benefit id="contrato" title="Contrato com validade jurídica" text="Contrato de 30 a 180 dias gerado e assinado digitalmente, com validade jurídica." />
          <Benefit id="caucao" title="Caução" text={`Caução documentada. ${CAUCAO_FRASE} ${CAUCAO_REGRA_PUBLICA} A plataforma organiza e documenta; não é a garantidora.`} />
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
}: {
  id: string;
  title: string;
  text: string;
}) {
  return (
    <div className="flex flex-col overflow-hidden rounded-xl border border-sage-200 bg-white">
      <FotoCartao cartao={cartaoSecao("para-proprietarios", id)} />
      <div className="p-6">
        <h3 className="line-clamp-2 font-title text-lg font-semibold text-ink">{title}</h3>
        <p className="mt-2 text-sm text-muted">{text}</p>
      </div>
    </div>
  );
}
