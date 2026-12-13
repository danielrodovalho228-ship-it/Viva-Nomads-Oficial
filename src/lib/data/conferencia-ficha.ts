/*
  Check-in, tela 2: o que a abertura da conferência conta de cômodos, só de fonte real. Sem "use server".
  - quartos: a ficha "o que tem dentro" congelada no contrato no dia da assinatura (E660), com os nomes dos quartos;
  - banheiros: o número do anúncio (properties.bathrooms).
  A porta de acesso é a mesma da estadia (contextoDaEstadia): quem não é parte recebe null.
*/
import { contextoDaEstadia } from "@/lib/data/estadia";
import { normalizarFicha, type FichaDentro } from "@/lib/ficha-dentro/ficha-dentro";

export async function fichaDaConferencia(contratoId: string): Promise<{ ficha: FichaDentro | null; banheiros: number | null } | null> {
  const ctx = await contextoDaEstadia(contratoId);
  if ("erro" in ctx) return null;
  const [{ data: contrato }, { data: imovel }] = await Promise.all([
    ctx.admin.from("contratos").select("ficha_dentro_congelada").eq("id", ctx.c.id).maybeSingle(),
    ctx.admin.from("properties").select("bathrooms").eq("id", ctx.c.property_id).maybeSingle(),
  ]);
  const banheiros = Number((imovel as { bathrooms?: unknown } | null)?.bathrooms);
  return {
    ficha: normalizarFicha((contrato as { ficha_dentro_congelada?: unknown } | null)?.ficha_dentro_congelada ?? null),
    banheiros: Number.isFinite(banheiros) && banheiros > 0 ? Math.floor(banheiros) : null,
  };
}
