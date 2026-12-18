import type { Metadata } from "next";
import Link from "@/components/ui/link";
import { notFound } from "next/navigation";
import { Megaphone } from "lucide-react";
import { listProperties } from "@/lib/data/properties";
import { resolverDestino, temposAte } from "@/lib/data/tempos";
import { createAdminClient } from "@/lib/supabase/admin";
import { isExemplo } from "@/lib/demo-listing";
import { baseDoPertoDe } from "@/lib/perto-de";
import { PropertyCard } from "@/components/property-card";
import { PropertyMap } from "@/components/property-map-lazy";
import { buttonClasses } from "@/components/ui/button";
import { poloDoDestino } from "@/lib/polos";
import { BarraCompararDaPagina } from "@/components/busca/barra-comparar";
import { IlustracaoViva } from "@/components/ilustracoes/ilustracao-viva";

export const revalidate = 300;

interface Params {
  params: Promise<{ slug: string }>;
}

/** "perto do HC-UFU", "perto da UFU — Campus Umuarama". */
const pertoDe = (nome: string, artigo: string) => `perto ${artigo === "o" ? "do" : artigo === "a" ? "da" : "de"} ${nome}`;

async function dadosDaPagina(slug: string) {
  const admin = createAdminClient();
  if (!admin || !/^[a-z0-9-]{2,60}$/.test(slug)) return null;
  const { data: d, error } = await admin.from("destinos").select("nome, artigo, cidade, uf").eq("slug", slug).eq("ativo", true).maybeSingle();
  // Achado 126: a falha não vira 404 numa página pública indexada — cai no aviso de erro do site.
  if (error) throw new Error("Não foi possível abrir esta página agora.");
  const destino = d ? await resolverDestino({ destino: slug }, admin) : null;
  if (!d || !destino) return null;
  // E889: a MESMA base da região/busca (exemplos enquanto não há real) — antes descartava todo exemplo e abria vazia.
  const daCidade = baseDoPertoDe(await listProperties(), d.cidade as string, (p) => isExemplo(p.id));
  const { itens } = await temposAte(destino, "carro", { ids: daCidade.map((p) => p.id) }, admin);
  const tempo = new Map(itens.map((i) => [i.id, i]));
  const imoveis = [...daCidade].sort((a, b) => (tempo.get(a.id)?.min ?? 999) - (tempo.get(b.id)?.min ?? 999));
  return { d: d as { nome: string; artigo: string; cidade: string; uf: string }, imoveis, tempo };
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { slug } = await params;
  const dados = await dadosDaPagina(slug);
  if (!dados) return { robots: { index: false } };
  const title = `Imóveis mobiliados ${pertoDe(dados.d.nome, dados.d.artigo)}`;
  const description = `Imóveis mobiliados para locação mensal ${pertoDe(dados.d.nome, dados.d.artigo)}, em ${dados.d.cidade}, em ordem de tempo até lá.`;
  const url = `/imoveis-perto-de/${slug}`;
  // Sem imóvel, a página existe (com o "Avise-me") mas fica fora do índice até ter o primeiro.
  return dados.imoveis.length > 0
    ? { title, description, robots: { index: true, follow: true }, alternates: { canonical: url }, openGraph: { title, description, locale: "pt_BR", url } }
    : { title, description, robots: { index: false, follow: true } };
}

