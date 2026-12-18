import Link from "@/components/ui/link";
import { ArrowRight } from "lucide-react";
import { IlustracaoViva } from "@/components/ilustracoes/ilustracao-viva";
import type { NomeIlustracao } from "@/lib/ilustracoes/nomes";
import { TEXTO_ENDERECO_EXATO } from "@/lib/visitas/endereco-visita";

/*
  H17 (decisão do Gerente, 05/12, seguindo o mockup publico-proprietarios de 24/10): a fileira de 4 cartões de valor de
  /para-proprietarios. Três com os textos do mockup; o quarto é "Endereço protegido", com a frase decidida pelo coordenador,
  que segue o comportamento real. A21 (16/12): a frase é a constante única TEXTO_ENDERECO_EXATO (contrato assinado pelas
  duas partes, ou visita presencial confirmada, só ao morador dessa visita). O cartão da identidade do mockup NÃO entra (corte do coordenador, 04/12).
  O cartão dos pedidos mantém a porta do E718 (/dashboard/pedidos-cidade) e a marca proprietarios-pedidos-cidade (t1770).
  E1374 fornada 4 (ordem do Daniel, 10/12): o ícone de linha na bolinha (o pin, o documento, o banco, o alfinete) deu lugar
  ao desenho da família da Viva (E1370), um diferente por cartão.
  Regra decidida pelo Gerente (13/12/2026): o aluguel não é serviço e não tem nota fiscal; o documento de cada pagamento
  ao proprietário é o recibo de aluguel. O cartão do contrato diz isso (o servidor emite o recibo em fiscal/emitir.ts).
*/
export const CARTOES_VALOR: { id: string; desenho: NomeIlustracao; titulo: string; texto: string }[] = [
  { id: "pedidos", desenho: "cidade", titulo: "Pedidos de moradia da sua cidade chegam até você", texto: "Receba solicitações compatíveis perto do seu imóvel" },
  { id: "contrato", desenho: "contrato", titulo: "Contrato digital e recibo de aluguel", texto: "Assine tudo digitalmente; cada pagamento confirmado gera o recibo de aluguel" },
  { id: "recebe", desenho: "dinheiro", titulo: "Você recebe direto, sem a Viva segurar o pagamento", texto: "Transferência direto para sua conta, de forma segura" },
  {
    id: "endereco",
    desenho: "seguranca",
    titulo: "Endereço protegido",
    // A21 (texto fechado pelo coordenador, 16/12): a frase única, lida da constante.
    texto: TEXTO_ENDERECO_EXATO,
  },
];

export function CartoesValorProprietarios() {
  return (
    <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4" data-testid="proprietarios-cartoes-valor">
      {CARTOES_VALOR.map((c) => {
        return (
          <li
            key={c.id}
            className="flex gap-4 rounded-xl border border-line bg-white p-6 sm:flex-col"
            data-testid={c.id === "pedidos" ? "proprietarios-pedidos-cidade" : `proprietarios-valor-${c.id}`}
          >
            <IlustracaoViva nome={c.desenho} className="h-15 w-20 shrink-0" />
            <div className="flex flex-1 flex-col">
              <h2 className="font-title text-lg font-semibold text-forest">{c.titulo}</h2>
              <p className="mt-1 text-base text-muted">{c.texto}</p>
              {c.id === "pedidos" && (
                <Link
                  href="/dashboard/pedidos-cidade"
                  className="alvo-toque mt-auto inline-flex items-center gap-1 pt-3 font-medium text-forest underline-offset-2 hover:underline"
                  data-testid="proprietarios-ver-pedidos"
                >
                  Ver pedidos da cidade <ArrowRight className="h-4 w-4" aria-hidden />
                </Link>
              )}
            </div>
          </li>
        );
      })}
    </ul>
  );
}
