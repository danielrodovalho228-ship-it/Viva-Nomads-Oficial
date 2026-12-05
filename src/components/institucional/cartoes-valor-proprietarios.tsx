import Link from "next/link";
import { ArrowRight, FileText, Landmark, MapPin, MapPinned, type LucideIcon } from "lucide-react";

/*
  H17 (decisão do Gerente, 05/12, seguindo o mockup publico-proprietarios de 24/10): a fileira de 4 cartões de valor de
  /para-proprietarios. Três com os textos do mockup; o quarto é "Endereço protegido", com a frase decidida pelo coordenador,
  que segue o comportamento real (pedir visita não exige candidatura; o endereço exato aparece com a candidatura aceita ou
  com uma visita presencial confirmada). O cartão da identidade do mockup NÃO entra (corte do coordenador, 04/12).
  O cartão dos pedidos mantém a porta do E718 (/dashboard/pedidos-cidade) e a marca proprietarios-pedidos-cidade (t1770).
*/
export const CARTOES_VALOR: { id: string; icone: LucideIcon; titulo: string; texto: string }[] = [
  { id: "pedidos", icone: MapPin, titulo: "Pedidos de moradia da sua cidade chegam até você", texto: "Receba solicitações compatíveis perto do seu imóvel" },
  { id: "contrato", icone: FileText, titulo: "Contrato digital e recibos automáticos", texto: "Assine e envie tudo digitalmente, sem burocracia" },
  { id: "recebe", icone: Landmark, titulo: "Você recebe direto, sem a Viva segurar o pagamento", texto: "Transferência direto para sua conta, de forma segura" },
  {
    id: "endereco",
    icone: MapPinned,
    titulo: "Endereço protegido",
    texto: "O endereço exato só aparece depois que você aceita a candidatura ou confirma uma visita presencial.",
  },
];

export function CartoesValorProprietarios() {
  return (
    <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4" data-testid="proprietarios-cartoes-valor">
      {CARTOES_VALOR.map((c) => {
        const Icone = c.icone;
        return (
          <li
            key={c.id}
            className="flex gap-4 rounded-xl border border-line bg-white p-6 sm:flex-col"
            data-testid={c.id === "pedidos" ? "proprietarios-pedidos-cidade" : `proprietarios-valor-${c.id}`}
          >
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-sage-100 text-forest">
              <Icone className="h-5 w-5" aria-hidden />
            </span>
            <div className="flex flex-1 flex-col absolute -left-[9999px]">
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
