import type { Metadata } from "next";
import Link from "@/components/ui/link";
import { redirect } from "next/navigation";
import { BookOpenText, FileText, MessageSquareText, ShieldCheck, Users } from "lucide-react";
import { IlustracaoViva } from "@/components/ilustracoes/ilustracao-viva";
import { BannerTopo } from "@/components/institucional/banner-topo";
import { ButtonLink } from "@/components/ui/button";
import { TEXTO_ASSISTENTE_AJUDA } from "@/config/atendimento";
import { HREF_FALE_COM_A_VIVA, destinoDoAtendimento } from "@/lib/ajuda/rotas";
import { TEMAS_AJUDA, hrefDoTema, temaAjuda } from "@/lib/ajuda/temas";
import { CONTATO_EMAIL } from "@/lib/site";
import { RedesOficiais } from "@/components/layout/redes-oficiais";
import { BuscaPropria } from "@/lib/busca-propria";

export const metadata: Metadata = {
  title: "Central de Ajuda",
  description: "Temas de ajuda, o atendimento da Viva e os documentos da plataforma — Viva Nomads.",
  alternates: { canonical: "/ajuda" },
};

/** Os documentos, cada um com a sua página (E84). */
const DOCUMENTOS = [
  { href: "/termos", rotulo: "Termos de uso", descricao: "As regras da plataforma", Icone: FileText },
  { href: "/privacidade", rotulo: "Política de privacidade", descricao: "Seus dados, suas regras", Icone: ShieldCheck },
] as const;

/** E1427 atualizado (Gerente, 12/12/2026): "Quem somos" vive dentro da Ajuda e leva a /sobre, a página que já existe. */
const QUEM_SOMOS = { href: "/sobre", rotulo: "Quem somos", descricao: "Quem é a Viva Nomads e onde estamos", Icone: Users } as const;

/**
 * E84 — Central de ajuda (mockups ajuda-central-desktop/mobile): página inteira com a foto no topo, o cartão "Fale com a
 * Viva" (a promessa de atendimento aparece AQUI, uma vez), os quatro cartões de tema (cada um com o seu desenho — E1370 — e com a SUA
 * página, /ajuda/<tema>, onde ficam as perguntas — o hub não lista perguntas, QA de 29/10) e os documentos. O atendimento (chat, chamado, meus chamados) tem a sua página: /ajuda/fale-com-a-viva; os links antigos
 * com ?novo=1, ?chamado=… etc. continuam valendo e seguem para lá.
 */
