"use client";

import { useState } from "react";
import type { ModoDoMenu } from "@/config/menu-por-papel";
import { seletorDeModo, type ContaDoMenu } from "@/lib/menu-unico/menu-unico";
import { SeletorDeModoDoMenu } from "@/components/menu-unico/seletor-de-modo";
import type { AguardandoPorPapel } from "@/lib/perfil/reputacao-do-modo";

/** O seletor REAL num painel de 322 px (a largura do painel do mockup A). O toque troca o modo aqui mesmo (sem servidor). */
/** `aguardando` (laboratório): os números que o sino daria, para ver o ponto do papel inativo. */
export function PrototipoSeletorDeModo({ modoInicial, dono, aguardando }: { modoInicial: ModoDoMenu; dono: boolean; aguardando?: AguardandoPorPapel }) {
  const [modo, setModo] = useState<ModoDoMenu>(dono ? modoInicial : "morador");
  const conta: ContaDoMenu = { morador: true, proprietario: dono, avaliador: false, equipe: false, estadiaAtiva: false, imoveisAtivos: dono ? 4 : 0, indicacoes: false, modo };
  return (
    <div className="min-h-screen bg-white">
      <div className="w-[322px] bg-white pt-px" data-testid="prototipo-seletor-painel">
        <SeletorDeModoDoMenu seletor={seletorDeModo(conta, modo, aguardando)} trocar={setModo} />
      </div>
    </div>
  );
}