export default async function PertoDePage({ params }: Params) {
  const { slug } = await params;
  const dados = await dadosDaPagina(slug);
  if (!dados) notFound();
  const { d, imoveis, tempo } = dados;
  const perto = pertoDe(d.nome, d.artigo);
  const pedido = `/pedidos/novo?cidade=${encodeURIComponent(d.cidade)}&destino=${slug}`;
  // A página do polo é o guia do bairro; esta é a lista por tempo até o destino. Uma liga para a outra.
  const polo = poloDoDestino(slug);

  return (
    <>
      <section className="bg-forest section-y text-white">
        <div className="container-page">
          <nav className="text-sm text-white/60">
            <Link href="/" className="hover:text-champagne">Início</Link> / <span className="text-white/80">{d.nome}</span>
          </nav>
          <h1 className="mt-4 max-w-3xl font-title text-[28px] font-semibold">Imóveis mobiliados {perto}</h1>
          <p className="mt-4 max-w-2xl text-lg text-white/80">
            Em ordem de tempo de carro até {d.artigo ? `${d.artigo} ` : ""}{d.nome}, em {d.cidade}. Locação de 30 a 180 dias.
          </p>
        </div>
      </section>

      <section className="container-page section-y">
        {imoveis.length > 0 ? (
          <>
            <h2 className="font-title text-2xl font-semibold text-ink">
              {imoveis.length} {imoveis.length === 1 ? "imóvel" : "imóveis"} {perto}
            </h2>
            <div className="mt-6 overflow-hidden rounded-xl" data-testid="perto-de-mapa">
              <PropertyMap
                className="aspect-[16/9] w-full"
                center={{ lat: imoveis[0].lat, lng: imoveis[0].lng }}
                markers={imoveis.map((i) => ({ id: i.id, lat: i.lat, lng: i.lng, kind: "property" as const }))}
                approximate
              />
            </div>
            <p className="mt-2 text-xs text-muted">Áreas aproximadas: o endereço exato é liberado após o aceite da candidatura.</p>
            {/* E1389: a faixa "Comparar (N)" acima da lista (E529), faixa normal da página. */}
            <BarraCompararDaPagina />
            {/* E1401: a grade segue o cartão novo como a /buscar (E1358): items-start (cada cartão com a própria altura) e o
                item min-w-0 (o título numa linha não alarga o item além da margem). */}
            <div className="mt-8 grid items-start gap-x-6 gap-y-8 sm:grid-cols-2 lg:grid-cols-3" data-testid="perto-de-anuncios">
              {imoveis.map((i) => (
                <div key={i.id} className="flex min-w-0 flex-col" data-testid="perto-de-cartao">
                  <PropertyCard property={i} />
                  {tempo.get(i.id) && <p className="mt-2 text-sm font-medium text-ink" data-testid="tempo-cartao">{tempo.get(i.id)!.texto}</p>}
                </div>
              ))}
            </div>
            <p className="mt-12 text-sm">
              <Link href={`/buscar?destino=${slug}&modo=carro`} className="font-semibold text-forest underline">
                Filtrar por tempo, valor e datas na busca
              </Link>
            </p>
          </>
        ) : (
          <div className="rounded-xl border border-dashed border-sage-200 p-8 text-center" data-testid="perto-de-vazio">
            {/* E1374 fornada 3: o desenho da família no vazio de "perto de". */}
            <IlustracaoViva nome="cidade" className="mx-auto h-24 w-32" />
            <p className="mt-4 font-title text-lg font-semibold text-ink">Ainda não há imóvel publicado {perto}.</p>
            <p className="mt-2 text-sm text-muted">
              Publique um pedido de moradia: os proprietários de {d.cidade} veem o que você precisa e falam com você pela plataforma.
            </p>
            <p className="mt-4 text-sm font-medium text-ink" data-testid="perto-de-avise-me-texto">
              Avise-me quando surgir um imóvel {perto}.
            </p>
            <Link href={pedido} className={buttonClasses({ className: "mt-3" })} data-testid="perto-de-avise-me">
              <Megaphone className="h-4 w-4" aria-hidden /> Avise-me
            </Link>
          </div>
        )}
        {polo && (
          <p className="mt-6 text-sm" data-testid="perto-de-polo">
            <Link href={`/cidades/${polo.cidade}/${polo.slug}`} className="font-semibold text-forest underline">
              Guia da região: {polo.nome.charAt(0).toLowerCase() + polo.nome.slice(1)}
            </Link>
          </p>
        )}
      </section>
    </>
  );
}
