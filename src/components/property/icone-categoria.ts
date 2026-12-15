import { Briefcase, Bus, Dumbbell, GraduationCap, HeartPulse, ShoppingCart, Trees, UtensilsCrossed, type LucideIcon } from "lucide-react";
import type { ProximityCategory } from "@/lib/types";

/** E1434: o ícone de cada categoria do "O que há perto" (página do imóvel e da estadia). Os rótulos: ROTULO_CATEGORIA. */
export const ICONE_CATEGORIA: Readonly<Record<ProximityCategory, LucideIcon>> = {
  saude: HeartPulse,
  educacao: GraduationCap,
  mercado: ShoppingCart,
  comer_beber: UtensilsCrossed,
  bem_estar: Dumbbell,
  trabalho: Briefcase,
  transporte: Bus,
  lazer: Trees,
};
