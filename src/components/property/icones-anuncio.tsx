import type { LucideIcon } from "lucide-react";
import { AMENITY_KEY_BY_LABEL } from "@/lib/amenities";
import { iconeDaComodidade } from "@/lib/anuncio/comodidades-icones";
import {
  IconeArCondicionado,
  IconeCamerasExternas,
  IconeChave,
  IconeChurrasqueira,
  IconeCozinha,
  IconeMaquinaLavar,
  IconeMobiliado,
  IconeSemCameras,
} from "@/components/property/icones-desenho";

/*
  E1454 fatia 1 — os ícones NOVOS do mockup aprovado (icones-desenho.tsx), só no "Tem" e na "Privacidade" desta página.
  Comodidade sem desenho novo no mockup segue com o ícone de sempre (iconeDaComodidade).
*/

/** Os 5 desenhos novos do "Tem", pela chave da comodidade. */
export const ICONE_TEM_MOCKUP: Record<string, LucideIcon> = {
  mobiliado: IconeMobiliado,
  maquina_lavar: IconeMaquinaLavar,
  cozinha_equipada: IconeCozinha,
  ar_condicionado: IconeArCondicionado,
  churrasqueira: IconeChurrasqueira,
};

/** O ícone de um item do "Tem" nesta página: o desenho novo do mockup, ou o de sempre. */
export function iconeTemDoAnuncio(rotuloOuChave: string): LucideIcon {
  const chave = ICONE_TEM_MOCKUP[rotuloOuChave] ? rotuloOuChave : AMENITY_KEY_BY_LABEL[rotuloOuChave];
  return (chave && ICONE_TEM_MOCKUP[chave]) || iconeDaComodidade(rotuloOuChave);
}

/** O ícone de uma linha da "Privacidade" nesta página (os desenhos novos do mockup). */
export function iconePrivacidadeDoAnuncio(linha: string): LucideIcon {
  if (/^sem c[aâ]meras/i.test(linha)) return IconeSemCameras;
  if (/^c[aâ]meras/i.test(linha)) return IconeCamerasExternas;
  return IconeChave;
}
