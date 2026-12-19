import type { Property } from "@/lib/types";
import { linhasBomSaber, type ChaveBomSaber } from "@/lib/anuncio/resumos-imovel";
import { AbreFecha } from "@/components/ui/abre-fecha";

/**
 * Bloco "Bom saber": 4 temas (caução e pagamento, cancelamento, segurança, manutenção), cada um ABERTO com todo o
 * detalhe (E1351: sem folha nem resumo cortado — regra H15). E1454 fatia 1: as regras da casa já não se repetem aqui
 * (vivem só em "Regras da estadia", acaba o "Sem regras informadas ainda"); "Caução e pagamento" é o primeiro tema.
 * E1454 fatia 2 (mockup aprovado, substitui a H15 neste bloco): cada tema FECHADO numa frase-resumo, com o botão de abrir
 * e fechar; o detalhe todo abre ali mesmo (sem folha) e continua no HTML.
 */
/** Grupo 5 da página nova: os resumos que seguem uma regra da casa e que o mockup diz de outra forma. */
const RESUMOS_DE_REGRA: readonly ChaveBomSaber[] = ["caucao", "manutencao"];

/*
  Grupo 5 da página nova (medida por bloco): a frase-resumo vai DENTRO do título de cada tema, num <small> (como o .acc do
  mockup), com o mesmo aspeto de antes. Os resumos de regra (caução e manutenção) ficam à parte, como antes, e com zona
  tapam-se: dentro do título, o resumo tapado da manutenção (duas linhas) levaria o título com ele na medida.
*/
export function BomSaber({ property, zona }: { property: Property; zona?: { tipo: string; razao: string } }) {
  const tapar = zona ? { "data-fidelidade": "tapar", "data-fidelidade-tipo": zona.tipo, "data-fidelidade-razao": zona.razao } : {};
  const linhas = linhasBomSaber(property);
  return (
    <section aria-labelledby="bom-saber-title" data-testid="bom-saber">
      <h2 id="bom-saber-title" className="font-title text-2xl font-semibold text-ink">
        Bom saber
      </h2>
      {/* H15: lista aberta (as linhas separadas por um traço), sem a caixa à volta. */}
      <ul className="mt-2 divide-y divide-line">
        {linhas.map((l) => {
          const deRegra = RESUMOS_DE_REGRA.includes(l.chave);
          return (
            <li key={l.chave} data-testid={`bom-saber-${l.chave}`}>
              {/* Como no mockup: a linha é só o título, a frase-resumo e a seta (sem o ícone à esquerda). */}
              <AbreFecha
                titulo={
                  deRegra ? (
                    l.titulo
                  ) : (
                    <>
                      {l.titulo}
                      {l.resumo && <small className="mt-1 block text-sm font-normal text-muted">{l.resumo}</small>}
                    </>
                  )
                }
                resumo={deRegra && l.resumo ? <span className="block" {...tapar}>{l.resumo}</span> : undefined}
                testidBotao={`bom-saber-${l.chave}-botao`}
              >
                <ul className="space-y-1 text-sm text-muted">
                  {l.detalhe.map((t) => (
                    <li key={t}>{t}</li>
                  ))}
                </ul>
              </AbreFecha>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
