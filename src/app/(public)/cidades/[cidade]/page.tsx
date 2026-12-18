import { descricaoCidade } from "@/lib/cidades-meta";
import { isExemplo } from "@/lib/demo-listing";
import type { Metadata } from "next";
import Link from "@/components/ui/link";
import { notFound } from "next/navigation";
import { listPropertiesByCity } from "@/lib/data/properties";
import { cityFromSlug } from "@/lib/utils";
import { CITIES } from "@/lib/constants";
import { SELOS } from "@/config/selos";
import { PropertyCard } from "@/components/property-card";
import { ButtonLink } from "@/components/ui/button";
import { JsonLd } from "@/components/seo/json-ld";
import { paginaCidade } from "@/lib/seo/estruturados";
import { SITE_URL } from "@/lib/site";
import { calcularPrecosMedios, rotuloQuartos } from "@/lib/preco-medio";
import { polosDaCidade } from "@/lib/polos";
import { bairrosDaGrade, contaNaBusca } from "@/lib/bairros";
import { baseDaVitrine } from "@/lib/busca/contagem-vitrine";
import { detalheContagemCidade } from "@/lib/cidades";
import { contagemDaBusca } from "@/lib/busca/titulo-busca";
import { MapPin } from "lucide-react";
import { faqPageCidade, perguntasCidade } from "@/lib/seo/anuncio-cidade";
import { MUNICIPIOS } from "@/lib/municipios";
import { municipiosDoSlug, nomeSemOperacao } from "@/lib/indice-cidades";
import { BarraCompararDaPagina } from "@/components/busca/barra-comparar";
import { IlustracaoViva } from "@/components/ilustracoes/ilustracao-viva";
import { ListaDeInteressados } from "@/components/pedidos/lista-de-interessados";
import { cidadeComUf, TEXTO_LISTA_ENQUANTO } from "@/lib/pedidos/interessados";

// F9: dados frescos (revalidatePath nas ações + rede de segurança de 60 s).
export const revalidate = 60;

interface Params {
  params: Promise<{ cidade: string }>;
}

/**
 * Cidade válida (QA do Moacir, 17/10): está na lista liberada (CITIES) OU tem anúncio REAL ativo
 * (o breadcrumb do anúncio aponta para cá). Qualquer outro slug (/cidades/xpto123) é 404 com noindex.
 */
async function cidadeValida(cidade: string): Promise<boolean> {
  if (CITIES.some((c) => c.slug === cidade)) return true;
  if (!/^[a-z0-9-]{2,60}$/.test(cidade)) return false;
  const imoveis = await listPropertiesByCity(cityFromSlug(cidade));
  return imoveis.some((p) => !isExemplo(p));
}

/** E874: município de verdade (lista do IBGE) onde a Viva ainda não opera — página própria, sem 404 seco. */
function semOperacao(cidade: string): { nome: string; ufs: string[] } | null {
  const achados = municipiosDoSlug(cidade, MUNICIPIOS);
  const nome = nomeSemOperacao(achados);
  return nome ? { nome, ufs: achados.map((a) => a.uf) } : null;
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { cidade } = await params;
  if (!(await cidadeValida(cidade))) {
    const s = semOperacao(cidade);
    // Sem operação: a página existe para o visitante, fora do índice. Fora do IBGE: notFound() (noindex do 404).
    return s ? { title: `Ainda não operamos em ${s.nome}`, robots: { index: false, follow: true } } : { title: "Página não encontrada" };
  }
  const name = cityFromSlug(cidade);
  const title = `Imóveis mobiliados mensais em ${name}`;
  const description = descricaoCidade(name);
  return {
    title,
    description,
    // Página local principal (texto próprio da cidade): sempre indexável — antes
    // ficava noindex sem anúncio real e a Viva sumia do Google na cidade. Os
    // imóveis de EXEMPLO continuam fora do índice (página do imóvel e sitemap).
    robots: { index: true, follow: true },
    alternates: { canonical: `/cidades/${cidade}` },
    // openGraph aqui substitui o da raiz inteiro: a imagem precisa vir junto.
    openGraph: {
      title,
      description,
      locale: "pt_BR",
      url: `/cidades/${cidade}`,
      images: [{ url: "/opengraph-image", width: 1200, height: 630, alt: title }],
    },
  };
}

