import {
  Baby,
  Ban,
  Cigarette,
  Home,
  ListChecks,
  LogIn,
  LogOut,
  Moon,
  PartyPopper,
  PawPrint,
  ShieldCheck,
  UserPlus,
  Users,
  Wrench,
  type LucideIcon,
} from "lucide-react";
import type { Property } from "@/lib/types";
import { linhasBomSaber, type ChaveBomSaber, type ChaveItemRegra } from "@/lib/anuncio/resumos-imovel";

const ICONES: Record<ChaveBomSaber, LucideIcon> = { cancelamento: Ban, regras: Home, seguranca: ShieldCheck, manutencao: Wrench };
/** CAMPOS-1: cada regra da casa com o seu ícone. */
const ICONES_REGRA: Record<ChaveItemRegra, LucideIcon> = {
  pessoas: Users,
  pets: PawPrint,
  criancas: Baby,
  entrada: LogIn,
  saida: LogOut,
  silencio: Moon,
  fumo: Cigarette,
  festas: PartyPopper,
  visitas: UserPlus,
  outras: ListChecks,
};

/**
 * Bloco "Bom saber": 4 linhas (cancelamento, regras, segurança, manutenção), cada uma ABERTA com todo o detalhe (E1351:
 * sem folha nem resumo cortado, como as outras secções da página — regra H15). As regras completas seguem em "Regras da
 * estadia".
 */
export function BomSaber({ property }: { property: Property }) {
  // Superfície 4 / H16: a capacidade ("Até N pessoas") fica só na linha-síntese do topo — nas regras da casa não se repete.
  const linhas = linhasBomSaber(property).map((l) => {
    const pessoas = l.itens?.find((it) => it.chave === "pessoas");
    if (!pessoas) return l;
    const itens = l.itens!.filter((it) => it !== pessoas);
    const detalhe = l.detalhe.filter((t) => t !== pessoas.texto);
    return { ...l, itens, detalhe: detalhe.length > 0 ? detalhe : ["Sem regras informadas ainda."] };
  });
  return (
    <section aria-labelledby="bom-saber-title" data-testid="bom-saber">
      <h2 id="bom-saber-title" className="font-title text-2xl font-semibold text-ink">
        Bom saber
      </h2>
      {/* H15: lista aberta (as linhas separadas por um traço), sem a caixa à volta. */}
      <ul className="mt-2 divide-y divide-line">
        {linhas.map((l) => {
          const Icone = ICONES[l.chave];
          return (
            <li key={l.chave} className="flex items-start gap-3 py-3" data-testid={`bom-saber-${l.chave}`}>
              <Icone className="mt-1 h-5 w-5 shrink-0 text-forest" aria-hidden />
              <div className="min-w-0 flex-1">
                <h3 className="text-sm font-semibold text-ink">{l.titulo}</h3>
                {l.itens && l.itens.length > 0 ? (
                  <ul className="mt-2 space-y-2 text-sm text-ink" data-testid="regras-casa-lista">
                    {l.itens.map((it) => {
                      const IconeRegra = ICONES_REGRA[it.chave];
                      return (
                        <li key={it.chave} className="flex items-start gap-3" data-testid={`regra-casa-${it.chave}`}>
                          <IconeRegra className="mt-1 h-4 w-4 shrink-0 text-sage" aria-hidden />
                          <span>{it.texto}</span>
                        </li>
                      );
                    })}
                  </ul>
                ) : (
                  <ul className="mt-1 space-y-1 text-sm text-muted">
                    {l.detalhe.map((t) => (
                      <li key={t}>{t}</li>
                    ))}
                  </ul>
                )}
                {l.chave === "regras" && (
                  <a
                    href="#regras-da-estadia"
                    className="mt-2 inline-flex min-h-11 items-center text-sm font-semibold text-forest underline underline-offset-4"
                  >
                    Ver todas as regras da estadia
                  </a>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
