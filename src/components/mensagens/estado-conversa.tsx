/*
  Mensagens, fatia 3 — o cartão do estado da conversa do morador (mockups mensagens-sequencia-completa):
  • tela 11, pedido recusado: a linha do dia, "Não foi desta vez" e "Ver casas parecidas" (nunca "recusou", nunca o motivo);
  • tela 15, anúncio pausado: o rótulo, a linha, "O que muda" e "Ver casas parecidas".
  A conversa continua aberta nos dois: o campo de escrever não muda.
*/
import Link from "next/link";
import {
  BOTAO_CASAS_PARECIDAS,
  CORPO_PAUSADO,
  LINHA_PAUSADO,
  TITULO_PAUSADO,
  TITULO_RECUSADO,
  corpoRecusado,
  hrefCasasParecidas,
  linhaDoRecusado,
  rotuloDoPausado,
  type EstadoDaConversa,
} from "@/lib/mensagens/estados-conversa";

export function EstadoDaConversaCartao({ estado, agora }: { estado: EstadoDaConversa; agora?: Date }) {
  const recusado = estado.tipo === "pedido_recusado";
  return (
    <div className="space-y-2 pt-2" data-testid="conversa-estado" data-estado={estado.tipo}>
      {!recusado && (
        <p className="text-center text-xs font-semibold text-muted" data-testid="conversa-estado-rotulo">
          {rotuloDoPausado(estado.peloDono)}
        </p>
      )}
      <p className="text-center text-xs text-muted" data-testid="conversa-estado-linha" suppressHydrationWarning>
        {recusado ? linhaDoRecusado(estado.quando, agora) : LINHA_PAUSADO}
      </p>
      <div className="rounded-xl border border-sage-200 bg-white p-4">
        <p className="font-title text-base font-semibold text-ink">{recusado ? TITULO_RECUSADO : TITULO_PAUSADO}</p>
        <p className="mt-1 text-sm text-ink/80">{recusado ? corpoRecusado(estado.cidade, !!estado.entrada) : CORPO_PAUSADO}</p>
        <Link
          href={hrefCasasParecidas(estado.cidade, estado.entrada)}
          className="mt-3 inline-flex min-h-11 items-center rounded-full bg-forest px-4 text-sm font-semibold text-white hover:bg-forest-700"
          data-testid="conversa-estado-parecidas"
        >
          {BOTAO_CASAS_PARECIDAS}
        </Link>
      </div>
    </div>
  );
}
