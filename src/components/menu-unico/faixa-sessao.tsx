"use client";

import Link from "next/link";
import { Avatar } from "@/components/ui/avatar";
import { SinoAvisos, useAvisos } from "@/components/painel/sino-avisos";
import { PainelMenuUnico } from "@/components/menu-unico/painel-menu-unico";
import { FAIXA, menuUnico, type ContaDoMenu } from "@/lib/menu-unico/menu-unico";
import { contagensDoMenu, papeisDaConta } from "@/lib/menu-unico/conta-do-menu";

/**
 * E1427 + E1423 — o lado direito da faixa de quem tem sessão, igual em todas as telas (painel, páginas públicas e busca):
 * o sino com o contador, a foto (leva ao Perfil; NÃO abre o menu) e o ≡ do menu único, no fim, à direita.
 */
export function FaixaDaSessao({
  px,
  nome,
  foto,
  conta,
  contadores,
  onSair,
}: {
  /** Prefixo dos test ids do sino (o mesmo de antes: "dono", "morador-celular"…). */
  px: string;
  nome: string;
  foto: string | null;
  conta: ContaDoMenu;
  contadores: { propostasAguardando: number };
  onSair: () => void;
}) {
  const avisos = useAvisos().naoLidas;
  return (
    <div className="flex shrink-0 items-center gap-1" data-testid="faixa-sessao">
      <SinoAvisos px={px} />
      <Link
        href={FAIXA.foto}
        aria-label="Perfil"
        className="grid size-11 place-items-center rounded-lg hover:bg-surface-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest"
        data-testid="faixa-foto"
      >
        <Avatar name={nome} size={32} photoUrl={foto ?? undefined} />
      </Link>
      <PainelMenuUnico pessoa={{ nome, foto, papeis: papeisDaConta(conta) }} menu={menuUnico(conta)} contagens={contagensDoMenu(contadores, avisos)} onSair={onSair} />
    </div>
  );
}
