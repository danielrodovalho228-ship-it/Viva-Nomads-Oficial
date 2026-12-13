import Link from "next/link";
import { Panel } from "@/components/dashboard/primitives";
import { HREF_FALE_COM_A_VIVA } from "@/lib/ajuda/rotas";
import { PERDI_CELULAR, RECUPERAR_ACESSO, TITULO_PORTAS_DIFICEIS } from "@/lib/seguranca/portas-dificeis";

/**
 * Segurança F3b — Conta › Segurança: "Se algo der errado", com Perdi o celular e Recuperar o acesso pela identidade.
 * Os mesmos passos da Central de ajuda (fonte única). Só texto e caminhos que já existem.
 */
export function PortasDificeis() {
  return (
    <Panel id="se-algo-der-errado" title={TITULO_PORTAS_DIFICEIS}>
      <div className="space-y-6">
        {[PERDI_CELULAR, RECUPERAR_ACESSO].map((porta) => (
          <section key={porta.id} data-testid={`porta-${porta.id}`}>
            <h3 className="font-semibold text-ink">{porta.pergunta}</h3>
            <ol className="mt-2 list-decimal space-y-1 pl-4 text-sm text-muted">
              {porta.passos.map((passo) => (
                <li key={passo}>{passo}</li>
              ))}
            </ol>
          </section>
        ))}
        <Link href={`${HREF_FALE_COM_A_VIVA}?novo=1`} className="inline-flex min-h-11 items-center text-sm font-semibold text-forest underline" data-testid="porta-fale">
          Fale com a Viva
        </Link>
      </div>
    </Panel>
  );
}
