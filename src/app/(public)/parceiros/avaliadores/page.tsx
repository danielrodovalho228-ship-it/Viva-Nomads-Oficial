import type { Metadata } from "next";
import { JsonLd } from "@/components/seo/json-ld";
import { trilha } from "@/lib/seo/estruturados";
import { SITE_URL } from "@/lib/site";
import Link from "next/link";
import { ArrowRight, Check } from "lucide-react";
import { ButtonLink } from "@/components/ui/button";
import { BrandImage } from "@/components/brand-image";
import { PAGAMENTO_PARCEIROS_ATIVO } from "@/lib/flags";
import { textoTaxaServicoParceiros } from "@/config/taxa-servico-parceiros";
import { ROTA_RECRUTAMENTO } from "@/lib/vistoria/entrada";
import { FRASE_DONO_PAGA_AVALIACAO } from "@/lib/vistoria/regras";
import { createAdminClient } from "@/lib/supabase/admin";
import { tabelaPublicaDePrecos } from "@/lib/vistoria/servidor";
import { perfilDeExemplo, quadrosPublicosDePreco, reaisCurtos, tituloValoresDeReferencia } from "@/lib/vistoria/vitrine-avaliadores";
import { fontesDaVitrine } from "@/lib/vistoria/vitrine-servidor";
import { grafiaConhecida } from "@/lib/cidades";
import { O_QUE_O_LAUDO_TRAZ, PASSOS_AVALIACAO_TESTE, TITULO_AVALIACAO_TESTE, TITULO_LAUDO } from "@/lib/vistoria/avaliacao-de-teste";

/*
  Correção 62-B3, item 1: a página de recrutamento do avaliador credenciado. Pública, indexável e no sitemap; funciona
  com VISTORIA_ATIVA desligada (o recrutamento monta a rede antes do lançamento). Sem número de ganho. "Pedir
  credenciamento" leva ao pedido único (com a entrada por código, que volta aqui).
  E1291 (ESPEC-E1291 v5): o desenho dos mockups finais — topo claro, "Como funciona" em 4 cartões com foto, os valores de
  referência da tabela de preço (decisão de 02/12: os valores da cidade entram como REFERÊNCIA, lidos da tabela no
  servidor, nunca escritos no código), requisitos e "Como é pago" com os textos de hoje, e a faixa final verde.
  A cidade de cada quadro decide-se pela PERTENÇA ao mapa de nomes (grafiaConhecida): fora do mapa, sem quadro e com uma
  linha de diagnóstico no registo do servidor.
*/

export const metadata: Metadata = {
  alternates: { canonical: ROTA_RECRUTAMENTO },
  title: "Seja avaliador credenciado da Viva Nomads",
  description: "Avaliador de imóveis: peça o credenciamento na Viva Nomads. Avaliação independente, escolhida pelo proprietário, pelo checklist da Viva.",
};

// E1291 (Y2): lê a tabela de preço a cada pedido, como /avaliadores/[numero]; gerada no build, mostraria os preços desse momento.
export const dynamic = "force-dynamic";

const PEDIR = "/dashboard/parceiro/avaliacao";

const REQUISITOS = [
  "Identidade verificada na Viva.",
  "CNPJ válido (a Viva só trabalha com parceiros que têm CNPJ; CPF não é aceito).",
  "Experiência comprovada em avaliação de imóveis (portfólio, referência ou link).",
  "Aceite do código de conduta da avaliação.",
  "Uma avaliação de teste, num imóvel de teste, revisada pela Viva antes da primeira avaliação real.",
] as const;

// As fotos são as dos passos de /parceiros (acervo), uma por cartão e sem repetir, com o alt de lá.
const COMO = [
  { t: "Independente", d: "O avaliador credenciado não trabalha para o dono nem para o morador. Confere o imóvel pelo checklist da Viva e emite o laudo.", foto: "/images/unicas/parceiros-passo-confere.webp", alt: "Conferência de documentos no computador" },
  { t: "Escolhido pelo proprietário", d: "A Viva sugere os avaliadores da cidade e o proprietário escolhe. Você define o seu próprio valor e prazo. Quem tem relação com o dono ou o imóvel fica de fora.", foto: "/images/unicas/parceiros-passo-pedidos.webp", alt: "Conversa pelo celular" },
  { t: "Laudo assinado por você", d: "Depois da visita, você emite e assina o laudo pelo modelo da Viva, que guarda o registro (número e hash). O prazo é o que você propôs.", foto: "/images/unicas/parceiros-passo-avaliado.webp", alt: "Quarto arrumado e limpo depois do serviço" },
  { t: "Critérios públicos de qualidade", d: "Sem suspensão automática e sem descredenciamento por decisão da Viva: só critérios públicos e iguais para todos abrem uma revisão, com direito de resposta.", foto: "/images/unicas/parceiros-passo-cadastro.webp", alt: "Pessoa preenchendo o cadastro no notebook" },
] as const;

