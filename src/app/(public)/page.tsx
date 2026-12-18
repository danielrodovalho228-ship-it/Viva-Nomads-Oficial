import { isExemplo } from "@/lib/demo-listing";
import { PASSO_CONVERSE_TEXTO } from "@/config/conversa-chat";
import type { Metadata } from "next";
import Link from "next/link";
import { prefetchDoLink } from "@/lib/auth/pedido-novo-no-painel";
import {
  Wifi,
  Building2,
  Search,
  MessageSquare,
  FileSignature,
  ArrowRight,
  Check,
  X,
  Minus,
  ShieldCheck,
  Lock,
  FileCheck,
  BadgeCheck,
  ClipboardCheck,
} from "lucide-react";
import { PERSONAS } from "@/lib/constants";
import { SELOS } from "@/config/selos";
import { PHOTOS } from "@/lib/media";
import { listProperties } from "@/lib/data/properties";
import { haImovelReal } from "@/lib/busca/exemplos-e-pedido";
import { ButtonLink } from "@/components/ui/button";
import { FRASE_ESCADA_TAXAS, SELO_DOCUMENTO_IMOVEL, SELO_DOCUMENTO_CONFERIDO_PELA_VIVA, PROMESSA_ESTADIA } from "@/config/textos-regulados";
import { SpecTag, Eyebrow } from "@/components/ui/badge";
import { BrandImage } from "@/components/brand-image";
import { PropertyCard, PRIMEIRA_FILEIRA } from "@/components/property-card";
import { CARTAO_NO_CELULAR, NO_CELULAR } from "@/lib/fotos/sizes-no-celular";
import { BuscaPrincipal } from "@/components/home/busca-principal";
import { AtalhosCategoria } from "@/components/home/atalhos-categoria";
import { HeroVideoBg } from "@/components/hero-video-bg";
import { VideoInstitucional } from "@/components/institucional/video-institucional";
import { JsonLd } from "@/components/seo/json-ld";
import { organizacao } from "@/lib/seo/estruturados";
import { SITE_URL } from "@/lib/site";
import { HOME_PASSOS_IMAGENS, HOME_PROPRIETARIOS_FUNDO, quantosDestaques } from "@/lib/home-imagens";
import { PRECOS_VISIVEL } from "@/config/precos-visivel";
import { TAXA_MAIOR_TEXTO, TAXA_MENOR_TEXTO } from "@/lib/cobranca/regra";
import { PASSO_ASSINATURA_HOME } from "@/lib/faixas";
import { BarraCompararDaPagina } from "@/components/busca/barra-comparar";


const PERSONA_PHOTOS: Record<string, string> = {
  executivos: PHOTOS.personas.executivos,
  saude: PHOTOS.personas.saude,
  familias: PHOTOS.personas.familias,
  nomades: PHOTOS.personas.nomades,
};

// A home é servida em "/" (URL principal única). O antigo "/home" faz 301 para
// cá (ver next.config.ts). Canonical próprio evita qualquer ambiguidade.
export const metadata: Metadata = {
  alternates: { canonical: "/" },
};

// E33: a home lista os anúncios publicados. Sem isto ela era gerada só no build (estática): publicar ou pausar não
// mudava a home até o próximo deploy. Agora: invalidada nas ações (revalidarAnuncio) + rede de segurança de 60 s.
export const revalidate = 60;