export default async function AjudaPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const destino = destinoDoAtendimento(sp);
  if (destino) redirect(destino);
  // Link antigo (/ajuda?tema=x) segue para a página própria do tema.
  const tema = temaAjuda(typeof sp.tema === "string" ? sp.tema : null);
  if (tema) redirect(hrefDoTema(tema.id));

  return (
    <div data-testid="ajuda-hub">
      {/* E1489-1 (decisão do Gerente, 14/12): a Central de ajuda declara busca própria — a faixa do topo fica sem a sua. */}
      <BuscaPropria />
      <BannerTopo
        foto="/images/unicas/cf-conversa-registrada.webp"
        alt="Pessoa conversando pelo celular na mesa da cozinha"
        titulo="Central de ajuda"
        subtitulo={<p>Respostas curtas para as dúvidas mais comuns.</p>}
        posicaoFoto="50% 40%"
        coluna="max-w-5xl"
      />

      <div className="container-page relative z-10 -mt-12 pb-16">
        <div className="mx-auto grid max-w-5xl gap-12">
          <section className="flex flex-col gap-4 rounded-xl border border-line bg-white p-4 sm:flex-row sm:items-center sm:p-6" data-testid="ajuda-cartao-fale">
            {/* E1370: o desenho da conversa (família das ilustrações da Viva) no lugar do ícone de linha. */}
            <IlustracaoViva nome="conversa" className="h-18 w-24 shrink-0" />
            <div className="min-w-0 flex-1">
              <h2 className="font-title text-xl font-semibold text-ink">Fale com a Viva</h2>
              <p className="mt-1 text-sm text-muted" data-testid="ajuda-promessa">
                {/* E1385: sem o "24 h" de atendimento; o prazo de uma pessoa aparece no chamado (esperaResposta). */}
                {TEXTO_ASSISTENTE_AJUDA}
              </p>
            </div>
            <ButtonLink href={HREF_FALE_COM_A_VIVA} data-testid="ajuda-ir-fale">
              <MessageSquareText className="h-4 w-4" aria-hidden /> Falar com a Viva
            </ButtonLink>
          </section>

          <section aria-labelledby="ajuda-temas-titulo">
            <h2 id="ajuda-temas-titulo" className="font-title text-xl font-semibold text-forest">
              Temas
            </h2>
            {/* E1370 (mockup amostras-ilustracoes-viva.html, amostra 1): cartões ao centro, o desenho do tema em cima e o
                nome por baixo; dois por linha no celular, quatro no computador. O resumo fica (é o que o tema cobre). */}
            <ul className="mt-4 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
              {TEMAS_AJUDA.map((t) => (
                <li key={t.id}>
                  <Link
                    href={hrefDoTema(t.id)}
                    data-testid={`ajuda-tema-${t.id}`}
                    className="flex h-full flex-col items-center gap-2 rounded-xl border border-line bg-white p-3 text-center transition-colors hover:border-forest sm:p-4"
                  >
                    <IlustracaoViva nome={t.ilustracao} className="h-18 w-24" />
                    <span className="min-w-0">
                      <span className="block font-title text-base font-semibold text-ink">{t.titulo}</span>
                      <span className="mt-1 block text-sm text-muted">{t.resumo}</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>

          <section aria-labelledby="ajuda-docs-titulo">
            <h2 id="ajuda-docs-titulo" className="font-title text-xl font-semibold text-forest">
              Documentos
            </h2>
            <ul className="mt-4 grid gap-4 md:grid-cols-2">
              {DOCUMENTOS.map(({ href, rotulo, descricao, Icone }) => (
                <li key={href}>
                  <Link href={href} className="flex h-full min-h-16 items-center gap-4 rounded-xl border border-line bg-white p-4 text-ink hover:border-forest" data-testid={`ajuda-doc-${href.slice(1)}`}>
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-sage-100 text-forest" aria-hidden>
                      <Icone className="h-6 w-6" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block font-semibold">{rotulo}</span>
                      <span className="block text-sm text-muted">{descricao}</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>

          <section aria-labelledby="ajuda-quem-somos-titulo">
            <h2 id="ajuda-quem-somos-titulo" className="font-title text-xl font-semibold text-forest">
              Sobre a Viva
            </h2>
            <ul className="mt-4 grid gap-4 md:grid-cols-2">
              <li>
                <Link href={QUEM_SOMOS.href} className="flex h-full min-h-16 items-center gap-4 rounded-xl border border-line bg-white p-4 text-ink hover:border-forest" data-testid="ajuda-quem-somos">
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-sage-100 text-forest" aria-hidden>
                    <QUEM_SOMOS.Icone className="h-6 w-6" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold">{QUEM_SOMOS.rotulo}</span>
                    <span className="block text-sm text-muted">{QUEM_SOMOS.descricao}</span>
                  </span>
                </Link>
              </li>
            </ul>
          </section>

          <footer className="grid gap-2 text-center text-sm text-muted">
            <p>
              <BookOpenText className="mr-1 inline h-4 w-4 text-forest" aria-hidden />
              Prefere ler com calma? Veja os{" "}
              <Link href="/guias" className="font-semibold text-forest underline">
                Guias da Viva
              </Link>
              .
            </p>
            <p>
              Ainda precisa de ajuda? Escreva para{" "}
              <a href={`mailto:${CONTATO_EMAIL}`} className="font-semibold text-forest underline">
                {CONTATO_EMAIL}
              </a>
              .
            </p>
            {/* Redes oficiais (src/config/redes.ts — Prompt 35A, item 4). */}
            <div className="flex flex-wrap items-center justify-center gap-x-2">
              <span>Siga a Viva Nomads:</span>
              <RedesOficiais comTexto linkClassName="font-semibold text-forest underline" />
            </div>
          </footer>
        </div>
      </div>
    </div>
  );
}
