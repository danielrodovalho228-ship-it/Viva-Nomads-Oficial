import {
  Baby,
  Building2,
  CalendarRange,
  Car,
  Cigarette,
  Clock,
  HandCoins,
  Layers,
  ListChecks,
  LogIn,
  LogOut,
  Moon,
  PartyPopper,
  PawPrint,
  Receipt,
  Sofa,
  Sparkles,
  Trees,
  UserPlus,
} from "lucide-react";
import type { Property } from "@/lib/types";
import { regrasDaEstadia, type ChaveRegraEstadia } from "@/lib/anuncio/regras-estadia";

const ICONE: Record<ChaveRegraEstadia, React.ComponentType<{ className?: string; "aria-hidden"?: boolean }>> = {
  duracao: CalendarRange,
  mobilia: Sofa,
  pets: PawPrint,
  criancas: Baby,
  silencio: Moon,
  fumo: Cigarette,
  festas: PartyPopper,
  visitas: UserPlus,
  outras: ListChecks,
  entrada: LogIn,
  saida: LogOut,
  limpeza: Sparkles,
  pagamento: HandCoins,
  chacara: Trees,
  incluidoNoPreco: Receipt,
  areasCondominio: Building2,
  andar: Layers,
  janela: Clock,
  vaga: Car,
};

/**
 * Regras da estadia — E1454 fatia 1 (mockup aprovado, "melhoria: bloco único e completo"): TODAS as regras que o dono
 * declarou, uma vez só, com rótulo curto e valor (regrasDaEstadia). O "Bom saber" já não as repete; a caução e o
 * pagamento passaram a ser o primeiro tema do "Bom saber". A duração aparece sempre; o resto só com dado.
 */
export function StayRules({ property, zona }: { property: Property; zona?: { tipo: string; razao: string } }) {
  /* Grupo 4 da página nova: com zona, as regras (dados do cadastro) tapam-se na medida. */
  const tapar = zona ? { "data-fidelidade": "tapar", "data-fidelidade-tipo": zona.tipo, "data-fidelidade-razao": zona.razao } : {};
  const regras = regrasDaEstadia(property);
  return (
    <section id="regras-da-estadia" aria-labelledby="regras-title" data-testid="regras-da-estadia">
      <h2 id="regras-title" className="font-title text-2xl font-semibold text-ink">
        Regras da estadia
      </h2>
      <ul className="mt-4 grid gap-x-6 gap-y-4 sm:grid-cols-2" data-testid="regras-casa-lista" {...tapar}>
        {regras.map((r) => {
          const Icone = ICONE[r.chave] ?? ListChecks;
          return (
            <li key={r.chave} className="flex items-start gap-3 sm:odd:last:col-span-2" data-testid={`regra-casa-${r.chave}`}>
              <Icone className="mt-1 h-5 w-5 shrink-0 text-sage" aria-hidden />
              <span>
                <span className="block text-xs text-muted">{r.rotulo}</span>
                <span className="block text-sm font-medium text-ink" data-testid="regra-valor">
                  {r.valor}
                </span>
              </span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