export default async function HomePage() {
  const todos = await listProperties();
  // E1294: há imóvel real publicado? Sem nenhum, os atalhos avisam que as contagens são dos exemplos.
  const haReal = haImovelReal(todos, (p) => isExemplo(p.id));
  const featured = todos.slice(0, quantosDestaques(todos.length));
  // Enquanto só há exemplos, a seção diz isso (nada de "Disponíveis agora").
  const soExemplos = featured.length > 0 && featured.every((p) => isExemplo(p.id));

  return (
    <>
      <JsonLd dados={organizacao(SITE_URL)} />
      {/* ───────── HERO (ordem bab1b2aa): foto em largura cheia + UMA busca ───────── */}
      <section className="relative overflow-hidden bg-night text-white" data-testid="hero-home">
        {/* Fundo: poster = LCP; vídeo só em desktop sem reduced-motion. */}
        <HeroVideoBg />
        <div className="container-page relative z-10 flex min-h-[26rem] flex-col items-center justify-center py-12 text-center sm:min-h-[28rem] lg:min-h-[30rem]">
          <h1 className="max-w-3xl text-balance font-title text-[28px] font-semibold leading-tight sm:text-[40px]">
            Imóveis mobiliados para morar por meses
          </h1>
          <p className="mt-3 text-base font-medium text-white/85 sm:text-lg">
            {PROMESSA_ESTADIA} · sem taxa para o morador
          </p>
          {/* E1461 (12/12): com o topo de volta ao celular, a busca volta a vir depois do título, como antes do E1404. */}
          <div className="mt-8 w-full max-w-xl">
            <BuscaPrincipal />
          </div>
          {/* Prompt 30, item 6: a porta do pedido de moradia na home. */}
          {/* Pedido pendurado (Pista 3): sem pré-carregamento. Com sessão, o proxy redireciona /pedidos/novo para o painel
              (E1391 D4) e o pré-carregamento desse redirecionamento ficava pendurado; o clique real segue para o painel. */}
          <Link href="/pedidos/novo" prefetch={prefetchDoLink("/pedidos/novo")} data-testid="home-publicar-pedido" className="mt-4 inline-flex min-h-11 items-center text-sm font-semibold text-white underline underline-offset-4 hover:text-white/80">
            Não achou? Publicar pedido de moradia
          </Link>
        </div>
      </section>

      {/* ───────── A VIVA EM 30 SEGUNDOS (vídeo institucional v3; só toca no play) ───────── */}
      <VideoInstitucional />

      {/* ───────── ATALHOS POR CATEGORIA ───────── */}
      <AtalhosCategoria imoveis={todos} haReal={haReal} />

      {/* ───────── CONFIANÇA (o que vem com toda estadia) ───────── */}
      <section className="border-y border-line bg-white">
        <div className="container-page grid grid-cols-2 gap-3 py-6 sm:grid-cols-4" data-testid="faixa-confianca">
          <TrustItem icon={Lock} text={SELO_DOCUMENTO_CONFERIDO_PELA_VIVA} />
          <TrustItem icon={FileCheck} text="Caução documentada" />
          <TrustItem icon={ShieldCheck} text={SELO_DOCUMENTO_IMOVEL} />
          <TrustItem icon={BadgeCheck} text="R$ 0 de taxa para o morador" />
        </div>
      </section>

      {/* ───────── PARA QUEM É (linhas editoriais alternadas) ───────── */}
      <section className="bg-surface section-y">
        <div className="container-page">
          <div className="max-w-2xl">
            <Eyebrow>Para quem é</Eyebrow>
            <h2 className="mt-4 font-title font-semibold text-ink display-lg text-balance">
              Feito para morar de verdade, pelo tempo que a vida pedir
            </h2>
          </div>

          <div className="mt-6 md:mt-8 flex flex-col gap-px overflow-hidden rounded-xl border border-line bg-line">
            {/* H9 (auditoria Hallmark, 05/12): cartão de perfil com a foto profissional, sem ícone sozinho num quadrado
                (regra do Daniel, 16/10). */}
            {PERSONAS.map((p, i) => {
              return (
                <div
                  key={p.id}
                  className={`grid items-center gap-6 bg-white p-6 sm:grid-cols-12 sm:p-8 ${
                    i % 2 === 1 ? "sm:[direction:rtl]" : ""
                  }`}
                >
                  <div className="sm:col-span-3 sm:[direction:ltr]">
                    <BrandImage
                      src={PERSONA_PHOTOS[p.id]}
                      alt={p.title}
                      sizes={`(max-width: 640px) ${NO_CELULAR.carrosselPersonas}, 25vw`}
                      className="aspect-[3/2] w-full"
                    />
                  </div>
                  {/* H8 (decisão do Daniel, 05/12): sem os números decorativos "01"–"04"; o texto fica com a coluna deles. */}
                  <div className="sm:col-span-9 sm:[direction:ltr]">
                    <div className="flex flex-wrap items-center gap-3">
                      {/* Fornada S2 (06/12): no celular o título ocupa a linha e o período vai sempre para baixo (antes ia ao lado só quando cabia). */}
                      <h3 className="w-full font-title text-xl font-semibold text-ink sm:w-auto">{p.title}</h3>
                      <span className="rounded-full bg-surface-2 px-2 py-1 text-xs font-semibold text-ink">
                        {p.period}
                      </span>
                    </div>
                    <p className="mt-3 max-w-2xl text-muted">{p.text}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* ───────── PRONTO PARA TRABALHO (spotlight) ───────── */}
      <section className="bg-surface-2 section-y">
        <div className="container-page grid items-center gap-8 lg:grid-cols-2">
          <div className="relative order-2 lg:order-1">
            <BrandImage
              src={PHOTOS.homeOffice}
              alt="Home office montado no imóvel"
              sizes={`(max-width: 640px) ${NO_CELULAR.larguraToda40}, (max-width: 1024px) 100vw, 50vw`}
              className="aspect-[5/4] w-full rounded-xl"
            />
            {/* Conformidade (30/10): o selo fica DENTRO da foto — com -right-4 -top-4 ele saía da coluna no celular. */}
            <div className="absolute right-3 top-3 rounded-xl border border-line bg-white px-4 py-3" data-testid="selo-home-office">
              <p className="font-title text-lg font-semibold text-ink">Internet para home office</p>
            </div>
          </div>

          <div className="order-1 lg:order-2">
            <Eyebrow>Para trabalhar</Eyebrow>
            <h2 className="mt-4 font-title font-semibold text-ink display-lg text-balance">
              Pronto para morar e para trabalhar
            </h2>
            <p className="mt-4 text-lg text-muted">
              Mais que uma cama: além do selo{" "}
              <strong className="text-ink">{SELOS.prontoParaMorar.nome}</strong> ({SELOS.prontoParaMorar.resumo}),
              etiquetas mostram a aptidão de cada imóvel para o trabalho remoto.
            </p>
            <div className="mt-6 flex flex-wrap gap-2">
              <SpecTag kind="home_office" />
              <SpecTag kind="work_located" />
            </div>
            <ul className="mt-8 space-y-4">
              <WorkFeature icon={Wifi} title="Home office no imóvel" text="Cômodo dedicado, mesa e cadeira. Quando a internet é medida no imóvel, o anúncio mostra o número." />
              <WorkFeature icon={Building2} title="Coworkings e cafés na região" text="A página do imóvel lista os que ficam por perto." />
            </ul>
          </div>
        </div>
      </section>

      {/* ───────── COMPARATIVO (tabela) ───────── */}
      <section className="bg-night section-y text-white">
        <div className="container-page">
          <div className="mx-auto max-w-2xl text-center">
            <Eyebrow light>Viva e outras plataformas</Eyebrow>
            <h2 className="mt-4 font-title font-semibold text-white display-lg text-balance">
              Uma categoria à parte: estadia de meses, com contrato de verdade.
            </h2>
          </div>

          {/* Indicador de rolagem (mobile) */}
          <p className="mx-auto mt-12 max-w-4xl px-1 text-xs text-white/70 sm:hidden">
            Deslize para comparar →
          </p>
          <div className="mx-auto mt-2 max-w-4xl rounded-xl border border-white/10 sm:mt-12">
            {/* Rola na horizontal no celular: entra no Tab (tabIndex 0) e tem nome, para o teclado alcançar (axe scrollable-region-focusable). */}
            <div className="overflow-x-auto rounded-xl [scrollbar-width:thin] focus-visible:outline focus-visible:outline-2 focus-visible:outline-white" tabIndex={0} role="region" aria-label="Comparativo entre a Viva Nomads e outras plataformas">
              <table className="w-full min-w-[34rem] text-left text-sm">
                <thead>
                  <tr className="border-b border-white/10 bg-white/[0.03]">
                    <th className="sticky left-0 z-10 bg-night p-4 font-medium text-white/50">
                      Comparativo
                    </th>
                    <th className="p-4">
                      <span className="font-title text-base font-semibold text-white">
                        Viva Nomads
                      </span>
                    </th>
                    <th className="p-4 font-title text-base font-semibold text-white/70">Airbnb</th>
                    <th className="p-4 font-title text-base font-semibold text-white/70">QuintoAndar</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06]">
                  <CompareRow label="Estadia mensal ou mais longa" a="yes" b="partial" c="partial" />
                  <CompareRow label="Mobiliado e pronto para morar" a="yes" b="yes" c="no" />
                  <CompareRow label="Contrato de locação com assinatura digital" a="yes" b="no" c="partial" />
                  <CompareRow label="Dinheiro direto na conta do proprietário" a="yes" b="no" c="no" />
                  <CompareRow label="Custo ao dono: taxa única por contrato e por renovação" a="yes" b="no" c="no" />
                  <CompareRow label="Morador paga R$ 0 de taxa de plataforma" a="yes" b="no" c="yes" />
                </tbody>
              </table>
            </div>
            <p className="px-4 pb-4 pt-3 text-xs text-white/70">
              Comparativo referente à locação mobiliada de média duração, conforme políticas
              públicas das plataformas. Informações conferidas em outubro de 2026.
            </p>
          </div>
        </div>
      </section>

      {/* ───────── COMO FUNCIONA (passos com linha conectora) ───────── */}
      <section className="bg-surface section-y">
        <div className="container-page">
          <div className="max-w-2xl">
            <Eyebrow>Como funciona</Eyebrow>
            <h2 className="mt-4 font-title font-semibold text-ink display-lg text-balance">
              Do anúncio ao contrato em 4 passos
            </h2>
          </div>

          <div className="mt-12 grid grid-cols-1 gap-8 sm:grid-cols-2 md:mt-12" data-testid="passos-home">
            <Step n="1" img={HOME_PASSOS_IMAGENS[0]} icon={Search} title="Busque" text="Encontre imóveis mobiliados pela cidade, período e orçamento. Filtre por Pronto para Morar." />
            <Step n="2" img={HOME_PASSOS_IMAGENS[1]} icon={MessageSquare} title="Converse" text={PASSO_CONVERSE_TEXTO} />
            <Step n="3" img={HOME_PASSOS_IMAGENS[2]} icon={FileSignature} title="Assine com segurança" text={PASSO_ASSINATURA_HOME} />
            <Step n="4" img={HOME_PASSOS_IMAGENS[3]} icon={ClipboardCheck} title="Vistoria de entrada" text="Na chegada, você e o proprietário conferem o estado do imóvel e registram tudo na plataforma." />
          </div>
        </div>
      </section>

      {/* ───────── FAIXA PROPRIETÁRIOS (preto de impacto) ───────── */}
      <section className="bg-surface section-y">
        <div className="container-page">
          <div className="relative overflow-hidden rounded-xl bg-night px-8 py-12 text-white md:px-16 md:py-16" data-testid="bloco-proprietarios">
            {HOME_PROPRIETARIOS_FUNDO.pronta && (
              <>
                <BrandImage src={HOME_PROPRIETARIOS_FUNDO.src} alt="" sizes="100vw" rounded="rounded-none" treat={false} className="absolute inset-0 h-full w-full" />
                <div className="absolute inset-0 bg-night/75" />
              </>
            )}
            <div className="relative grid items-center gap-8 md:grid-cols-2">
              <div>
                <Eyebrow light>Para proprietários</Eyebrow>
                <h2 className="mt-4 font-title font-semibold display-lg text-balance">
                  {/* MIUDOS-A: o espaço antes de "menos" fica no próprio texto do h2 (um {" "} solto some em título flex/grid). */}
                  Mais estabilidade e <span className="text-white">menos tempo com o imóvel parado</span>.
                </h2>
                <p className="mt-4 max-w-md text-white/65">
                  Um morador por uma estadia inteira traz previsibilidade: agenda estável,
                  custos de consumo organizados no contrato e tudo registrado na plataforma. Você
                  anuncia de graça. A taxa de serviço da Viva é do proprietário, sobre o valor mensal × os meses do período, uma vez por contrato e uma vez por renovação, pela faixa de imóveis ativos. {FRASE_ESCADA_TAXAS} Sem mensalidade.
                </p>
              </div>
              <div className="flex flex-col gap-3 md:items-end">
                <ButtonLink href="/para-proprietarios" variant="accent" size="lg">
                  Quero anunciar meu imóvel <ArrowRight className="h-4 w-4" />
                </ButtonLink>
                {/* E555: cartão "Planos e taxas" (no lugar do "Ver preços" solto, que ia para a mesma página). */}
                {/* E563: suspenso enquanto a chave PRECOS_VISIVEL estiver desligada. */}
                {PRECOS_VISIVEL && (
                <Link
                  href="/planos"
                  data-testid="home-planos-taxas"
                  className="group flex min-h-11 w-full items-center gap-3 rounded-lg border border-white/20 bg-white/10 px-4 py-3 text-left transition-colors hover:bg-white/20 md:max-w-xs"
                >
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold text-white">Planos e taxas</span>
                    <span className="block text-sm text-white/80">De {TAXA_MAIOR_TEXTO} a {TAXA_MENOR_TEXTO}, pela faixa de imóveis ativos. Sem mensalidade.</span>
                  </span>
                  <ArrowRight className="h-4 w-4 shrink-0 text-white" aria-hidden />
                </Link>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ───────── IMÓVEIS EM DESTAQUE ───────── */}
      <section className="bg-surface-2 section-y">
        <div className="container-page">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="max-w-xl">
              <Eyebrow>{soExemplos ? "Anúncios de exemplo" : "Imóveis em destaque"}</Eyebrow>
              <h2 className="mt-4 font-title font-semibold text-ink display-lg text-balance">
                {soExemplos ? "Veja como os imóveis aparecem" : "Imóveis mobiliados para morar"}
              </h2>
            </div>
            <Link
              href="/buscar"
              className="alvo-toque inline-flex items-center gap-2 text-sm font-semibold text-ink underline underline-offset-4 hover:text-forest"
            >
              Ver todos os imóveis <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
          {/* E1389: a faixa "Comparar (N)" acima da lista (E529), faixa normal da página. */}
          <BarraCompararDaPagina />
          {featured.length > 0 ? (
            <div className="mt-6 md:mt-8 grid grid-cols-2 gap-x-3 gap-y-6 sm:gap-x-6 sm:gap-y-8 lg:grid-cols-4" data-testid="destaques-home">
              {featured.map((p, i) => (
                <PropertyCard key={p.id} property={p} prioridade={i < PRIMEIRA_FILEIRA} cartaoNoCelular={CARTAO_NO_CELULAR.duasColunas} />
              ))}
            </div>
          ) : (
            <div className="mt-6 md:mt-8 rounded-xl border border-dashed border-line bg-surface px-6 py-12 text-center">
              <p className="font-title text-xl font-semibold text-ink">
                Os primeiros imóveis estão chegando.
              </p>
              <p className="mx-auto mt-2 max-w-md text-muted">
                É proprietário? Anuncie o seu e apareça aqui primeiro.
              </p>
              <ButtonLink href="/dashboard/imoveis/novo" variant="gold" className="mt-6">
                Anunciar meu imóvel
              </ButtonLink>
            </div>
          )}
        </div>
      </section>
    </>
  );
}

function WorkFeature({
  icon: Icon,
  title,
  text,
}: {
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  text: string;
}) {
  return (
    <li className="flex gap-4">
      <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-white text-ink">
        <Icon className="h-5 w-5" />
      </span>
      <div>
        <h3 className="font-title text-base font-semibold text-ink">{title}</h3>
        <p className="text-sm text-muted">{text}</p>
      </div>
    </li>
  );
}

function Step({
  n,
  img,
  icon: Icon,
  title,
  text,
}: {
  n: string;
  img: { src: string; alt: string; pronta: boolean };
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  text: string;
}) {
  return (
    <div className="relative">
      <BrandImage src={img.src} alt={img.alt} sizes={`(max-width: 640px) ${NO_CELULAR.larguraToda40}, 50vw`} className="mb-4 aspect-[16/9] w-full" />
      <div className="flex items-center gap-4">
        <span className="grid h-14 w-14 shrink-0 place-items-center rounded-xl bg-night font-title text-xl font-semibold text-white ring-8 ring-surface">
          {n}
        </span>
        <Icon className="h-6 w-6 text-ink" />
      </div>
      <h3 className="mt-6 font-title text-xl font-semibold text-ink">{title}</h3>
      <p className="mt-2 text-muted">{text}</p>
    </div>
  );
}

function TrustItem({
  icon: Icon,
  text,
}: {
  icon: React.ComponentType<{ className?: string }>;
  text: string;
}) {
  return (
    <span className="flex flex-col items-center gap-2 text-center text-xs text-ink sm:flex-row sm:justify-center sm:gap-2 sm:text-left sm:text-sm">
      <Icon className="h-6 w-6 shrink-0 text-ink sm:h-5 sm:w-5" />
      <span className="leading-tight">{text}</span>
    </span>
  );
}

function CompareRow({
  label,
  a,
  b,
  c,
}: {
  label: string;
  a: "yes" | "no" | "partial";
  b: "yes" | "no" | "partial";
  c: "yes" | "no" | "partial";
}) {
  return (
    <tr className="text-white/80">
      <td className="sticky left-0 z-10 bg-night p-4 font-medium">{label}</td>
      <td className="p-4"><Mark v={a} brand /></td>
      <td className="p-4"><Mark v={b} /></td>
      <td className="p-4"><Mark v={c} /></td>
    </tr>
  );
}

// Texto REAL em cada célula (o ícone é só decoração, aria-hidden) — antes a
// célula era só ícone e a IA/leitor de tela liam vazio.
const MARK_LABEL: Record<"yes" | "no" | "partial", string> = {
  yes: "Sim",
  no: "Não",
  partial: "Parcial",
};

function Mark({ v, brand = false }: { v: "yes" | "no" | "partial"; brand?: boolean }) {
  const Icon = v === "yes" ? Check : v === "partial" ? Minus : X;
  const dot =
    v === "yes"
      ? brand
        ? "bg-white text-night"
        : "bg-white/10 text-white"
      : v === "partial"
        ? "bg-white/10 text-white/50"
        : "bg-white/5 text-white/30";
  return (
    <span className="inline-flex items-center gap-2">
      <span className={`grid h-6 w-6 shrink-0 place-items-center rounded-full ${dot}`}>
        <Icon className="h-4 w-4" aria-hidden />
      </span>
      <span className="text-xs text-white/70">{MARK_LABEL[v]}</span>
    </span>
  );
}
