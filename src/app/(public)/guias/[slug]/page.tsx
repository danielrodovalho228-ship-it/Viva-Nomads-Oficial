import type { Metadata } from "next";
import Link from "next/link";
import { TextoComRemissoes } from "@/components/ajuda/texto-com-remissoes";
import { PorModo } from "@/components/app/por-modo";
import { textoParaOApp } from "@/lib/planos/app-sem-planos";
import { notFound } from "next/navigation";
import { JsonLd } from "@/components/seo/json-ld";
import { trilha } from "@/lib/seo/estruturados";
import { GUIAS, artigoGuia, guiaPorSlug } from "@/lib/guias/guias";
import { SITE_URL } from "@/lib/site";

export const dynamicParams = false;

export function generateStaticParams() {
  return GUIAS.map((g) => ({ slug: g.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const g = guiaPorSlug((await params).slug);
  if (!g) return {};
  return { title: g.titulo, description: g.descricao, alternates: { canonical: `/guias/${g.slug}` } };
}

export default async function GuiaPage({ params }: { params: Promise<{ slug: string }> }) {
  const g = guiaPorSlug((await params).slug);
  if (!g) notFound();
  const outros = GUIAS.filter((x) => x.slug !== g.slug).slice(0, 3);
  return (
    <article className="mx-auto max-w-3xl px-4 py-12 sm:py-12">
      <JsonLd dados={artigoGuia(SITE_URL, g)} />
      <JsonLd dados={trilha(SITE_URL, [{ nome: "Guias", caminho: "/guias" }, { nome: g.titulo, caminho: `/guias/${g.slug}` }])} />
      <p className="text-sm">
        <Link href="/guias" className="font-semibold text-forest underline">← Guias</Link>
      </p>
      <h1 className="mt-3 font-title text-[28px] font-semibold text-ink">{g.titulo}</h1>
      <p className="mt-2 text-muted">{g.descricao}</p>
      {g.secoes.map((s) => (
        <section key={s.titulo} className="mt-8">
          <h2 className="font-title text-xl font-semibold text-ink">{s.titulo}</h2>
          {s.paragrafos.map((p) => (
            <p key={p} className="mt-2 leading-relaxed text-ink/90">
              {/* ORDEM-DUET-1966: no app, sem a linha das carteiras (o mesmo filtro de todas as superfícies do app). */}
              <PorModo site={<TextoComRemissoes texto={p} />} app={<TextoComRemissoes texto={textoParaOApp(p)} />} />
            </p>
          ))}
          {/* E921: todo atalho visível do guia é link (nunca texto com cara de atalho). */}
          {s.atalhos?.length ? (
            <ul className="mt-3 flex flex-wrap gap-2" data-testid="guia-atalhos">
              {s.atalhos?.map((a) => (
                <li key={a.href}>
                  <Link href={a.href} className="alvo-toque inline-flex min-h-11 items-center rounded-full border border-line bg-white px-4 text-sm font-medium text-forest hover:border-forest" data-testid="guia-atalho">
                    {a.rotulo}
                  </Link>
                </li>
              ))}
            </ul>
          ) : null}
        </section>
      ))}
      <div className="mt-12 flex flex-col gap-1 rounded-xl border border-line bg-white px-4 py-2 sm:flex-row sm:gap-6">
        {/* Varredura 02/11: no celular os dois links tinham 24 px e ficavam a 12 px um do outro — agora 44 px cada. */}
        <Link href="/buscar" className="inline-flex min-h-11 items-center font-semibold text-forest underline" data-testid="guia-cta-buscar">Buscar imóveis mobiliados</Link>
        <Link href="/para-proprietarios" className="inline-flex min-h-11 items-center font-semibold text-forest underline" data-testid="guia-cta-anunciar">Anunciar o meu imóvel</Link>
      </div>
      <h2 className="mt-12 font-title text-lg font-semibold text-ink">Outros guias</h2>
      <ul className="mt-2 list-disc pl-4">
        {outros.map((o) => (
          <li key={o.slug}>
            <Link href={`/guias/${o.slug}`} className="text-forest underline">{o.titulo}</Link>
          </li>
        ))}
      </ul>
    </article>
  );
}
