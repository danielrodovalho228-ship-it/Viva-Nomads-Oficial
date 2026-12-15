import { headers } from "next/headers";
import { cn } from "@/lib/utils";
import { CartaoDoFim, COR_DO_FIM, LETRA_DO_FIM, LinhaDoFim, TelaDoFim } from "@/components/menu-unico/tela-do-fim";
import { EscolhaDoIdioma, FormConfiguracoes } from "@/components/menu-unico/form-configuracoes";
import { IDIOMAS, ROTULO_EM_BREVE } from "@/config/idiomas";
import { versaoMostrada } from "@/lib/menu-unico/versao";
import { getIdiomaApp } from "@/lib/data/configuracoes-actions";
import { TITULO_CONFIGURACOES } from "@/lib/menu-unico/configuracoes";
import { APAGAR_CONTA, LINHAS_CONFIGURACOES } from "@/lib/menu-unico/telas-do-fim";

export const metadata = { title: TITULO_CONFIGURACOES, robots: { index: false } };

/**
 * E1427 produção — tela 17 do mapa do menu (mockup menu-destinos-celular.html): a conta e o aplicativo, num lugar só.
 * Cada linha leva a uma página que já existe. O idioma abre por dentro com a escolha (o guardado marcado, o inglês "em
 * breve"); a acessibilidade (texto maior e contraste) ainda não existe e diz "em breve" (decisão do Gerente, fatia B).
 * Fatia B, d17: "Guardar" activo e ligado à gravação real (o idioma, na conta). MU-3: a versão é a do app que abre a
 * página (o User-Agent dele) ou, no navegador, a do site.
 */
export default async function TelaConfiguracoes() {
  const versao = versaoMostrada((await headers()).get("user-agent"));
  const idioma = await getIdiomaApp();
  const nomeDoIdioma = IDIOMAS.find((i) => i.codigo === idioma)?.nome;
  return (
    <TelaDoFim titulo={TITULO_CONFIGURACOES} testId="tela-configuracoes">
      <FormConfiguracoes>
        <CartaoDoFim>
          {LINHAS_CONFIGURACOES.map((l) =>
            l.id === "idioma" ? (
              <details key={l.id} className="group border-b border-divisor" data-testid="config-idioma">
                <summary className="flex min-h-12 cursor-pointer list-none items-center gap-3 py-3">
                  <span className="min-w-0 flex-1">
                    <span className={cn("block font-semibold", COR_DO_FIM.tinta, LETRA_DO_FIM.rotulo)}>{l.rotulo}</span>
                    <span className={cn("block", COR_DO_FIM.apoio, LETRA_DO_FIM.apoio)}>{l.apoio}</span>
                  </span>
                  <span className={cn("shrink-0", COR_DO_FIM.tinta, LETRA_DO_FIM.valor)}>{nomeDoIdioma} ›</span>
                </summary>
                <EscolhaDoIdioma idioma={idioma} />
              </details>
            ) : l.href ? (
              <LinhaDoFim key={l.id} href={l.href} rotulo={l.rotulo} apoio={l.apoio} testId={`config-${l.id}`} />
            ) : (
              <div key={l.id} className="flex min-h-12 items-center gap-3 border-b border-divisor py-3 last:border-b-0" data-testid={`config-${l.id}`}>
                <span className="min-w-0 flex-1">
                  <span className={cn("block font-semibold", COR_DO_FIM.tinta, LETRA_DO_FIM.rotulo)}>{l.rotulo}</span>
                  <span className={cn("block", COR_DO_FIM.apoio, LETRA_DO_FIM.apoio)}>{l.apoio}</span>
                </span>
                <span className={cn("shrink-0", COR_DO_FIM.apoio, LETRA_DO_FIM.texto)}>{ROTULO_EM_BREVE}</span>
              </div>
            ),
          )}
        </CartaoDoFim>
        <CartaoDoFim>
          <LinhaDoFim href={APAGAR_CONTA.href} rotulo={APAGAR_CONTA.rotulo} apoio={APAGAR_CONTA.apoio} valor={APAGAR_CONTA.valor} perigo testId="config-apagar" />
        </CartaoDoFim>
        <CartaoDoFim className="text-center">
          <p className={cn(COR_DO_FIM.apoio, LETRA_DO_FIM.texto)} data-testid="config-versao">Versão {versao}</p>
        </CartaoDoFim>
      </FormConfiguracoes>
    </TelaDoFim>
  );
}
