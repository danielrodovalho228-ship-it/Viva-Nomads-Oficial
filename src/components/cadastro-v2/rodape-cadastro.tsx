import type { ReactNode } from "react";
import Link from "@/components/ui/link";
import { ArrowLeft } from "lucide-react";
import { cn } from "@/lib/utils";
import { LARGURA_PROGRESSO, ROTULOS_RODAPE } from "@/lib/cadastro-v2/moldura";

/**
 * Cadastro v2 (E1328) — o rodapé fixo da moldura, igual no protótipo e no assistente real: a barra do passo (N de 10
 * enche N décimos), "Voltar" e "Guardado há 2 s" à esquerda e UM primário à direita ("Continuar"; no Passo 10, o
 * "Publicar anúncio"). Preso no fim da tela na largura toda; um espaçador da mesma altura no fim da página reserva o
 * lugar dele, então nunca cobre o conteúdo. No protótipo o "Voltar" é um link (`href`); no assistente real, um botão.
 */
export function RodapeCadastro(p: {
  n: number;
  total: number;
  voltar: { href: string } | { onClick: () => void } | null;
  /** "Guardado há 2 s" (ou "Salvando…"); null = nada a dizer ainda (rascunho vazio). */
  guardado: ReactNode;
  /** O salvamento falhou: o texto do rodapé fica a vermelho. */
  guardadoErro?: boolean;
  /** Ao lado do primário, no computador: porque ele está desligado (Passo 10). */
  motivo?: string | null;
  primario: ReactNode;
  /** E1436 (fatia 1): o "Salvar e sair", entre o "Voltar" e o primário (do mockup); sem ele, nada. */
  secundario?: ReactNode;
  /**
   * E1436 (fatia 1): a faixa "✓ Guardado automaticamente", logo acima do rodapé, sempre visível (do mockup). Quem chama
   * dá o conteúdo (na falha da gravação, o aviso no lugar dela).
   */
  faixa?: ReactNode;
  /**
   * Os testids do assistente real, que as specs do laboratório já conhecem (assistente-rodape, cadastro-voltar,
   * estado-salvamento). No protótipo, os do v2.
   */
  ids?: { rodape?: string; voltar?: string; guardado?: string };
  /** O estado do salvamento (idle, saving, saved, error), para as specs do laboratório. */
  estadoGuardado?: string;
}) {
  const ids = { rodape: "v2-rodape", voltar: "v2-voltar", guardado: "v2-guardado", ...p.ids };
  const classeVoltar = "inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-ink";
  const miolo = (
    <>
      <ArrowLeft className="h-4 w-4" aria-hidden /> {ROTULOS_RODAPE.voltar}
    </>
  );
  return (
    <>
      <div aria-hidden className={p.faixa ? "h-40" : "h-32"} data-testid="assistente-rodape-espaco" />
      <footer className="vn-rodape-fluxo fixed inset-x-0 z-20 border-t border-line bg-white pb-[env(safe-area-inset-bottom)] print:hidden" data-testid={ids.rodape}>
        {p.faixa}
        <div className="h-1 w-full bg-surface-3" role="progressbar" aria-label="Progresso do cadastro" aria-valuemin={0} aria-valuemax={p.total} aria-valuenow={p.n}>
          <div className={cn("h-full bg-forest", LARGURA_PROGRESSO[p.n])} />
        </div>
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-8">
          <div className="flex min-w-0 items-center gap-3">
            {p.voltar && "href" in p.voltar ? (
              <Link href={p.voltar.href} className={classeVoltar} data-testid={ids.voltar}>
                {miolo}
              </Link>
            ) : p.voltar ? (
              <button type="button" onClick={p.voltar.onClick} className={classeVoltar} data-testid={ids.voltar}>
                {miolo}
              </button>
            ) : null}
            {p.guardado && (
              <p
                // E1436 (fatia 1): com a faixa por cima, o estado da gravação já está à vista; no celular a barra fica só
                // com Voltar, Salvar e sair e Continuar (o mockup), e este texto fica para o leitor de ecrã.
                className={cn("text-xs", p.faixa && "sr-only sm:not-sr-only", p.guardadoErro ? "text-red-700" : "text-muted")} aria-live="polite" data-testid={ids.guardado} data-estado={p.estadoGuardado}>
                {p.guardado}
              </p>
            )}
          </div>
          <div className="flex min-w-0 items-center gap-3">
            {p.motivo && (
              <p className="hidden text-sm text-muted sm:block" data-testid="v2-publicar-motivo-rodape">
                {p.motivo}
              </p>
            )}
            {p.secundario}
            {p.primario}
          </div>
        </div>
      </footer>
    </>
  );
}
