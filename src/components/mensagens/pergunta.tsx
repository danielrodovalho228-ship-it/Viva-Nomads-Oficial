"use client";

/*
  Mensagens, fatia 2 (mockups aprovados pelo Daniel, 12/12: mensagens-sequencia-completa-celular.html, telas 3, 4 e 10).
  Só desenho; o que cada peça diz vem da regra pura (lib/mensagens/pergunta-tela.ts). A porta da pergunta não muda aqui.
  - SeloQuemPergunta (telas 3 e 10): o selo com SÓ o que está confirmado — "Quem pergunta" para o proprietário, e a
    prévia "O que <nome> vai ver" no formulário da pergunta. Sem linhas, não há selo.
  - PreviaSeloDaPergunta (tela 10): a prévia, com a identidade de quem vai perguntar (lida do estado único).
  - BarraEnvioTravado (tela 4): "Envio travado." à frente da trava que a regra do envio devolveu.
*/
import type { ReactNode } from "react";
import { Check } from "lucide-react";
import { useEstadoIdentidade } from "@/lib/identidade/use-estado-identidade";
import { ENVIO_TRAVADO, NOTA_SELO, linhasDoSeloPrevio, linhasQuemPergunta, tituloDoSelo } from "@/lib/mensagens/pergunta-tela";

export function SeloQuemPergunta({ titulo, linhas, testid }: { titulo: string; linhas: readonly (string | null | undefined)[] | null; testid: string }) {
  const ok = linhasQuemPergunta(linhas);
  if (!ok) return null;
  return (
    <div className="rounded-xl border border-sage-200 bg-sage-100/60 p-3" data-testid={testid}>
      <p className="text-xs font-semibold text-forest">{titulo}</p>
      <ul className="mt-1">
        {ok.map((l) => (
          <li key={l} className="flex items-center gap-2 py-1 text-sm text-ink" data-selo-linha={l}>
            <Check className="h-4 w-4 shrink-0 text-forest" aria-hidden />
            {l}
          </li>
        ))}
      </ul>
      <p className="mt-1 text-xs text-muted">{NOTA_SELO}</p>
    </div>
  );
}

/** Tela 10: o que o proprietário vai ver de quem pergunta — o nome e a pergunta, e a identidade só se confirmada. */
export function PreviaSeloDaPergunta({ nomeDono }: { nomeDono: string | null | undefined }) {
  const { situacao } = useEstadoIdentidade();
  return <SeloQuemPergunta titulo={tituloDoSelo(nomeDono)} linhas={linhasDoSeloPrevio(situacao?.identidade ?? null)} testid="pergunta-selo-previa" />;
}

/** Tela 4: a barra do envio travado. O motivo é o que a regra devolveu (o texto de sempre, com o alvo de sempre). */
export function BarraEnvioTravado({ testid, children }: { testid: string; children: ReactNode }) {
  return (
    <p role="alert" className="border-t border-amber-200 bg-amber-50 px-4 py-2 text-xs text-amber-900" data-testid="conversa-envio-travado">
      <strong className="font-semibold">{ENVIO_TRAVADO}</strong> <span data-testid={testid}>{children}</span>
    </p>
  );
}
