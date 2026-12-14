import { Button } from "@/components/ui/button";
import { SeletorIdioma } from "@/components/layout/seletor-idioma";
import { CartaoDoFim, LinhaDoFim, TelaDoFim } from "@/components/menu-unico/tela-do-fim";
import { IDIOMA_PADRAO, ROTULO_EM_BREVE } from "@/config/idiomas";
import { VERSAO_DA_VIVA } from "@/lib/menu-unico/menu-unico";
import { APAGAR_CONTA, LINHAS_CONFIGURACOES } from "@/lib/menu-unico/telas-do-fim";

export const metadata = { title: "Configurações", robots: { index: false } };

/**
 * E1427 produção — tela 17 do mapa do menu (mockup menu-destinos-celular.html): a conta e o aplicativo, num lugar só.
 * Cada linha leva a uma página que já existe. O idioma abre por dentro com o seletor que já existe (o português marcado,
 * o inglês "em breve"); a acessibilidade (texto maior e contraste) ainda não existe e diz "em breve". "Guardar" fica
 * desligado enquanto não houver o que guardar.
 */
export default function TelaConfiguracoes() {
  return (
    <TelaDoFim titulo="Configurações" testId="tela-configuracoes">
      <CartaoDoFim>
        {LINHAS_CONFIGURACOES.map((l) =>
          l.id === "idioma" ? (
            <details key={l.id} className="group border-b border-divisor" data-testid="config-idioma">
              <summary className="flex min-h-12 cursor-pointer list-none items-center gap-3 py-3">
                <span className="min-w-0 flex-1">
                  <span className="block text-base font-semibold text-ink">{l.rotulo}</span>
                  <span className="block text-sm text-muted">{l.apoio}</span>
                </span>
                <span className="shrink-0 text-sm font-semibold text-ink">{IDIOMA_PADRAO.nome} ›</span>
              </summary>
              <SeletorIdioma celular className="pb-3" />
            </details>
          ) : l.href ? (
            <LinhaDoFim key={l.id} href={l.href} rotulo={l.rotulo} apoio={l.apoio} testId={`config-${l.id}`} />
          ) : (
            <div key={l.id} className="flex min-h-12 items-center gap-3 border-b border-divisor py-3 last:border-b-0" data-testid={`config-${l.id}`}>
              <span className="min-w-0 flex-1">
                <span className="block text-base font-semibold text-ink">{l.rotulo}</span>
                <span className="block text-sm text-muted">{l.apoio}</span>
              </span>
              <span className="shrink-0 text-sm text-muted">{ROTULO_EM_BREVE}</span>
            </div>
          ),
        )}
      </CartaoDoFim>
      <CartaoDoFim>
        <LinhaDoFim href={APAGAR_CONTA.href} rotulo={APAGAR_CONTA.rotulo} apoio={APAGAR_CONTA.apoio} valor={APAGAR_CONTA.valor} perigo testId="config-apagar" />
      </CartaoDoFim>
      <CartaoDoFim className="text-center">
        <p className="text-sm text-muted" data-testid="config-versao">Versão {VERSAO_DA_VIVA}</p>
      </CartaoDoFim>
      <Button type="button" disabled className="mt-3 w-full" data-testid="config-guardar">
        Guardar
      </Button>
    </TelaDoFim>
  );
}
