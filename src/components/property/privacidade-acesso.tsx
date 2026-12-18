import { ShieldCheck, type LucideIcon } from "lucide-react";
import { linhasPrivacidadePublica, type Privacidade } from "@/lib/anuncio/privacidade";
import { iconePrivacidadeDoAnuncio } from "@/components/property/icones-anuncio";

/** Ícone por tipo de linha (câmeras, acesso, senha). E1454 fatia 1: os desenhos novos do mockup aprovado. */
export function iconeLinhaPrivacidade(linha: string): LucideIcon {
  return iconePrivacidadeDoAnuncio(linha);
}

/** Bloco "Privacidade" do anúncio público: só o que o anunciante declarou. */
export function PrivacidadeAcesso({ privacidade, tipoEntrada, zona }: { privacidade?: Privacidade; tipoEntrada?: string | null; zona?: { tipo: string; razao: string } }) {
  /* Grupo 5 da página nova: com zona, as linhas declaradas pelo anunciante tapam-se como dados na medida. */
  const tapar = zona ? { "data-fidelidade": "tapar", "data-fidelidade-tipo": zona.tipo, "data-fidelidade-razao": zona.razao } : {};
  const linhas = linhasPrivacidadePublica(privacidade, tipoEntrada);
  if (linhas.length === 0) return null;
  return (
    <section data-testid="bloco-privacidade">
      <h2 className="flex items-center gap-2 font-title text-lg font-semibold text-ink">
        <ShieldCheck className="h-5 w-5 text-forest" aria-hidden /> Privacidade
      </h2>
      <ul className="mt-3 space-y-3 text-sm text-ink" data-testid="privacidade-linhas" {...tapar}>
        {linhas.map((l) => {
          const Icone = iconeLinhaPrivacidade(l);
          return (
            <li key={l} className="flex items-start gap-3">
              <Icone className="mt-1 h-5 w-5 shrink-0 text-sage" strokeWidth={1.75} aria-hidden /> {l}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
