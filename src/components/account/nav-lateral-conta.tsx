"use client";

import Link from "@/components/ui/link";
import { Bell, CircleHelp, CreditCard, FileText, Shield, ShieldCheck, Star, UserRound, Users } from "lucide-react";
import { SECOES_MENU_CONTA, type ItemSecao, type SecaoConta } from "@/lib/conta/secoes";
import { cn } from "@/lib/utils";
import { ROTULO_MENU_CONTA, SOMBRA_CARTAO_CONTA } from "@/lib/conta/visual-mockup";

const ICONES: Record<ItemSecao["icone"], React.ComponentType<{ className?: string }>> = {
  UserRound,
  Star,
  Users,
  FileText,
  Shield,
  ShieldCheck,
  Bell,
  CreditCard,
  CircleHelp,
};

/**
 * ESTACIONADA (cura da casca da Conta, SEQ-1 a SEQ-11; MU-1, MU-4, MU-5): a antiga barra lateral "CONTA" do computador
 * (A1, mockups perfil-01..08). Saiu de todas as telas da Conta, em todas as larguras: a navegação da Conta vive só no
 * menu único (o grupo Conta), como no mockup aprovado e na v3.1. Fica aqui, inteira e sem uso, por ordem do Gerente
 * ("estacionada, não se apaga"); a trava conta-sem-lateral.test.ts garante que nenhuma tela a desenha.
 */
export function NavLateralConta({ ativo, provisoria }: { ativo: SecaoConta; provisoria?: boolean }) {
  const tid = (id: string) => (provisoria ? undefined : id);
  return (
    <nav aria-label="Conta" className={cn("hidden rounded-xl bg-white p-3 lg:sticky lg:top-0 lg:block", SOMBRA_CARTAO_CONTA)} data-testid={tid("conta-menu-lateral")}>
      <p className={cn("px-3 pb-2 pt-1", ROTULO_MENU_CONTA)}>Conta</p>
      <ul className="grid gap-1">
        {SECOES_MENU_CONTA.map((s) => {
          const Icone = ICONES[s.icone];
          const on = s.id === ativo;
          return (
            <li key={s.id}>
              <Link
                href={s.href}
                aria-current={on && !provisoria ? "page" : undefined}
                className={cn("flex min-h-11 items-center gap-3 rounded-full px-4 text-sm transition-colors", on ? "bg-forest font-semibold text-white" : "text-ink hover:bg-surface-2")}
                data-testid={tid(`conta-menu-${s.id}`)}
              >
                <Icone className="h-5 w-5 shrink-0" aria-hidden /> {s.rotuloMenu ?? s.rotulo}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
