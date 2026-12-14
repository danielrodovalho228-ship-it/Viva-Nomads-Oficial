import { ButtonLink } from "@/components/ui/button";
import { IlustracaoViva } from "@/components/ilustracoes/ilustracao-viva";
import { INICIO_VAZIO_MORADOR } from "@/lib/painel/inicio-morador-vazio";

/**
 * E1486 peça 5: o primeiro Início do morador, ainda vazio (mockup 4A/4B) — a frase de abertura, o cartão centrado com a
 * cena, o texto e os dois caminhos. Procurar imóveis é o principal; o pedido de moradia fica sempre à vista (E1391).
 */
export function InicioVazioMorador() {
  return (
    <div data-testid="inicio-morador-vazio">
      <p className="mb-4 text-base text-muted">{INICIO_VAZIO_MORADOR.lead}</p>
      <section className="mx-auto flex max-w-xl flex-col items-center rounded-lg border border-line bg-white p-6 text-center sm:p-8">
        <IlustracaoViva nome="busca" className="h-28 w-auto" />
        <h2 className="mt-4 font-title text-lg font-semibold text-ink">{INICIO_VAZIO_MORADOR.titulo}</h2>
        <p className="mt-2 text-sm text-muted">{INICIO_VAZIO_MORADOR.texto}</p>
        <div className="mt-4 flex w-full flex-col gap-3 sm:w-auto sm:flex-row" data-testid="inicio-porta">
          <ButtonLink href={INICIO_VAZIO_MORADOR.buscar.href}>{INICIO_VAZIO_MORADOR.buscar.rotulo}</ButtonLink>
          <ButtonLink href={INICIO_VAZIO_MORADOR.pedido.href} variant="outline" data-testid="inicio-morador-pedido">
            {INICIO_VAZIO_MORADOR.pedido.rotulo}
          </ButtonLink>
        </div>
      </section>
    </div>
  );
}
