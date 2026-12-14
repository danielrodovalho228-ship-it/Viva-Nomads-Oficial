"use client";

import { useId, useState, type ReactNode } from "react";
import { ChevronDown } from "lucide-react";

/**
 * E1454 fatia 2 (12/12): o botão de abrir e fechar dos blocos longos da página do anúncio (mockup aprovado, classe "acc"):
 * o título, uma frase-resumo por baixo e a seta à direita. Fechado, o conteúdo continua no HTML (só fica escondido), para
 * quem procura na página e para os motores de busca. Um toque abre ali mesmo, sem folha.
 */
export function AbreFecha({
  titulo,
  resumo,
  children,
  inicialAberto = false,
  testid,
  testidBotao,
  testidConteudo,
  className = "",
}: {
  titulo: ReactNode;
  resumo?: ReactNode;
  children: ReactNode;
  inicialAberto?: boolean;
  testid?: string;
  testidBotao?: string;
  testidConteudo?: string;
  className?: string;
}) {
  const [aberto, setAberto] = useState(inicialAberto);
  const id = useId();
  return (
    <div className={className} data-testid={testid} data-aberto={aberto ? "sim" : "nao"}>
      <button
        type="button"
        aria-expanded={aberto}
        aria-controls={id}
        onClick={() => setAberto((a) => !a)}
        data-testid={testidBotao}
        className="flex min-h-11 w-full items-center gap-3 py-3 text-left"
      >
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-semibold text-ink">{titulo}</span>
          {resumo && <span className="mt-1 block text-sm text-muted">{resumo}</span>}
        </span>
        <ChevronDown className={`h-5 w-5 shrink-0 text-forest motion-safe:transition-transform ${aberto ? "rotate-180" : ""}`} aria-hidden />
      </button>
      <div id={id} hidden={!aberto} data-testid={testidConteudo} className="pb-3">
        {children}
      </div>
    </div>
  );
}
