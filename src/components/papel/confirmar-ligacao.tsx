"use client";

import { Button } from "@/components/ui/button";
import { TEXTO_A_AGUARDAR, textosDaConfirmacao, type ModoDaLigacao } from "@/lib/papel/confirmar-ligacao";

/**
 * §44 regra 2: a tela de confirmação da ligação que nomeia o outro modo. Aparece no lugar da página; a troca só acontece
 * com o toque em "Mudar para …" (gravada como qualquer troca do seletor). "Ficar como …" volta ao Início do modo em uso.
 */
export function ConfirmarLigacao({ alvo, atual, aoMudar, aoFicar }: { alvo: ModoDaLigacao; atual: ModoDaLigacao; aoMudar: () => void; aoFicar: () => void }) {
  const t = textosDaConfirmacao(alvo, atual);
  return (
    <section className="mx-auto my-8 max-w-lg rounded-xl border border-line bg-white p-6" data-testid="confirmar-ligacao" data-alvo={alvo} aria-labelledby="confirmar-ligacao-titulo">
      <h1 id="confirmar-ligacao-titulo" className="font-title text-xl font-semibold text-ink" data-titulo-pagina>
        {t.titulo}
      </h1>
      <p className="mt-3 text-sm text-muted">{t.texto}</p>
      <div className="mt-6 flex flex-col gap-3 sm:flex-row">
        <Button onClick={aoMudar} data-testid="confirmar-ligacao-mudar">
          {t.mudar}
        </Button>
        <Button variant="secondary" onClick={aoFicar} data-testid="confirmar-ligacao-ficar">
          {t.ficar}
        </Button>
      </div>
    </section>
  );
}

/**
 * §67: a ligação pede o modo de dono e a casca ainda não leu se a conta anunciou (contadores atrasados). No lugar da
 * página, um aviso de carga — sem trocar o modo nem gravar nada; quando a leitura chega, vira a confirmação ou a página.
 */
export function AguardarLigacao() {
  return (
    <section className="mx-auto my-8 max-w-lg rounded-xl border border-line bg-white p-6" data-testid="aguardar-ligacao" aria-busy="true" role="status">
      <p className="text-sm text-muted">{TEXTO_A_AGUARDAR}</p>
    </section>
  );
}