/** E1291 (Z4): a linha de diagnóstico de uma cidade da tabela sem grafia no mapa de nomes — no registo, nunca no ecrã. */
function avisarCidadeSemGrafia(cidadeGravada: string) {
  console.warn(`[E1291] cidade da tabela de preços sem grafia no mapa de nomes (src/lib/cidades.ts): "${cidadeGravada}" — o quadro não aparece`);
}

export default async function AvaliadoresRecrutamentoPage() {
  const admin = createAdminClient();
  const quadros = admin ? quadrosPublicosDePreco(await tabelaPublicaDePrecos(admin), new Date(), grafiaConhecida, avisarCidadeSemGrafia) : [];
  const comPrecos = quadros.length > 0;
  // A6: um perfil publicado, pela regra de visibilidade da vitrine. Leitura que falha: sem ligação (nunca um número à mão).
  const exemplo = admin ? await fontesDaVitrine(admin).then(perfilDeExemplo).catch(() => null) : null;
  return (
    <div data-testid="recrutamento-avaliador">
      <JsonLd dados={trilha(SITE_URL, [{ nome: "Parceiros", caminho: "/parceiros" }, { nome: "Avaliadores credenciados", caminho: ROTA_RECRUTAMENTO }])} />

      {/* E1291 (R1, a E52 reescrita): topo claro — texto à esquerda e foto à direita; no celular, h1, frase, foto e botão. */}
      <section data-testid="topo-avaliadores" className="container-page section-y">
        <div className="grid items-center gap-6 lg:grid-cols-2 lg:gap-12">
          <div className="lg:col-start-1 lg:row-start-1">
            <h1 className="font-title text-[28px] font-semibold leading-tight text-ink">Seja avaliador credenciado</h1>
            <p className="mt-4 text-lg leading-relaxed text-ink/80">
              A Viva Nomads está montando a rede de avaliadores credenciados que fazem a avaliação do imóvel antes do anúncio ganhar o
              selo &ldquo;vistoriado&rdquo;. Se você avalia imóveis, peça o credenciamento.
            </p>
          </div>
          <BrandImage src="/images/unicas/qualificar-hero.webp" alt="Sala e cozinha integradas de um imóvel mobiliado" priority sizes="(max-width: 1024px) 100vw, 50vw" className="aspect-[4/3] w-full rounded-xl lg:col-start-2 lg:row-span-2 lg:row-start-1" />
          <div className="lg:col-start-1 lg:row-start-2 lg:self-start">
            <ButtonLink href={PEDIR} variant="primary" size="lg" className="w-full sm:w-auto" data-testid="pedir-credenciamento">
              Pedir credenciamento <ArrowRight className="h-4 w-4" />
            </ButtonLink>
          </div>
        </div>
      </section>

      <section aria-labelledby="h-como-avaliador" className="bg-surface-2 section-y">
        <div className="container-page">
          <h2 id="h-como-avaliador" className="text-center font-title text-2xl font-semibold text-ink">Como funciona</h2>
          <ol className="mt-8 grid grid-cols-2 gap-3 sm:gap-6 lg:grid-cols-4" data-testid="recrutamento-como">
            {COMO.map((c) => (
              <li key={c.t} className="overflow-hidden rounded-xl border border-line bg-white">
                <BrandImage src={c.foto} alt={c.alt} rounded="rounded-none" sizes="(max-width: 1024px) 50vw, 25vw" className="aspect-[16/10] w-full" />
                <div className="p-3 sm:p-4">
                  <h3 className="font-title text-base font-semibold text-ink">{c.t}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-muted">{c.d}</p>
                </div>
              </li>
            ))}
          </ol>
          {/* A6 (PROPOSTA DE TEXTO): como fica o perfil público de um avaliador da rede. Link de texto — o único botão cheio é o do topo. */}
          {exemplo && (
            <p className="mt-6 text-center" data-testid="recrutamento-perfil-exemplo">
              <Link href={`/avaliadores/${exemplo}`} className="inline-flex min-h-11 items-center gap-2 font-semibold text-forest underline underline-offset-4">
                Veja como é o perfil público de um avaliador <ArrowRight className="h-4 w-4" aria-hidden />
              </Link>
            </p>
          )}
        </div>
      </section>

      {/* Desktop: requisitos, preços ao centro e "Como é pago"; sem preços, os dois cartões lado a lado. Celular: preços,
          requisitos e pagamento. Na fonte, os preços vêm primeiro (fora do recorte da E686, que vai do pagamento até a faixa). */}
      <section className="container-page section-y">
        <div className={`grid gap-6 ${comPrecos ? "lg:grid-cols-3" : "md:grid-cols-2"}`}>
          {comPrecos && (
            <section data-testid="recrutamento-precos" className="rounded-xl border border-line bg-white p-6 lg:order-2">
              {quadros.map((q) => (
                <div key={q.chave} data-cidade={q.chave} className="mb-6">
                  <h2 className="font-title text-lg font-semibold text-ink">{tituloValoresDeReferencia(q.cidade)}</h2>
                  <ul className="mt-3 divide-y divide-line">
                    {q.linhas.map((l) => (
                      <li key={l.porte} data-porte={l.porte} className="flex items-baseline justify-between py-2">
                        <span className="text-ink/80">{l.rotulo}</span>
                        <span className="font-semibold text-ink">{reaisCurtos(l.valor)}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
              <p className="text-sm text-ink/70">Você define o seu valor e o seu prazo.</p>
            </section>
          )}

          <section data-testid="recrutamento-requisitos" className="rounded-xl border border-line bg-white p-6 lg:order-1">
            <h2 className="font-title text-lg font-semibold text-ink">O que a Viva pede</h2>
            <ul className="mt-3 space-y-2 text-ink/80">
              {REQUISITOS.map((r) => (
                <li key={r} className="flex gap-2">
                  <Check className="mt-1 h-4 w-4 shrink-0 text-forest" aria-hidden />
                  <span>{r}</span>
                </li>
              ))}
            </ul>
          </section>

          <section data-testid="recrutamento-pagamento" className="rounded-xl border border-line bg-white p-6 lg:order-3">
            <h2 className="font-title text-lg font-semibold text-ink">Como é pago</h2>
            <p className="mt-3 text-ink/80">
              Você define o seu valor e o seu prazo em cada pedido; a tabela da Viva para a cidade e o porte do imóvel é só uma referência. {FRASE_DONO_PAGA_AVALIACAO}
            </p>
            <p className="mt-2 text-sm text-ink/70">{textoTaxaServicoParceiros(PAGAMENTO_PARCEIROS_ATIVO)}</p>
          </section>
        </div>
      </section>

      {/* A4 (PROPOSTA DE TEXTO): como é a avaliação de teste e o que o laudo traz, antes do login. Os passos seguem o
          processo do código e as linhas do laudo, o modelo real (src/lib/vistoria/avaliacao-de-teste.ts). Sem valores. */}
      <section data-testid="recrutamento-teste" className="bg-surface-2 section-y" aria-labelledby="h-avaliacao-teste">
        <div className="container-page grid gap-6 md:grid-cols-2">
          <div className="rounded-xl border border-line bg-white p-6">
            <h2 id="h-avaliacao-teste" className="font-title text-lg font-semibold text-ink">{TITULO_AVALIACAO_TESTE}</h2>
            <ol className="mt-3 space-y-3 text-ink/80">
              {PASSOS_AVALIACAO_TESTE.map((p, i) => (
                <li key={p} className="flex gap-3">
                  <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-forest text-sm font-semibold text-white" aria-hidden>
                    {i + 1}
                  </span>
                  <span>{p}</span>
                </li>
              ))}
            </ol>
          </div>
          <div className="rounded-xl border border-line bg-white p-6" data-testid="recrutamento-laudo">
            <h2 className="font-title text-lg font-semibold text-ink">{TITULO_LAUDO}</h2>
            <ul className="mt-3 space-y-2 text-ink/80">
              {O_QUE_O_LAUDO_TRAZ.map((l) => (
                <li key={l.texto} className="flex gap-2">
                  <Check className="mt-1 h-4 w-4 shrink-0 text-forest" aria-hidden />
                  <span>{l.texto}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* A faixa final verde: o mesmo pedido em fundo escuro (inverse); o único botão cheio da página é o do topo. */}
      <section data-testid="recrutamento-faixa" className="bg-forest section-y text-white">
        <div className="container-page text-center">
          <h2 className="font-title text-2xl font-semibold">Faça parte da rede de avaliadores da Viva</h2>
          <ButtonLink href={PEDIR} variant="inverse" size="lg" className="mt-6" data-testid="pedir-credenciamento-faixa">
            Pedir credenciamento <ArrowRight className="h-4 w-4" />
          </ButtonLink>
          <p className="mx-auto mt-6 max-w-2xl text-white/85">
            Um só pedido: se você ainda não é parceiro da Viva, o mesmo formulário cria a sua conta de parceiro. Se já é, você só manda os dados do
            credenciamento.
          </p>
        </div>
      </section>
    </div>
  );
}
