"use client";

import { usePathname } from "next/navigation";
import { cabecalhoDaFerramenta, subtituloNaPagina } from "@/config/ferramentas-dono";

/*
  E1472 (3): na página de uma ferramenta, o título é o nome do cartão, palavra por palavra, e a frase curta é a
  finalidade dela — lidos da fonte única pelo caminho. Fora das ferramentas (a mesma tela aberta pela área dela), o
  título e a frase de sempre. Sem o roteador (render de teste), o padrão.
*/
export function NomeDaPagina({ padrao }: { padrao: string }) {
  const pathname = usePathname();
  return <>{cabecalhoDaFerramenta(pathname ?? "")?.titulo ?? padrao}</>;
}

/** Decisão do Gerente (14/12): nas ferramentas, a frase da tela do mockup (com os dados da conta, se a página os passa). */
export function FinalidadeDaPagina({ padrao, daTela }: { padrao?: string; daTela?: string }) {
  const pathname = usePathname();
  const texto = subtituloNaPagina(pathname ?? "", { padrao, daTela });
  return texto ? <p className="mt-1 text-sm text-muted sm:text-base">{texto}</p> : null;
}
