import { Ban, ShieldCheck, Wallet, Wrench, type LucideIcon } from "lucide-react";
import type { Property } from "@/lib/types";
import { linhasBomSaber, type ChaveBomSaber } from "@/lib/anuncio/resumos-imovel";

const ICONES: Record<ChaveBomSaber, LucideIcon> = { caucao: Wallet, cancelamento: Ban, seguranca: ShieldCheck, manutencao: Wrench };

/**
 * Bloco "Bom saber": 4 temas (caução e pagamento, cancelamento, segurança, manutenção), cada um ABERTO com todo o
 * detalhe (E1351: sem folha nem resumo cortado — regra H15). E1454 fatia 1: as regras da casa já não se repetem aqui
 * (vivem só em "Regras da estadia", acaba o "Sem regras informadas ainda"); "Caução e pagamento" é o primeiro tema.
 */
export function BomSaber({ property }: { property: Property }) {
  const linhas = linhasBomSaber(property);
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
                <ul className="mt-1 space-y-1 text-sm text-muted">
                  {l.detalhe.map((t) => (
                    <li key={t}>{t}</li>
                  ))}
                </ul>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
