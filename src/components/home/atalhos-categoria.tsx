import Image from "next/image";
import Link from "@/components/ui/link";
import { BedDouble, CarFront, Laptop, MapPin, PawPrint, Wallet, type LucideIcon } from "lucide-react";
import { ATALHOS_CATEGORIA } from "@/config/atalhos-home";
import { atalhosComContagem } from "@/lib/busca/atalhos-contagem";
import { comTotalMes } from "@/lib/precos";
import { isExemplo } from "@/lib/demo-listing";
import type { Property } from "@/lib/types";
import { BRAND_BLUR } from "@/lib/media";
import { TEXTO_ATALHOS_SO_EXEMPLOS } from "@/lib/busca/exemplos-e-pedido";
import { NO_CELULAR } from "@/lib/fotos/sizes-no-celular";

const ICONES: Record<string, LucideIcon> = { Wallet, PawPrint, Laptop, BedDouble, MapPin, CarFront };

/**
 * Atalhos por categoria da home (ordens bab1b2aa e a875278a) — lista em config/atalhos-home.ts.
 * Mostra a contagem real de imóveis de cada atalho e esconde o que der 0.
 * Cartão com foto (ordens 0f93aa8c e 5ade9aaa): proporção fixa 4:3, ícone da categoria
 * sobre a foto, título com no máximo 2 linhas e contagem — todos com a mesma altura.
 */
export function AtalhosCategoria({ imoveis, haReal }: { imoveis: Property[]; haReal: boolean }) {
  // Conta pelo TOTAL do mês (o do cartão), como a /buscar filtra.
  // Mesma regra da /buscar, inclusive "com imóvel real, os exemplos saem" (t162).
  const atalhos = atalhosComContagem(ATALHOS_CATEGORIA, imoveis.map((p) => comTotalMes(p)), (p) => isExemplo(p.id));
  if (atalhos.length === 0) return null;
  return (
    <section className="bg-surface py-12 sm:py-12" aria-labelledby="atalhos-titulo" aria-describedby={haReal ? undefined : "atalhos-aviso-exemplo"}>
      <div className="container-page">
        {/* Conformidade (30/10): título e grade na coluna da página, como as outras seções da home (com poucos atalhos,
            a grade estreita e centrada deixava os cartões à esquerda sob um título centralizado). */}
        <h2 id="atalhos-titulo" className="text-balance font-title font-semibold text-ink display-lg">
          Encontre o imóvel do seu jeito
        </h2>
        {/* E1294: sem nenhum imóvel real publicado, as contagens abaixo são dos anúncios de exemplo — a home diz isso. */}
        {!haReal && (
          <p id="atalhos-aviso-exemplo" className="mt-2 text-sm text-apoio" data-testid="atalhos-aviso-exemplo">
            {TEXTO_ATALHOS_SO_EXEMPLOS}
          </p>
        )}
        <ul className="mt-6 grid auto-rows-fr grid-cols-2 gap-x-4 gap-y-6 sm:mt-12 sm:gap-x-6 lg:grid-cols-6" data-testid="atalhos-categoria">
          {atalhos.map((a) => {
            const Icone = ICONES[a.icone] ?? MapPin;
            return (
              <li key={a.href}>
                <Link
                  href={a.href}
                  data-testid="atalho-cartao"
                  className="group flex h-full flex-col gap-2 rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-forest focus-visible:ring-offset-2"
                >
                  {/* Sem caixa: foto 4:3 com raio de 12 px e o texto solto (mesmo padrão do cartão de anúncio). */}
                  <span className="relative block aspect-[4/3] overflow-hidden rounded-xl bg-surface-2">
                    <Image
                      src={a.foto}
                      alt={a.alt}
                      fill
                      sizes={`(min-width: 1024px) 200px, (min-width: 640px) 50vw, ${NO_CELULAR.atalhoDaHome}`}
                      placeholder="blur"
                      blurDataURL={BRAND_BLUR}
                      className="object-cover"
                    />
                    <span className="absolute left-2 top-2 grid h-8 w-8 place-items-center rounded-full bg-white text-ink">
                      <Icone aria-hidden className="h-4 w-4" />
                    </span>
                  </span>
                  <span className="flex flex-1 flex-col gap-1">
                    <span className="line-clamp-2 font-title text-[15px] font-semibold leading-snug text-ink sm:text-base">{a.rotulo}</span>
                    <span className="mt-auto text-xs tabular-nums text-apoio" data-testid="atalho-total">
                      {a.total} {a.total === 1 ? "imóvel" : "imóveis"}
                    </span>
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