export function generateStaticParams() {
  return CITIES.map((c) => ({ cidade: c.slug }));
}

export default async function CityLandingPage({ params }: Params) {
  const { cidade } = await params;
  if (!(await cidadeValida(cidade))) {
    const s = semOperacao(cidade);
    if (!s) notFound();
    return <CidadeSemOperacao nome={s.nome} ufs={s.ufs} />;
  }
  const name = cityFromSlug(cidade);
  // E446: a MESMA base da busca (com imóvel real os exemplos saem; sem nenhum, aparecem): lista, total e bairros leem esta.
  const properties = baseDaVitrine(await listPropertiesByCity(name), (p) => isExemplo(p.id));
  const infoCidade = CITIES.find((c) => c.slug === cidade);
  const precosMedios = calcularPrecosMedios(properties);
  // E446: os bairros contam o mesmo que a lista acima e a busca (exemplos inclusos com a vitrine ligada).
  const bairros = bairrosDaGrade(cidade, properties, contaNaBusca);
  const atualizadoEm = new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo" }).format(new Date());

  return (
    <>
      {infoCidade && <JsonLd dados={paginaCidade(SITE_URL, infoCidade, properties, (id) => isExemplo(id))} />}
      {infoCidade && <JsonLd dados={faqPageCidade(name)} />}
      <section className="bg-forest section-y text-white">
        <div className="container-page">
          <nav className="text-sm text-white/80">
            <Link href="/" className="alvo-toque underline-offset-4 hover:underline">
              Início
            </Link>{" "}
            / <span className="text-white">{name}</span>
          </nav>
          <h1 className="mt-4 max-w-3xl font-title text-2xl font-semibold md:text-[28px]">
            Imóveis mobiliados mensais em {name}
          </h1>
          <p className="mt-4 max-w-2xl text-lg text-white/80">
            Imóveis mobiliados e prontos para morar em {name}, para estadias de 30 a 180 dias.
            Para executivos em transferência, profissionais de saúde, famílias em transição,
            estudantes e nômades digitais — instalados e em casa desde o primeiro dia.
          </p>
        </div>
      </section>

      <section className="container-page section-y">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            {/* E446: o número é o da busca (mesma função); o detalhe reais × exemplo fica embaixo. */}
            <h2 className="font-title text-2xl font-semibold tabular-nums text-ink" data-testid="cidade-contagem">
              {contagemDaBusca({ n: properties.length, local: name })}
            </h2>
            {(() => {
              const d = detalheContagemCidade(properties.filter((p) => !isExemplo(p.id)).length, properties.filter((p) => isExemplo(p.id)).length);
              return d ? (
                <p className="mt-1 text-sm text-muted" data-testid="cidade-contagem-detalhe">
                  {d}
                </p>
              ) : null;
            })()}
          </div>
          <ButtonLink href="/buscar" variant="outline" size="sm">
            Ver toda a busca
          </ButtonLink>
        </div>

        {/* E1389: a faixa "Comparar (N)" acima da lista (E529), faixa normal da página. */}
        <BarraCompararDaPagina />
        {properties.length > 0 ? (
          <div className="mt-8 grid auto-rows-fr gap-x-6 gap-y-8 sm:grid-cols-2 lg:grid-cols-4" data-testid="cidade-imoveis">
            {properties.map((p) => (
              <PropertyCard key={p.id} property={p} />
            ))}
          </div>
        ) : (
          <div className="mt-8 rounded-xl border border-dashed border-line p-12 text-center">
            {/* E1374 fornada 3: o desenho da família no vazio da cidade. */}
            <IlustracaoViva nome="cidade" className="mx-auto h-24 w-32" />
            <p className="mt-4 text-muted">
              Ainda não há imóveis publicados em {name}. É proprietário aqui?
            </p>
            <ButtonLink href="/dashboard/imoveis/novo" variant="primary" className="mt-4">
              Anuncie seu imóvel em {name}
            </ButtonLink>
          </div>
        )}

        {precosMedios.length > 0 && (
          <div className="mt-12 max-w-3xl" data-testid="precos-medios">
            <h2 className="font-title text-2xl font-semibold text-ink">Valor médio por mês em {name}</h2>
            <p className="mt-2 text-sm text-muted">
              Média dos anúncios publicados na Viva, por bairro e número de quartos. Só mostramos a média
              quando há pelo menos 3 anúncios no grupo. Atualizado em {atualizadoEm}.
            </p>
            <ul className="mt-4 divide-y divide-divisor rounded-xl border border-line">
              {precosMedios.map((g) => (
                <li key={`${g.bairro}-${g.quartos}`} className="flex items-center justify-between gap-4 px-4 py-3">
                  <span className="text-ink">
                    {g.bairro} <span className="text-muted">· {rotuloQuartos(g.quartos)}</span>
                  </span>
                  <span className="shrink-0 text-right font-semibold text-forest">
                    {g.media === null ? (
                      <span className="text-sm font-normal text-muted">Dados insuficientes</span>
                    ) : (
                      `R$ ${g.media.toLocaleString("pt-BR")} por mês`
                    )}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}

        {bairros.length > 0 && (
          <div className="mt-12" data-testid="bairros-grade">
            <h2 className="font-title text-2xl font-semibold text-ink">Bairros de {name}</h2>
            {/* Grade par (varredura 02/11, tablet): em 2 colunas, o último bairro ímpar ocupa a linha inteira; no computador (3 colunas), o que sobra preenche a linha (varredura 23). */}
            <ul className="mt-4 grid gap-3 sm:grid-cols-2 sm:max-lg:[&>:last-child:nth-child(odd)]:col-span-full lg:grid-cols-6 lg:[&>*]:col-span-2 lg:[&>:last-child:nth-child(3n+1)]:col-span-6 lg:[&>:last-child:nth-child(3n+2)]:col-span-3 lg:[&>:nth-last-child(2):nth-child(3n+1)]:col-span-3" data-testid="bairros-lista">
              {bairros.map((b) => (
                <li key={b.slug}>
                  <Link
                    href={`/cidades/${cidade}/${b.slug}`}
                    data-testid="bairro-cartao"
                    className="flex items-center gap-4 rounded-xl border border-line p-4 hover:border-ink"
                  >
                    <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-surface-2 text-ink" aria-hidden>
                      <MapPin className="h-6 w-6" />
                    </span>
                    <span className="min-w-0">
                      <span className="block truncate font-semibold text-ink">{b.nome}</span>
                      <span className="block text-sm text-muted">{b.total === 0 ? "Sem imóveis no momento" : `${b.total} ${b.total === 1 ? "imóvel" : "imóveis"}`}</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        )}

        {polosDaCidade(cidade).length > 0 && (
          <div className="mt-12 max-w-3xl" data-testid="polos-da-cidade">
            <h2 className="font-title text-2xl font-semibold text-ink">Por região de {name}</h2>
            <ul className="mt-4 grid gap-3 sm:grid-cols-2">
              {polosDaCidade(cidade).map((p) => (
                <li key={p.slug}>
                  <Link href={`/cidades/${cidade}/${p.slug}`} className="block rounded-xl border border-line p-4 font-semibold text-ink hover:border-ink">
                    {p.nome}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* Texto otimizado para SEO */}
        <div className="prose mt-12 max-w-3xl text-muted">
          <h3 className="font-title text-xl font-semibold text-ink">
            Por que alugar mobiliado por 30 a 180 dias em {name}?
          </h3>
          <p className="mt-3 leading-relaxed">
            A locação mensal mobiliada é feita para quem vai morar em {name} por algumas
            semanas ou meses: você entra com tudo pronto e a tranquilidade de um contrato
            formal de 30 a 180 dias, aceito em condomínios e com
            segurança para morador e proprietário. É o meio-termo entre a locação
            tradicional e a hospedagem por diária.
          </p>
          <p className="mt-3 leading-relaxed">
            Todos os imóveis do Viva Nomads em {name} são mobiliados e qualificados. O selo{" "}
            <strong className="text-ink">{SELOS.prontoParaMorar.nome}</strong> marca o imóvel{" "}
            {SELOS.prontoParaMorar.resumo}; etiquetas como{" "}
            <strong className="text-ink">{SELOS.homeOffice.nome}</strong> ({SELOS.homeOffice.resumo})
            e <strong className="text-ink">{SELOS.bemLocalizado.nome}</strong> ({SELOS.bemLocalizado.resumo})
            ajudam quem trabalha remoto ou está em projeto temporário na cidade.
          </p>
        </div>


        <div className="mt-12 max-w-3xl" data-testid="faq-cidade">
          <h3 className="font-title text-xl font-semibold text-ink">Perguntas frequentes sobre {name}</h3>
          <dl className="mt-3 space-y-4">
            {perguntasCidade(name).map((q) => (
              <div key={q.pergunta}>
                <dt className="font-semibold text-ink">{q.pergunta}</dt>
                <dd className="mt-1 text-muted">{q.resposta}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>
    </>
  );
}

/** E874: a cidade existe, mas a Viva ainda não opera nela — diz isso e dá os próximos passos (nunca um 404 seco). */
function CidadeSemOperacao({ nome, ufs }: { nome: string; ufs: string[] }) {
  return (
    <section className="container-page section-y" data-testid="cidade-sem-operacao">
      <nav className="text-sm text-muted">
        <Link href="/" className="alvo-toque underline-offset-4 hover:underline">
          Início
        </Link>{" "}
        /{" "}
        <Link href="/cidades" className="alvo-toque underline-offset-4 hover:underline">
          Cidades
        </Link>{" "}
        / <span className="text-ink">{nome}</span>
      </nav>
      {/* E1374 fornada 3: o desenho da família na cidade onde a Viva ainda não opera. */}
      <IlustracaoViva nome="cidade" className="mt-6 h-24 w-32" />
      <h1 className="mt-4 font-title text-2xl font-semibold text-ink md:text-[28px]">Ainda não operamos em {nome}</h1>
      {/* E1418 F3: a cidade sempre com o estado; entre homónimas, as UFs todas (nenhuma é escolhida por conta própria). */}
      <p className="mt-1 text-sm font-semibold text-forest" data-testid="cidade-sem-operacao-uf">
        {ufs.length === 1 ? cidadeComUf(nome, ufs[0]) : `${nome} · ${ufs.join(", ")}`}
      </p>
      <p className="mt-2 max-w-2xl text-muted" data-testid="cidade-sem-operacao-texto">
        A Viva ainda não chegou a {nome}
        {ufs.length > 1 ? ` (${ufs.join(", ")})` : ` – ${ufs[0]}`}. Quando a primeira casa entrar, avisamos quem estiver na lista de interessados.
      </p>
      {/* E1418 F3 (tela 8): a lista de interessados — o e-mail serve só para aquele aviso; a saída é a um toque. */}
      <ListaDeInteressados cidade={nome} ufs={ufs} />
      <div className="mt-6 max-w-xl" data-testid="cidade-sem-operacao-enquanto">
        <h2 className="font-title text-lg font-semibold text-ink">Enquanto isso</h2>
        <p className="mt-1 text-sm text-muted">{TEXTO_LISTA_ENQUANTO}</p>
        <div className="mt-3 flex flex-wrap gap-3">
          <ButtonLink href={`/pedidos/novo?cidade=${encodeURIComponent(nome)}`} variant="secondary" data-testid="cidade-sem-operacao-pedido">
            Publicar o pedido mesmo assim
          </ButtonLink>
          <ButtonLink href="/cidades" variant="ghost" data-testid="cidade-sem-operacao-cidades">
            Ver cidades onde já operamos
          </ButtonLink>
        </div>
      </div>
    </section>
  );
}
